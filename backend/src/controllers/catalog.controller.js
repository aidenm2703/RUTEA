const catalog = require('../models/catalog.model');
const { resolveRequestLang, normalizeLang, translateRecords, translateText } = require('../services/translationService');

function createCatalogController(database, gemini = {}) {
  return {
    listProvinces: async (request, response) => {
      const lang = resolveRequestLang(request);
      const provinces = await catalog.listProvinces(database);
      const translated = await translateRecords({
        database,
        geminiConfig: gemini,
        entityType: 'province',
        records: provinces,
        idKey: 'slug',
        fields: ['curiosity', 'description'],
        targetLang: lang,
        maxGenerate: 7,
      });
      return response.json(translated);
    },
    listCantons: async (_request, response) => response.json(await catalog.listCantons(database)),
    listGlossary: async (request, response) => {
      const lang = resolveRequestLang(request);
      const terms = await catalog.listGlossary(database);
      const translated = await translateRecords({
        database,
        geminiConfig: gemini,
        entityType: 'glossary',
        records: terms,
        idKey: 'slug',
        fields: ['usage_notes', 'meaning'],
        targetLang: lang,
        maxGenerate: 10,
      });
      return response.json(translated);
    },
    trackSearch: async (request, response) => {
      await catalog.recordSearch(database, request.body?.query);
      return response.json({ recorded: true });
    },
    trackPlaceView: async (request, response) => {
      await catalog.recordPlaceView(database, request.body?.slug);
      return response.json({ recorded: true });
    },
    findProvince: async (request, response) => {
      const lang = resolveRequestLang(request);
      const province = await catalog.findProvince(database, request.params.slug);
      if (!province) return response.status(404).json({ error: 'Provincia no encontrada' });
      if (lang === 'es') return response.json(province);
      const [translatedProv] = await translateRecords({
        database,
        geminiConfig: gemini,
        entityType: 'province',
        records: [province],
        idKey: 'slug',
        fields: ['curiosity', 'description'],
        targetLang: lang,
        maxGenerate: 2,
      });
      const translatedPlaces = await translateRecords({
        database,
        geminiConfig: gemini,
        entityType: 'place',
        records: province.places ?? [],
        idKey: 'slug',
        fields: ['visit_notes'],
        targetLang: lang,
        maxGenerate: 6,
      });
      const translatedGlossary = await translateRecords({
        database,
        geminiConfig: gemini,
        entityType: 'glossary',
        records: province.glossary ?? [],
        idKey: 'slug',
        fields: ['usage_notes'],
        targetLang: lang,
        maxGenerate: 6,
      });
      return response.json({ ...translatedProv, places: translatedPlaces, glossary: translatedGlossary });
    },
    translateText: async (request, response) => {
      const { text, targetLang, entityType = 'custom', entityId = 'adhoc', field = 'text' } = request.body ?? {};
      const lang = normalizeLang(targetLang) || resolveRequestLang(request);
      if (typeof text !== 'string' || !text.trim() || text.length > 3000) {
        return response.status(400).json({ error: 'Texto inválido para traducir.' });
      }
      const res = await translateText({
        database,
        geminiConfig: gemini,
        entityType: String(entityType).slice(0, 40),
        entityId: String(entityId).slice(0, 120),
        field: String(field).slice(0, 40),
        originalText: text,
        targetLang: lang,
      });
      return response.json(res);
    },
  };
}

module.exports = { createCatalogController };
