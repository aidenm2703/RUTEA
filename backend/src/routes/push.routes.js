const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { asyncHandler } = require('../middlewares/asyncHandler');
const { createPushController } = require('../controllers/push.controller');

function createPushRouter(service, authenticate) {
  const router = Router();
  const controller = createPushController(service);
  router.get('/public-key', rateLimit({ windowMs: 60000, limit: 60 }), asyncHandler(controller.publicKey));
  router.post('/subscribe', authenticate, rateLimit({ windowMs: 60000, limit: 5 }), asyncHandler(controller.subscribe));
  router.delete('/subscribe', authenticate, rateLimit({ windowMs: 60000, limit: 10 }), asyncHandler(controller.unsubscribe));
  return router;
}

module.exports = { createPushRouter };
