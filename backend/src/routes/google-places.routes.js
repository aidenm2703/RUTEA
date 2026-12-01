const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');

const { tracked } = require('../services/integrationLogs');
const base = 'https://places.googleapis.com/v1';
const searchFields = 'places.id,places.displayName,places.formattedAddress,places.googleMapsUri,places.rating,places.userRatingCount,places.photos,places.attributions,places.priceLevel,places.priceRange,places.currentOpeningHours.openNow';
const priceLevels = ['PRICE_LEVEL_FREE', 'PRICE_LEVEL_INEXPENSIVE', 'PRICE_LEVEL_MODERATE', 'PRICE_LEVEL_EXPENSIVE', 'PRICE_LEVEL_VERY_EXPENSIVE'];
const detailFields = [
  'id', 'displayName', 'formattedAddress', 'googleMapsUri', 'websiteUri', 'nationalPhoneNumber',
  'rating', 'userRatingCount', 'regularOpeningHours.weekdayDescriptions', 'currentOpeningHours.openNow',
  'priceLevel', 'priceRange', 'reviews', 'attributions',
].join(',');
const placeIdPattern = /^[A-Za-z0-9_-]{1,255}$/;
const photoNamePattern = /^places\/[A-Za-z0-9_-]{1,255}\/photos\/[A-Za-z0-9_-]{1,2048}$/;

async function requestGoogle(key, path, { fields, body, timeout = 12000, database } = {}) {
  const endpoint = path.includes('/media') ? '/v1/places/:id/photos/:name/media'
    : path === 'places:searchText' ? '/v1/places:searchText' : '/v1/places/:id';
  return tracked(database, 'Google Places', endpoint, () => readGoogle(key, path, { fields, body, timeout }));
}
async function readGoogle(key, path, { fields, body, timeout }) {
  const response = await fetch(`${base}/${path}`, {
    method: body ? 'POST' : 'GET',
    signal: AbortSignal.timeout(timeout),
    redirect: 'error',
    headers: {
      'x-goog-api-key': key,
      ...(fields && { 'x-goog-fieldmask': fields }),
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const error = new Error('Google Places request failed');
    error.upstreamStatus = response.status;
    throw error;
  }
  return response.json();
}

function providerError(response, error) {
  if (error.upstreamStatus === 429) return response.status(429).json({ error: 'Google Places alcanzó su cuota. Intenta más tarde.' });
  if (error.upstreamStatus === 404) return response.status(404).json({ error: 'Google Maps ya no encuentra este lugar.' });
  return response.status(502).json({ error: 'Google Places no está disponible. Revisa la configuración o vuelve a intentarlo.' });
}

function safePhotoUrl(value, key) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.googleusercontent.com')
    || url.username || url.password || url.href.includes(key)) throw new Error('Invalid media URL');
  return url.href;
}

async function getPhoto(key, id, photos, timeout, database) {
  const candidates = photos.filter(({ name }) => typeof name === 'string' && photoNamePattern.test(name)
    && name.startsWith(`places/${id}/photos/`)).slice(0, 2);
  for (const photo of candidates) {
    try {
      const { photoUri } = await requestGoogle(key, `${photo.name}/media?maxWidthPx=720&skipHttpRedirect=true`, { timeout, database });
      return { url: safePhotoUrl(photoUri, key), authors: photo.authorAttributions ?? [] };
    } catch (error) {
      if (![400, 404].includes(error.upstreamStatus)) throw error;
    }
  }
  return null;
}

function createGooglePlacesRouter(key, database) {
  const router = Router();
  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.get('/status', (_request, response) => response.json({ available: Boolean(key) }));
  router.use((_request, response, next) => {
    if (!key) return response.status(503).json({ error: 'Google Places todavía no está configurado.' });
    next();
  });
  router.use(rateLimit({ windowMs: 60000, limit: 12,
    message: { error: 'Espera un minuto antes de consultar Google Maps de nuevo.' } }));

  router.post('/search', async (request, response) => {
    const { query, minRating, openNow, priceLevel, withPhotos, checkDetailPhotos } = request.body ?? {};
    if (typeof query !== 'string' || query.trim().length < 3 || query.length > 180) {
      return response.status(400).json({ error: 'Escribe una búsqueda de 3 a 180 caracteres.' });
    }
    if ((minRating != null && ![3, 3.5, 4, 4.5, 5].includes(minRating))
      || (priceLevel != null && !priceLevels.includes(priceLevel))
      || (openNow != null && typeof openNow !== 'boolean')
      || (withPhotos != null && typeof withPhotos !== 'boolean')
      || (checkDetailPhotos != null && typeof checkDetailPhotos !== 'boolean')) {
      return response.status(400).json({ error: 'Revisa los filtros de la búsqueda.' });
    }
    try {
      const result = await requestGoogle(key, 'places:searchText', {
        fields: searchFields, database,
        body: {
          textQuery: `${query.trim()}, Costa Rica`,
          languageCode: 'es', regionCode: 'CR', pageSize: 8,
          ...(minRating != null && { minRating }),
          ...(priceLevel != null && { priceLevels: [priceLevel] }),
          ...(openNow && { openNow: true }),
          locationRestriction: { rectangle: {
            low: { latitude: 8, longitude: -86 },
            high: { latitude: 11.3, longitude: -82.45 },
          } },
        },
      });
      const filtered = (result.places ?? []).filter((place) =>
        (minRating == null || (place.rating != null && place.rating >= minRating))
        && (priceLevel == null || place.priceLevel === priceLevel)
        && (!openNow || place.currentOpeningHours?.openNow === true));
      const previews = await Promise.all(filtered.map(async ({ photos = [], ...place }) => {
        let references = photos;
        try {
          if (!references.length && (checkDetailPhotos || withPhotos) && placeIdPattern.test(place.id ?? '')) {
            const details = await requestGoogle(key, `places/${place.id}`, { fields: 'photos', timeout: 3500, database });
            references = details.photos ?? [];
          }
          const photo = references.length ? await getPhoto(key, place.id, references, 3500, database) : null;
          return { place: photo ? { ...place, photo } : place, hasReferences: references.length > 0 };
        } catch {
          return { place, hasReferences: references.length > 0, failed: true };
        }
      }));
      const places = previews.map(({ place }) => place);
      return response.json({
        places: withPhotos ? places.filter((place) => place.photo) : places,
        photoReferences: previews.filter(({ hasReferences }) => hasReferences).length,
        photoLookupFailed: previews.some(({ failed }) => failed),
      });
    } catch (error) {
      return providerError(response, error);
    }
  });

  router.get('/:id', async (request, response) => {
    const { id } = request.params;
    if (!placeIdPattern.test(id)) return response.status(400).json({ error: 'Identificador de lugar inválido.' });
    try {
      const place = await requestGoogle(key, `places/${id}?languageCode=es&regionCode=CR`, { fields: detailFields, database });
      return response.json({ place });
    } catch (error) {
      return providerError(response, error);
    }
  });
  return router;
}

module.exports = { createGooglePlacesRouter, requestGoogle, photoNamePattern, placeIdPattern, safePhotoUrl };
