const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { createExchangeController } = require('../controllers/exchange.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');
const { internalApiKey } = require('../middlewares/internalApiKey');

function createExchangeRouter(exchange, authenticate) {
  const router = Router();
  const controller = createExchangeController(exchange);
  router.get('/exchange-rate', authenticate, asyncHandler(controller.current));
  router.get('/exchange', authenticate, (_request, response) => response.redirect(307, '/api/exchange-rate'));
  router.post(['/internal/exchange-rate/refresh', '/exchange/refresh'], internalApiKey,
    rateLimit({ windowMs: 60000, limit: 5 }), asyncHandler(controller.refresh));
  return router;
}

module.exports = { createExchangeRouter, internal: internalApiKey };
