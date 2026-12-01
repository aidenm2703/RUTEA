const { Router } = require('express');
const { source } = require('../services/weatherService');
function createWeatherRouter(weather) {
  const router = Router();
  router.get('/', async (request, response) => {
    const { canton, days = '5' } = request.query;
    if (typeof canton !== 'string' || !/^\d{3}$/.test(canton)
      || typeof days !== 'string' || !/^(?:[1-9]|1[0-6])$/.test(days)) {
      return response.status(400).json({ error: 'Usa un código cantonal y entre 1 y 16 días.' });
    }
    return response.json({ forecast: await weather.forCanton(Number(canton), Number(days)), source });
  });
  return router;
}
module.exports = { createWeatherRouter };
