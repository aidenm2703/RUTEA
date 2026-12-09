const ADULT_TEXT_PATTERN = /\b(porno(?:graf[ií]a)?|xxx|onlyfans|desnud[oa]s?\s+expl[ií]cit|sexo\s+expl[ií]cito|nsfw|hentai|escort|prostituci[oó]n)\b/i;

function parseDataUrl(imageUrl) {
  if (typeof imageUrl !== 'string') return null;
  const match = imageUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return null;
  return { mimeType: match[1].toLowerCase(), data: match[2] };
}

async function moderateAdultContent({ imageUrl = '', text = '', gemini = null } = {}) {
  const cleanText = String(text || '').trim();
  if (cleanText && ADULT_TEXT_PATTERN.test(cleanText)) {
    return {
      allowed: false,
      provider: 'heuristic',
      reason: 'Esta publicación contiene contenido +18 no permitido en RUTEA.',
    };
  }

  const apiKey = (gemini?.key || process.env.GEMINI_API_KEY || '').trim();
  const model = (process.env.GEMINI_VISION_MODEL || gemini?.model || process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  if (!apiKey) {
    return { allowed: true, provider: 'fallback', reason: '' };
  }

  const parts = [
    {
      text: [
        'Eres un moderador automático de contenido +18 (NSFW) para RUTEA, una red social de viajes y experiencias en Costa Rica.',
        'Permite TODO contenido normal: paisajes, playas, trajes de baño normales en playa/piscina, selfies, comida, personas, arte, mascotas, fiestas o viajes.',
        'Bloquea ÚNICAMENTE contenido +18 explícito: desnudez explícita, pornografía, actos sexuales explícitos o violencia gráfica extrema.',
        'Responde EXCLUSIVAMENTE en JSON válido sin markdown: {"isAdult18Plus": boolean, "reason": "breve explicación en español si es true, o vacío si es false"}',
        cleanText ? `Texto de la publicación: ${cleanText.slice(0, 600)}` : 'Sin texto adicional.',
      ].join('\n'),
    },
  ];

  const inlineImage = parseDataUrl(imageUrl);
  if (inlineImage) {
    parts.push({
      inline_data: {
        mime_type: inlineImage.mimeType,
        data: inlineImage.data,
      },
    });
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(9000),
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 120,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      return { allowed: true, provider: 'gemini-skip', reason: '' };
    }

    const payload = await response.json();
    const blockReason = payload?.promptFeedback?.blockReason;
    const ratings = payload?.promptFeedback?.safetyRatings || payload?.candidates?.[0]?.safetyRatings || [];
    const flaggedSafety = ratings.some((r) => (
      ['HARM_CATEGORY_SEXUALLY_EXPLICIT', 'HARM_CATEGORY_DANGEROUS_CONTENT'].includes(r.category)
      && ['MEDIUM', 'HIGH'].includes(r.probability)
    ));

    if (blockReason === 'SAFETY' || flaggedSafety) {
      return {
        allowed: false,
        provider: 'gemini-safety',
        reason: 'La IA detectó contenido +18 o no apto para todo público en esta publicación.',
      };
    }

    const rawText = payload?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed.isAdult18Plus === true) {
        return {
          allowed: false,
          provider: 'gemini',
          reason: parsed.reason || 'La IA detectó contenido +18 no permitido en RUTEA.',
        };
      }
    }
    return { allowed: true, provider: 'gemini', reason: '' };
  } catch {
    // Si la IA externa no responde a tiempo, no bloqueamos publicaciones normales
    return { allowed: true, provider: 'gemini-timeout', reason: '' };
  }
}

module.exports = { moderateAdultContent };
