const { Router } = require('express');
const { timingSafeEqual } = require('node:crypto');
const { rateLimit } = require('express-rate-limit');
const { source } = require('../services/exchangeRateService');

function internal(request, response, next) {
  const secret = process.env.INTERNAL_API_KEY;
  const actual = Buffer.from(request.get('authorization') ?? '');
  const expected = Buffer.from('Bearer ' + secret);
  if (!secret || secret.length < 32 || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return response.status(401).json({ error: 'Acceso no autorizado.' });
  }
  return next();
}
function createExchangeRouter(exchange, authenticate) {
  const router = Router();
  router.get('/exchange-rate', authenticate, async (_request, response) => response.json({ rate: await exchange.get(), source }));
  router.get('/exchange', authenticate, (_request, response) => response.redirect(307, '/api/exchange-rate'));
  router.post(['/internal/exchange-rate/refresh', '/exchange/refresh'], internal, rateLimit({ windowMs: 60000, limit: 5 }),
    async (_request, response) => {
      const rate = await exchange.get(true);
      return response.status(rate ? 200 : 503).json({ rate, source });
    });
  return router;
}
module.exports = { createExchangeRouter, internal };
