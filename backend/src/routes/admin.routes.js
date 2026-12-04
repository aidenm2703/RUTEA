const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { createAdminController } = require('../controllers/admin.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');
const { requireRole } = require('../middlewares/requireRole');
const { validate } = require('../middlewares/validate');

const collections = new Set(['places', 'glossary', 'badges', 'stamps', 'events']);
const onlyAdminCollections = validate(({ params }) => collections.has(params.collection) || 'Sección administrativa inválida.');
const writeLimit = rateLimit({ windowMs: 60000, limit: 40, message: { error: 'Demasiados cambios. Intenta de nuevo en un minuto.' } });

function createAdminRouter(database) {
  const router = Router();
  const controller = createAdminController(database);
  router.use(requireRole('admin'));
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.get('/overview', asyncHandler(controller.overview));
  router.get('/analytics', asyncHandler(controller.analytics));
  router.get('/quality', asyncHandler(controller.quality));
  router.get('/community', asyncHandler(controller.communityQueue));
  router.patch('/community/:kind/:id', writeLimit, asyncHandler(controller.moderateCommunity));
  router.get('/trips', asyncHandler(controller.trips));
  router.patch('/trips/:id', writeLimit, asyncHandler(controller.updateTrip));
  router.delete('/trips/:id', writeLimit, asyncHandler(controller.deleteTrip));
  router.get('/export/:collection.csv', onlyAdminCollections, asyncHandler(controller.exportCollection));
  router.get('/users', asyncHandler(controller.users));
  router.patch('/users/:id', writeLimit, asyncHandler(controller.updateUser));
  router.delete('/users/:id', writeLimit, asyncHandler(controller.deleteUser));
  router.get('/reviews', asyncHandler(controller.reviews));
  router.patch('/reviews/:id', writeLimit, asyncHandler(controller.moderateReview));
  router.delete('/reviews/:id', writeLimit, asyncHandler(controller.deleteReview));
  router.get('/integrations', asyncHandler(controller.integrationLogs));
  router.get('/actions', asyncHandler(controller.actionLogs));
  router.get('/:collection', onlyAdminCollections, asyncHandler(controller.listCollection));
  router.post('/:collection', writeLimit, onlyAdminCollections, asyncHandler(controller.createCollection));
  router.patch('/:collection/:id', writeLimit, onlyAdminCollections, asyncHandler(controller.updateCollection));
  router.delete('/:collection/:id', writeLimit, onlyAdminCollections, asyncHandler(controller.deleteCollection));
  return router;
}

module.exports = { createAdminRouter };
