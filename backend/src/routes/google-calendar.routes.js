const { Router } = require('express');
const { asyncHandler } = require('../middlewares/asyncHandler');

function createGoogleCalendarRouter(service, authenticate) {
  const router = Router();

  router.get('/callback', asyncHandler(async (request, response) => {
    if (request.query.error) return response.redirect(service.frontendUrl('denied'));
    try {
      const result = await service.callback(request.query.code, request.query.state);
      return response.redirect(service.frontendUrl(result.failed ? 'partial' : 'connected'));
    } catch (error) {
      console.warn('[google-calendar] No se pudo completar la autorización:', error.code || error.name);
      return response.redirect(service.frontendUrl('error'));
    }
  }));

  router.get('/status', authenticate, asyncHandler(async (request, response) => {
    response.set('Cache-Control', 'no-store');
    return response.json(await service.status(request.user.id));
  }));

  router.post('/connect', authenticate, asyncHandler(async (request, response) => {
    return response.json(await service.connect(request.user.id));
  }));

  router.delete('/connection', authenticate, asyncHandler(async (request, response) => {
    return response.json(await service.disconnect(request.user.id));
  }));

  return router;
}

module.exports = { createGoogleCalendarRouter };
