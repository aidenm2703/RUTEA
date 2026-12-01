const { Router } = require('express');
const { timingSafeEqual } = require('node:crypto');
const { rateLimit } = require('express-rate-limit');
const { lastRate, refreshRate, source } = require('../services/exchange');

function createExchangeRouter(database, authenticate) {
  const router = Router();
  router.get('/', authenticate, async (_request, response) => {
    const rate = await lastRate(database);
    return response.json({ rate, source });
  });
  router.post('/refresh', rateLimit({ windowMs: 60000, limit: 5 }), async (request, response) => {
    const secret = process.env.N8N_RUTEA_SECRET;
    const provided = Buffer.from(request.get('authorization') ?? '');
    const expected = Buffer.from('Bearer ' + secret);
    if (!secret || secret.length < 32 || provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
      return response.status(401).json({ error: 'Acceso no autorizado.' });
    }
    if (!process.env.BCCR_API_TOKEN) return response.status(503).json({ error: 'Configura el token del BCCR.' });
    try {
      return response.json({ rate: await refreshRate(database, process.env.BCCR_API_TOKEN) });
    } catch (error) {
      console.error('Error al actualizar BCCR', error.name);
      return response.status(502).json({ error: 'BCCR no disponible.', rate: await lastRate(database) });
    }
  });
  return router;
}

module.exports = { createExchangeRouter };
