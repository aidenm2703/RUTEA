const { createHash } = require('node:crypto');
const { tracked } = require('./integrationLogs');
const { buildSystemInstruction } = require('./agents/responseGuard');

const MODEL_TIERS = {
  simple: ['gemini-3.5-flash-lite', 'gemini-3.6-flash'],
  standard: ['gemini-3.6-flash', 'gemini-3.5-flash-lite'],
  complex: ['gemini-3.6-flash', 'gemini-3.5-flash-lite'],
};

const MAX_RETRIES = 2;
const RETRYABLE_STATUSES = new Set([429, 503, 504]);

/**
 * Loads configured Gemini credentials safely without exposing secret values.
 * Note: Multiple keys are tracked transparently by fingerprint; we do NOT rotate
 * across keys to bypass rate limits. Each specialist domain can bind to a
 * configured slot if distinct keys exist, defaulting to the primary key.
 */
function loadGeminiCredentials(explicitConfig = {}) {
  const entries = [];
  const byHash = new Map();

  const pushKey = (key, model, sourceLabel, slot = null) => {
    if (typeof key !== 'string' || !key.trim()) return;
    const cleanKey = key.trim();
    const fingerprint = createHash('sha256').update(cleanKey).digest('hex').slice(0, 8);
    const existing = byHash.get(fingerprint);
    if (existing) {
      if (slot && !existing.slots.includes(slot)) existing.slots.push(slot);
      return;
    }
    const entry = { key: cleanKey, model: model?.trim() || 'gemini-2.5-flash', fingerprint, sourceLabel, slots: slot ? [slot] : [] };
    byHash.set(fingerprint, entry);
    entries.push(entry);
  };

  if (explicitConfig.key) {
    pushKey(explicitConfig.key, explicitConfig.model, 'primary');
  }
  if (Array.isArray(explicitConfig.keys)) {
    explicitConfig.keys.forEach((item, index) => pushKey(item.key, item.model, `config-${index + 1}`));
  }

  // Two registered agents share each pair key, so one credential can bind to both slots.
  for (const [pair, envName, legacyName] of [
    ['pair1', 'GEMINI_API_KEY_PAIR_1', 'GEMINI_API_KEY_4'],
    ['pair2', 'GEMINI_API_KEY_PAIR_2', 'GEMINI_API_KEY_5'],
    ['pair3', 'GEMINI_API_KEY_PAIR_3', 'GEMINI_API_KEY_6'],
    ['pair4', 'GEMINI_API_KEY_PAIR_4', 'GEMINI_API_KEY_7'],
  ]) {
    const key = process.env[envName] || process.env[legacyName];
    if (key) pushKey(key, process.env.GEMINI_MODEL, envName.toLowerCase(), pair);
  }

  // Support optional explicit specialist keys if defined in environment.
  if (process.env.GEMINI_API_KEY_EXPLORER) pushKey(process.env.GEMINI_API_KEY_EXPLORER, process.env.GEMINI_MODEL, 'explorer', 'explorador');
  if (process.env.GEMINI_API_KEY_EVENTS) pushKey(process.env.GEMINI_API_KEY_EVENTS, process.env.GEMINI_MODEL, 'events', 'eventos');
  if (process.env.GEMINI_API_KEY_PLANNER) pushKey(process.env.GEMINI_API_KEY_PLANNER, process.env.GEMINI_MODEL, 'planner', 'planificador');

  return entries;
}

function selectCredential(credentials, credentialSlot) {
  if (!credentials.length) return null;
  const selected = credentials.find((credential) => credential.slots?.includes(credentialSlot));
  if (selected) return selected;
  return credentials[0];
}

function pickModelsForComplexity(complexity = 'standard', preferredModel) {
  const tier = MODEL_TIERS[complexity] ?? MODEL_TIERS.standard;
  const ordered = [];
  if (preferredModel && !ordered.includes(preferredModel)) ordered.push(preferredModel);
  for (const model of tier) {
    if (!ordered.includes(model)) ordered.push(model);
  }
  return ordered;
}

async function callGeminiOnce(apiKey, model, systemInstruction, userPayload, maxOutputTokens = 1800) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const response = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: JSON.stringify(userPayload) }] }],
      generationConfig: { maxOutputTokens },
    }),
  });
  if (!response.ok) {
    const error = new Error('Gemini no pudo responder');
    error.status = response.status;
    error.upstreamStatus = response.status;
    throw error;
  }
  const payload = await response.json();
  const answer = payload.candidates?.[0]?.content?.parts
    ?.filter((part) => !part.thought)
    .map((part) => part.text ?? '')
    .join('')
    .trim();
  if (!answer) throw new Error('Gemini no devolvió una respuesta');
  return {
    answer,
    model,
    usage: {
      promptTokens: payload.usageMetadata?.promptTokenCount ?? null,
      outputTokens: payload.usageMetadata?.candidatesTokenCount ?? null,
    },
  };
}

/**
 * Executes a Gemini generation with complexity-based model selection,
 * bounded retry/fallback (without rotating keys to evade quota), and usage logging.
 */
async function generateWithTiering(geminiConfig, {
  agent, prompt, context, complexity = 'standard', specialistSlug = null, credentialSlot = null,
  maxOutputTokens = 1800, reinforced = false, memoryBlock = '', lang = 'es',
}, database) {
  const credentials = loadGeminiCredentials(geminiConfig);
  const credential = selectCredential(credentials, credentialSlot || specialistSlug);
  if (!credential) {
    const err = new Error('Gemini no está configurado');
    err.status = 503;
    throw err;
  }

  // Prefer tier model by complexity; only test configured model first if it belongs to the active tier or is explicitly compatible.
  const configuredPreferred = credential.model || null;
  const candidateModels = pickModelsForComplexity(complexity, configuredPreferred);
  const systemInstruction = buildSystemInstruction(agent, { reinforced, memoryBlock, lang });

  let lastError;
  const maxAttempts = Math.min(candidateModels.length, 1 + MAX_RETRIES);
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const model = candidateModels[attempt];
    try {
      return await tracked(database, 'Gemini', `/models/${model}:generateContent`, () =>
        callGeminiOnce(credential.key, model, systemInstruction, { consulta: prompt, contexto: context }, maxOutputTokens));
    } catch (error) {
      lastError = error;
      const retryable = error.name === 'TimeoutError' || RETRYABLE_STATUSES.has(error.status) || error.status === 404;
      if (!retryable || attempt === maxAttempts - 1) break;
    }
  }
  throw lastError;
}

module.exports = {
  MODEL_TIERS,
  loadGeminiCredentials,
  selectCredential,
  pickModelsForComplexity,
  callGeminiOnce,
  generateWithTiering,
};
