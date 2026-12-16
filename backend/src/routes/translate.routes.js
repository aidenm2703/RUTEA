const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');

const MAX_ITEMS_PER_REQUEST = 60;
const MAX_TEXT_LENGTH = 600;
const MAX_CACHE_ENTRIES = 6000;

const translationCache = new Map();

function remember(key, value) {
  if (translationCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = translationCache.keys().next().value;
    if (oldest !== undefined) translationCache.delete(oldest);
  }
  translationCache.set(key, value);
}

async function translateBatchWithGemini(texts, apiKey, modelName) {
  if (!apiKey || !texts.length) return null;
  const models = [modelName || 'gemini-2.5-flash', 'gemini-2.5-flash', 'gemini-2.0-flash'].filter(Boolean);
  const uniqueModels = [...new Set(models)];

  const prompt = [
    'Translate every Spanish UI or travel-guide string in this JSON array into natural, idiomatic English for RUTEA (a Costa Rica travel journal web app).',
    'Rules:',
    '- Return ONLY a valid JSON array of strings with the EXACT same length and order as the input.',
    '- Keep brand/place proper names intact: RUTEA, Costa Rica, San José, Alajuela, Cartago, Heredia, Guanacaste, Puntarenas, Limón, SINAC, MCJ, RECOPE, BCCR, OpenStreetMap, Google Maps.',
    '- Translate "Ley 7600" as "Law 7600" and "Ley 8968" as "Law 8968".',
    '- Preserve numbers, punctuation, emojis, and concise UI tone.',
    '',
    JSON.stringify(texts),
  ].join('\n');

  for (const model of uniqueModels) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
            maxOutputTokens: 4096,
          },
        }),
        signal: AbortSignal.timeout(12000),
      });

      if (!response.ok) continue;
      const payload = await response.json();
      const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) continue;

      const cleaned = rawText.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed) && parsed.length === texts.length) {
        return parsed.map((item, idx) => (typeof item === 'string' && item.trim() ? item.trim() : texts[idx]));
      }
    } catch {
      // Try next model or fallback
    }
  }
  return null;
}

async function translateSingleMyMemory(text) {
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=es|en`;
    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return text;
    const data = await response.json();
    const out = data?.responseData?.translatedText;
    if (typeof out === 'string' && out.trim() && !/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(out)) {
      return out.trim();
    }
  } catch {
    // Keep original on network failure
  }
  return text;
}

async function translateWithMyMemory(texts) {
  const results = [];
  const concurrency = 6;
  for (let i = 0; i < texts.length; i += concurrency) {
    const slice = texts.slice(i, i + concurrency);
    const chunk = await Promise.all(slice.map((item) => translateSingleMyMemory(item)));
    results.push(...chunk);
  }
  return results;
}

function createTranslateRouter(geminiConfig = {}) {
  const router = Router();
  const limit = rateLimit({
    windowMs: 60000,
    limit: 120,
    standardHeaders: true,
    legacyHeaders: false,
  });

  router.post('/', limit, async (request, response) => {
    const rawTexts = request.body?.texts;
    const target = request.body?.target === 'en' ? 'en' : 'en';
    if (!Array.isArray(rawTexts)) {
      return response.status(400).json({ error: 'Se requiere una lista de textos.' });
    }

    const cleaned = [...new Set(
      rawTexts
        .filter((item) => typeof item === 'string')
        .map((item) => item.trim())
        .filter((item) => item.length > 0 && item.length <= MAX_TEXT_LENGTH),
    )].slice(0, MAX_ITEMS_PER_REQUEST);

    const translations = {};
    const missing = [];

    for (const item of cleaned) {
      const cacheKey = `${target}::${item}`;
      if (translationCache.has(cacheKey)) {
        translations[item] = translationCache.get(cacheKey);
      } else {
        missing.push(item);
      }
    }

    if (missing.length > 0) {
      const apiKey = geminiConfig?.key || process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_PAIR_1 || '';
      const model = geminiConfig?.model || process.env.GEMINI_MODEL || 'gemini-2.5-flash';

      let translatedList = await translateBatchWithGemini(missing, apiKey, model);
      if (!translatedList) {
        translatedList = await translateWithMyMemory(missing);
      }

      missing.forEach((orig, idx) => {
        const result = translatedList[idx] || orig;
        translations[orig] = result;
        remember(`${target}::${orig}`, result);
      });
    }

    return response.json({ target, translations });
  });

  return router;
}

module.exports = { createTranslateRouter };
