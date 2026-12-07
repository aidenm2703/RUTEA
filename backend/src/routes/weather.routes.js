const { Router } = require('express');
const { createWeatherController } = require('../controllers/weather.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');

function createWeatherRouter(weather) {
  const router = Router();
  const controller = createWeatherController(weather);
  router.get('/', asyncHandler(controller.forecast));
  router.get('/air', asyncHandler(controller.airQuality));
  return router;
}

module.exports = { createWeatherRouter };
