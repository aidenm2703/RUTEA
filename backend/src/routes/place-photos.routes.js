const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { requestGoogle, photoNamePattern, placeIdPattern, safePhotoUrl } = require('./google-places.routes');
const {
  fetchFreshGooglePhotoList,
  fetchGooglePhotoBinary,
  resolveGooglePlaceForCatalogItem,
} = require('../services/googlePhotoResolver');
const { createGeoExploreService } = require('../services/geoExploreService');

const slugPattern = /^[a-z0-9-]{2,130}$/;
const legacyPhotoRefPattern = /^[A-Za-z0-9_-]{20,2048}$/;

function photoError(response, error) {
  const statusMap = {
    400: { code: 'INVALID_ID', message: 'Identificador de lugar o fotografía inválido.' },
    403: { code: 'REQUEST_DENIED', message: 'Google Places denegó el acceso (403). Verifica Places API (New), facturación y restricciones de la clave.' },
    404: { code: 'ZERO_RESULTS', message: 'Fotografía no disponible' },
    429: { code: 'RATE_LIMITED', message: 'Google Places alcanzó su límite de consultas. Intenta más tarde.' },
    503: { code: 'NOT_CONFIGURED', message: 'La clave de Google Places no está configurada en el servidor.' },
  };
  const status = Object.hasOwn(statusMap, error?.upstreamStatus) ? error.upstreamStatus : 502;
  const info = statusMap[status] ?? { code: 'UPSTREAM_ERROR', message: 'No se pudo consultar la fotografía.' };
  return response.status(status).json({
    error: info.message,
    code: error?.googleStatus || info.code,
    fallbackUrl: '/images/rutea-placeholder.jpg',
  });
}

async function listPhotos(key, id, database) {
  const { photos = [] } = await requestGoogle(key, 'places/' + id, {
    fields: 'id,displayName,formattedAddress,location,photos',
    database,
  });
  return photos
    .filter(({ name }) => typeof name === 'string' && photoNamePattern.test(name) && name.startsWith('places/' + id + '/photos/'))
    .slice(0, 6)
    .map(({ name, authorAttributions = [] }) => ({ name, authorAttributions }));
}

/**
 * Public image proxy router so <img src="/api/places/:id/photo"> works directly
 * without exposing GOOGLE_PLACES_API_KEY and without requiring Authorization headers on <img>.
 */
function createPublicPlacePhotoRouter(key, database) {
  const router = Router();
  router.use(rateLimit({ windowMs: 60000, limit: 240 }));

  router.get('/:id/photo', async (request, response) => {
    const rawId = String(request.params.id || '').trim();
    const isGoogleId = placeIdPattern.test(rawId);
    const isSlug = slugPattern.test(rawId);
    if (!isGoogleId && !isSlug) {
      return response.status(400).json({
        error: 'Identificador de lugar inválido.',
        code: 'INVALID_ID',
        fallbackUrl: '/images/rutea-placeholder.jpg',
      });
    }

    const w = Math.min(1600, Math.max(100, Number(request.query.w) || 800));
    const h = Math.min(1600, Math.max(100, Number(request.query.h) || 500));
    const photoName = typeof request.query.name === 'string' ? request.query.name.trim() : '';
    const photoReference = typeof request.query.photoreference === 'string' ? request.query.photoreference.trim() : '';
    const wantsJson = request.query.format === 'json' || request.get('accept') === 'application/json';
    const apiKey = key || process.env.GOOGLE_PLACES_API_KEY?.trim() || '';

    try {
      // 1. Direct New API photo_name or Legacy photo_reference
      if (photoName || photoReference) {
        if (photoName && !photoNamePattern.test(photoName)) {
          return response.status(400).json({ error: 'photo_name inválido.', code: 'INVALID_ID' });
        }
        if (photoReference && !legacyPhotoRefPattern.test(photoReference)) {
          return response.status(400).json({ error: 'photo_reference inválido.', code: 'INVALID_ID' });
        }
        if (wantsJson) {
          const proxyUrl = photoName
            ? `/api/places/${encodeURIComponent(rawId)}/photo?name=${encodeURIComponent(photoName)}&w=${w}&h=${h}`
            : `/api/places/${encodeURIComponent(rawId)}/photo?photoreference=${encodeURIComponent(photoReference)}&w=${w}`;
          return response.json({ url: proxyUrl, status: 'OK' });
        }
        const { buffer, contentType } = await fetchGooglePhotoBinary({
          photoName,
          photoReference,
          maxWidthPx: w,
          maxHeightPx: h,
          key: apiKey,
        });
        response.set('Content-Type', contentType);
        response.set('Cache-Control', 'public, max-age=86400');
        return response.send(buffer);
      }

      // 2. Resolve from catalog DB (by slug or google_place_id)
      let placeRow = null;
      if (database?.query) {
        const { rows } = await database.query(
          `select p.slug, p.name, p.category, p.latitude::float8, p.longitude::float8,
             p.google_place_id, p.photo_url, p.photo_source, p.photo_verified,
             pr.name as province_name, c.name as canton_name
           from rutea.places p
           left join rutea.provinces pr on pr.slug = p.province_slug
           left join rutea.cantons c on c.code = p.canton_code
           where p.slug = $1 or p.google_place_id = $1
           limit 1`,
          [rawId],
        ).catch(() => ({ rows: [] }));
        placeRow = rows[0] ?? null;
      }

      // If catalog has a non-Google verified photo_url
      if (placeRow?.photo_url && placeRow.photo_source !== 'google_places' && request.query.preferOwn === 'true') {
        if (wantsJson) {
          return response.json({
            url: placeRow.photo_url,
            photos: [{ url: placeRow.photo_url, title: placeRow.name, source: placeRow.photo_source || 'Catálogo RUTEA' }],
            status: 'OK',
          });
        }
        response.set('Cache-Control', 'public, max-age=86400');
        return response.redirect(302, placeRow.photo_url);
      }

      // A catalog place can still continue through Wikimedia/Wikipedia when
      // Google is temporarily unavailable. A bare external ID has no name to
      // search, so report its configuration error directly.
      if (!apiKey && !placeRow) {
        return response.status(503).json({
          error: 'Google Places API no está configurada.',
          code: 'NOT_CONFIGURED',
          fallbackUrl: '/images/rutea-placeholder.jpg',
        });
      }

      let gId = placeRow?.google_place_id || (isGoogleId ? rawId : '');
      let photosList = [];
      let googleError = !apiKey ? 'NOT_CONFIGURED' : null;

      if (!gId && placeRow && apiKey) {
        const resolved = await resolveGooglePlaceForCatalogItem(database, apiKey, {
          slug: placeRow.slug,
          name: placeRow.name,
          category: placeRow.category,
          latitude: placeRow.latitude,
          longitude: placeRow.longitude,
          province: placeRow.province_name,
          canton: placeRow.canton_name,
        }).catch((error) => {
          googleError = error.googleStatus || error.message;
          return { matched: false };
        });
        if (resolved.matched) {
          gId = resolved.googlePlaceId;
          photosList = resolved.photos ?? [];
        }
      }

      if (gId && photosList.length === 0 && apiKey) {
        photosList = await fetchFreshGooglePhotoList(database, apiKey, gId).catch((error) => {
          googleError = error.googleStatus || error.message;
          return [];
        });
      }

      const firstPhotoName = photosList[0]?.name;
      if (!firstPhotoName) {
        const query = `${placeRow?.name || rawId} ${placeRow?.province_name || ''} Costa Rica`.trim();
        const publicResult = await createGeoExploreService(database).resolvePlacePhoto({
          id: placeRow?.slug || rawId,
          slug: placeRow?.slug || rawId,
          name: placeRow?.name || rawId,
          province: placeRow?.province_name || '',
          category: placeRow?.category || '',
          latitude: placeRow?.latitude ?? null,
          longitude: placeRow?.longitude ?? null,
          skipGoogle: true,
        }).catch((error) => ({ photos: [], diagnostics: [{ source: 'Wikimedia/Wikipedia', query, photos: 0, error: error.message }] }));
        const publicPhotos = publicResult.photos ?? [];
        if (publicPhotos.length) {
          if (wantsJson) return response.json({ url: publicPhotos[0].url, photos: publicPhotos, source: publicPhotos[0].source, status: 'OK' });
          response.set('Cache-Control', 'public, max-age=86400');
          return response.redirect(302, publicPhotos[0].url);
        }
        if (placeRow?.photo_url && placeRow.photo_source !== 'google_places' && placeRow.photo_verified) {
          if (wantsJson) return response.json({
            url: placeRow.photo_url,
            photos: [{ url: placeRow.photo_url, title: placeRow.name, source: placeRow.photo_source || 'RUTEA' }],
            status: 'OK',
          });
          response.set('Cache-Control', 'public, max-age=86400');
          return response.redirect(302, placeRow.photo_url);
        }
        console.warn('[RUTEA Photo] Fotografia no disponible', {
          id: gId || placeRow?.slug || rawId,
          nombre: placeRow?.name || rawId,
          consulta: query,
          respuesta: [...(publicResult.diagnostics ?? []), ...(googleError ? [{ source: 'Google Places', query, photos: 0, error: googleError }] : [])],
          cantidadFotos: 0,
          fuente: 'placeholder',
          error: googleError || 'Google, Wikimedia/Wikipedia e imagen propia no devolvieron una foto valida.',
        });
        if (googleError === 'REQUEST_DENIED') {
          return photoError(response, { upstreamStatus: 403, googleStatus: googleError });
        }
        return response.status(404).json({
          error: 'Fotografía no disponible',
          code: 'ZERO_RESULTS',
          photos: [],
          fallbackUrl: '/images/rutea-placeholder.jpg',
        });
      }

      if (wantsJson) {
        const mapped = photosList.map((p) => ({
          photo_name: p.name,
          url: `/api/places/${encodeURIComponent(gId)}/photo?name=${encodeURIComponent(p.name)}&w=${w}&h=${h}`,
          author: p.authorAttributions?.[0]?.displayName || 'Google',
          source: 'Google Places',
          google_place_id: gId,
        }));
        return response.json({ url: mapped[0].url, photos: mapped, google_place_id: gId, status: 'OK' });
      }

      const { buffer, contentType } = await fetchGooglePhotoBinary({
        photoName: firstPhotoName,
        maxWidthPx: w,
        maxHeightPx: h,
        key: apiKey,
      });
      response.set('Content-Type', contentType);
      response.set('Cache-Control', 'public, max-age=86400');
      return response.send(buffer);
    } catch (error) {
      return photoError(response, error);
    }
  });

  return router;
}

function createPlacePhotosRouter(key, database) {
  const router = Router();
  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.use(rateLimit({ windowMs: 60000, limit: 60 }));
  router.get('/:id/photos', async (request, response) => {
    if (!placeIdPattern.test(request.params.id)) return response.status(400).json({ error: 'Lugar inválido.', code: 'INVALID_ID' });
    if (!key) return response.status(503).json({ error: 'La consulta de fotos no está configurada.', code: 'NOT_CONFIGURED' });
    try {
      const photos = await listPhotos(key, request.params.id, database);
      return response.json({
        photos: photos.map((p) => ({
          ...p,
          url: `/api/places/${encodeURIComponent(request.params.id)}/photo?name=${encodeURIComponent(p.name)}&w=800&h=500`,
        })),
      });
    } catch (error) {
      return photoError(response, error);
    }
  });
  router.get('/photo', async (request, response) => {
    const { name, w = '800', h = '500', refresh } = request.query;
    if (typeof name !== 'string' || !photoNamePattern.test(name)
      || typeof w !== 'string' || !/^\d{1,4}$/.test(w) || Number(w) < 1 || Number(w) > 1600) {
      return response.status(400).json({ error: 'Identificador o tamaño de foto inválido.', code: 'INVALID_ID' });
    }
    if (!key) return response.status(503).json({ error: 'La consulta de fotos no está configurada.', code: 'NOT_CONFIGURED' });
    try {
      let media;
      try {
        media = await requestGoogle(key, `${name}/media?maxWidthPx=${w}&maxHeightPx=${h}&skipHttpRedirect=true`, { database });
      } catch (error) {
        if (![400, 404].includes(error.upstreamStatus)) throw error;
        if (refresh === '0') return response.status(404).json({ error: 'Fotografía no disponible', code: 'ZERO_RESULTS' });
        const photos = await listPhotos(key, name.split('/')[1], database);
        return response.status(404).json({ error: 'Fotografía no disponible', code: 'ZERO_RESULTS', photos });
      }
      const url = safePhotoUrl(media.photoUri, key);
      return request.get('accept') === 'application/json'
        ? response.json({ url }) : response.redirect(302, url);
    } catch (error) {
      return photoError(response, error);
    }
  });
  return router;
}

module.exports = { createPlacePhotosRouter, createPublicPlacePhotoRouter };
