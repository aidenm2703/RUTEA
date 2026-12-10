const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');

const { tracked } = require('../services/integrationLogs');
const { cachedExternal } = require('../services/externalCache');
const base = 'https://places.googleapis.com/v1';
// Places API (New) only returns fields explicitly named in X-Goog-FieldMask.
// Keep the identity, location and photos together so a result can never borrow
// a photo from a different place.
const baseSearchFields = 'places.id,places.displayName,places.formattedAddress,places.location,places.googleMapsUri,places.rating,places.userRatingCount,places.types,places.photos,places.attributions,places.priceLevel,places.priceRange,places.currentOpeningHours.openNow';
const priceLevels = ['PRICE_LEVEL_FREE', 'PRICE_LEVEL_INEXPENSIVE', 'PRICE_LEVEL_MODERATE', 'PRICE_LEVEL_EXPENSIVE', 'PRICE_LEVEL_VERY_EXPENSIVE'];
const detailFields = [
  'id', 'displayName', 'formattedAddress', 'googleMapsUri', 'websiteUri', 'nationalPhoneNumber',
  'location', 'photos', 'rating', 'userRatingCount', 'regularOpeningHours.weekdayDescriptions', 'currentOpeningHours.openNow',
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
    let payload = null;
    try { payload = await response.json(); } catch { /* Non-JSON Google error. */ }
    const error = new Error(payload?.error?.message || 'Google Places request failed');
    error.upstreamStatus = response.status;
    error.googleStatus = payload?.error?.status || (response.status === 403 ? 'REQUEST_DENIED' : 'UPSTREAM_ERROR');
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
      const { photoUri } = await requestGoogle(key, `${photo.name}/media?maxWidthPx=800&skipHttpRedirect=true`, { timeout, database });
      const url = safePhotoUrl(photoUri, key);
      return { url, photoUri: url, authors: photo.authorAttributions ?? [], source: 'Google Places' };
    } catch (error) {
      if (![400, 404].includes(error.upstreamStatus)) throw error;
    }
  }
  return null;
}

async function wikipediaPhoto(database, name) {
  const title = String(name ?? '').trim().slice(0, 120);
  if (!title) return null;
  const key = `wikipedia-place-photo:${title.toLocaleLowerCase('es')}`;
  try {
    const cached = await cachedExternal(database, key, 'Wikipedia', 7 * 24 * 60 * 60 * 1000, async () => {
      const endpoint = `https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
      const response = await fetch(endpoint, {
        signal: AbortSignal.timeout(5000),
        headers: { Accept: 'application/json', 'User-Agent': 'RUTEA-CostaRica/1.0' },
      });
      if (!response.ok) return null;
      const page = await response.json();
      const photoUri = page.thumbnail?.source;
      if (!photoUri || new URL(photoUri).protocol !== 'https:') return null;
      return { url: photoUri, photoUri, source: 'Wikipedia', sourceUrl: page.content_urls?.desktop?.page ?? endpoint,
        authors: [{ displayName: 'Wikipedia', uri: page.content_urls?.desktop?.page ?? endpoint }] };
    });
    return cached.data ?? null;
  } catch {
    return null;
  }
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
      const optionalSearchFields = [
        ...(minRating != null ? ['places.rating'] : []),
        ...(priceLevel != null ? ['places.priceLevel'] : []),
        ...(openNow ? ['places.currentOpeningHours.openNow'] : []),
      ];
      const result = await requestGoogle(key, 'places:searchText', {
        fields: [...baseSearchFields.split(','), ...optionalSearchFields].join(','), database,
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
        if (!references.length && (checkDetailPhotos || withPhotos) && placeIdPattern.test(place.id ?? '')) {
          try {
            const details = await requestGoogle(key, `places/${place.id}`, {
              fields: 'id,displayName,formattedAddress,location,photos',
              timeout: 3500,
              database,
            });
            references = details.photos ?? [];
          } catch { /* Continue to the free fallback when Google has no photo references. */ }
        }
        let photo = null;
        if (references.length) photo = await getPhoto(key, place.id, references, 3500, database).catch(() => null);
        if (!photo && (withPhotos || checkDetailPhotos)) photo = await wikipediaPhoto(database, place.displayName?.text ?? query.trim());
        return { place: photo ? { ...place, photo } : place, hasReferences: references.length > 0, failed: !photo && (withPhotos || checkDetailPhotos) };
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

module.exports = { createGooglePlacesRouter, requestGoogle, photoNamePattern, placeIdPattern, safePhotoUrl, wikipediaPhoto };
