const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { requestGoogle, photoNamePattern, placeIdPattern, safePhotoUrl } = require('./google-places.routes');

function photoError(response, error) {
  const messages = {
    403: 'Google denegó el acceso a las fotos. Revisa los permisos o la cuota.',
    404: 'Sin foto disponible',
    429: 'Google alcanzó su límite de consultas. Intenta más tarde.',
  };
  const status = Object.hasOwn(messages, error.upstreamStatus) ? error.upstreamStatus : 502;
  return response.status(status).json({ error: messages[status] ?? 'No se pudo consultar la foto.' });
}

async function listPhotos(key, id, database) {
  const { photos = [] } = await requestGoogle(key, 'places/' + id, { fields: 'photos', database });
  return photos.filter(({ name }) => typeof name === 'string' && photoNamePattern.test(name)
    && name.startsWith('places/' + id + '/photos/')).slice(0, 6)
    .map(({ name, authorAttributions = [] }) => ({ name, authorAttributions }));
}

function createPlacePhotosRouter(key, database) {
  const router = Router();
  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.use(rateLimit({ windowMs: 60000, limit: 30 }));
  router.get('/:id/photos', async (request, response) => {
    if (!placeIdPattern.test(request.params.id)) return response.status(400).json({ error: 'Lugar inválido.' });
    if (!key) return response.status(503).json({ error: 'La consulta de fotos no está configurada.' });
    try {
      return response.json({ photos: await listPhotos(key, request.params.id, database) });
    } catch (error) {
      return photoError(response, error);
    }
  });
  router.get('/photo', async (request, response) => {
    const { name, w = '720', refresh } = request.query;
    if (typeof name !== 'string' || !photoNamePattern.test(name)
      || typeof w !== 'string' || !/^\d{1,4}$/.test(w) || Number(w) < 1 || Number(w) > 1600) {
      return response.status(400).json({ error: 'Identificador o tamaño de foto inválido.' });
    }
    if (!key) return response.status(503).json({ error: 'La consulta de fotos no está configurada.' });
    try {
      let media;
      try {
        media = await requestGoogle(key, name + '/media?maxWidthPx=' + w + '&skipHttpRedirect=true', { database });
      } catch (error) {
        if (![400, 404].includes(error.upstreamStatus)) throw error;
        if (refresh === '0') return response.status(404).json({ error: 'Sin foto disponible' });
        // A fresh list preserves each photo's own author attribution in the UI.
        const photos = await listPhotos(key, name.split('/')[1], database);
        return response.status(404).json({ error: 'Sin foto disponible', photos });
      }
      const url = safePhotoUrl(media.photoUri, key);
      return request.get('accept') === 'application/json'
        ? response.json({ url: url }) : response.redirect(302, url);
    } catch (error) {
      return photoError(response, error);
    }
  });
  return router;
}

module.exports = { createPlacePhotosRouter };
