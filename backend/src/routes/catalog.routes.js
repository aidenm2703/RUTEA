const { Router } = require('express');
const { createCatalogController } = require('../controllers/catalog.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');
const { validate } = require('../middlewares/validate');

function createCatalogRouter(database) {
  const router = Router();
  const controller = createCatalogController(database);
  router.get('/cantons', asyncHandler(controller.listCantons));
  router.get('/provinces', asyncHandler(controller.listProvinces));
  router.get('/provinces/:slug', validate(({ params }) => /^[a-z0-9-]{1,100}$/.test(params.slug) || 'Identificador de provincia inválido'), asyncHandler(controller.findProvince));
  router.get('/glossary', asyncHandler(controller.listGlossary));
  return router;
}

module.exports = { createCatalogRouter };
