const { source } = require('../services/weatherService');

function createWeatherController(weather) {
  return {
    forecast: async (request, response) => {
      const { canton, days = '5' } = request.query;
      if (typeof canton !== 'string' || !/^\d{3}$/.test(canton)
        || typeof days !== 'string' || !/^(?:[1-9]|1[0-6])$/.test(days)) {
        return response.status(400).json({ error: 'Usa un código cantonal y entre 1 y 16 días.' });
      }
      const [forecast, airQuality] = await Promise.all([
        weather.forCanton(Number(canton), Number(days)),
        weather.airQualityForCanton
          ? weather.airQualityForCanton(Number(canton), Math.min(Number(days), 5)).catch(() => null)
          : Promise.resolve(null),
      ]);
      return response.json({ forecast, airQuality, source });
    },
    airQuality: async (request, response) => {
      const { canton, days = '2' } = request.query;
      if (typeof canton !== 'string' || !/^\d{3}$/.test(canton)
        || typeof days !== 'string' || !/^[1-5]$/.test(days)) {
        return response.status(400).json({ error: 'Usa un código cantonal y entre 1 y 5 días.' });
      }
      const airQuality = weather.airQualityForCanton
        ? await weather.airQualityForCanton(Number(canton), Number(days)) : null;
      return response.json({ airQuality, source: 'https://open-meteo.com/en/docs/air-quality-api' });
    },
  };
}

module.exports = { createWeatherController };
