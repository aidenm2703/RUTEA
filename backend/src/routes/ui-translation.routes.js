const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { asyncHandler } = require('../middlewares/asyncHandler');
const { normalizeLang, resolveRequestLang, translateUiBatch } = require('../services/translationService');

function createUiTranslationRouter(database, gemini) {
  const router = Router();
  router.use(rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Translation request limit reached. Please try again shortly.' },
  }));

  router.post('/', asyncHandler(async (request, response) => {
    const { strings } = request.body ?? {};
    const lang = normalizeLang(request.body?.lang) || resolveRequestLang(request);
    if (!Array.isArray(strings) || strings.length > 24
      || strings.some((value) => typeof value !== 'string' || value.length > 500)) {
      return response.status(400).json({ error: 'Submit up to 24 UI strings, each no longer than 500 characters.' });
    }
    const items = await translateUiBatch({ database, geminiConfig: gemini, strings, targetLang: lang });
    return response.json({ lang, items });
  }));
  return router;
}

module.exports = { createUiTranslationRouter };
