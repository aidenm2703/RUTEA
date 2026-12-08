const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { createCatalogController } = require('../controllers/catalog.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');
const { validate } = require('../middlewares/validate');

function createCatalogRouter(database, gemini) {
  const router = Router();
  const controller = createCatalogController(database, gemini);
  const analyticsLimit = rateLimit({ windowMs: 60000, limit: 45, message: { error: 'Demasiadas consultas.' } });
  const translateLimit = rateLimit({ windowMs: 60000, limit: 30, message: { error: 'Demasiadas traducciones.' } });
  router.get('/cantons', asyncHandler(controller.listCantons));
  router.get('/provinces', asyncHandler(controller.listProvinces));
  router.get('/provinces/:slug', validate(({ params }) => /^[a-z0-9-]{1,100}$/.test(params.slug) || 'Identificador de provincia inválido'), asyncHandler(controller.findProvince));
  router.get('/glossary', asyncHandler(controller.listGlossary));
  router.post('/translate', translateLimit, asyncHandler(controller.translateText));
  router.post('/analytics/search', analyticsLimit, validate(({ body }) => typeof body?.query === 'string' && body.query.length <= 200 || 'Consulta invÃ¡lida'), asyncHandler(controller.trackSearch));
  router.post('/analytics/place-view', analyticsLimit, validate(({ body }) => typeof body?.slug === 'string' && /^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/.test(body.slug) || 'Lugar invÃ¡lido'), asyncHandler(controller.trackPlaceView));
  return router;
}

module.exports = { createCatalogRouter };
