const { tracked } = require('./integrationLogs');
const { cachedExternal } = require('./externalCache');

const PLACES_API_BASE = 'https://places.googleapis.com/v1';
// Campos obligatorios para la búsqueda: sin places.location la distancia no se valida
// y sin places.photos no llega ninguna referencia de foto.
const SEARCH_TEXT_FIELDS = 'places.id,places.displayName,places.formattedAddress,places.location,places.types,places.photos';
// The Details response is also used to repair a stale/omitted search photo list.
// Request the complete identity set, not only photos, so diagnostics can prove
// that the photo belongs to the same place.
const DETAIL_PHOTO_FIELDS = 'id,displayName,formattedAddress,location,photos';
const PHOTO_LIST_TTL_MS = 24 * 60 * 60 * 1000;
const PHOTO_LIST_EMPTY_TTL_MS = 10 * 60 * 1000;
const GENERIC_WORDS_RE = /\b(hotel|cabinas|cabanas|hostel|lodge|resort|restaurante|soda|cafe|cafeteria|bar|parque|nacional|reserva|biologica|museo|mirador|finca|centro|turistico|de|del|la|el|los|las|en|y|cr|costa|rica)\b/gi;

const CATEGORY_COMPATIBLE_TYPES = {
  lodging: new Set(['lodging', 'hotel', 'motel', 'resort_hotel', 'bed_and_breakfast', 'campground', 'rv_park', 'guest_house', 'hostel', 'cottage', 'cabin']),
  restaurant: new Set(['restaurant', 'cafe', 'coffee_shop', 'bakery', 'bar', 'meal_takeaway', 'fast_food_restaurant', 'ice_cream_shop', 'food']),
  nature: new Set(['park', 'national_park', 'state_park', 'natural_feature', 'tourist_attraction', 'hiking_area', 'campground', 'garden', 'botanical_garden', 'zoo', 'beach']),
  culture: new Set(['museum', 'art_gallery', 'cultural_center', 'tourist_attraction', 'historical_landmark', 'monument', 'library', 'performing_arts_theater', 'church']),
};

function normalizePlaceName(value) {
  const base = String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const distinctive = base.replace(GENERIC_WORDS_RE, ' ').replace(/\s+/g, ' ').trim();
  // Nombres formados solo por palabras genéricas ("Museo Nacional de Costa Rica") conservan su forma completa;
  // antes quedaban vacíos y nunca coincidían con Google.
  return distinctive || base;
}

function nameSimilarity(a, b) {
  const normA = normalizePlaceName(a);
  const normB = normalizePlaceName(b);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;
  if (normA.includes(normB) || normB.includes(normA)) return 0.85;
  const tokensA = new Set(normA.split(' ').filter((t) => t.length >= 2));
  const tokensB = new Set(normB.split(' ').filter((t) => t.length >= 2));
  if (!tokensA.size || !tokensB.size) return 0;
  let intersection = 0;
  for (const t of tokensA) if (tokensB.has(t)) intersection += 1;
  return intersection / Math.max(tokensA.size, tokensB.size);
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  if ([lat1, lon1, lat2, lon2].some((v) => v == null || !Number.isFinite(Number(v)))) return null;
  const toRad = (deg) => (Number(deg) * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isTypeCompatible(category, types = []) {
  const allowed = CATEGORY_COMPATIBLE_TYPES[category];
  if (!allowed) return false;
  return types.some((t) => allowed.has(t));
}

function scoreGoogleCandidate(place, candidate) {
  const candidateName = candidate.displayName?.text || '';
  const sim = nameSimilarity(place.name, candidateName);
  const dist = haversineMeters(
    place.latitude,
    place.longitude,
    candidate.location?.latitude,
    candidate.location?.longitude,
  );
  const compatible = isTypeCompatible(place.category, candidate.types || []);

  const hasCoords = dist !== null;
  const passByName = sim >= 0.6 && (!hasCoords || dist < 500);
  const passByDistanceAndType = hasCoords && dist < 150 && compatible;

  if (!passByName && !passByDistanceAndType) return null;

  const distScore = hasCoords ? Math.max(0, 1 - dist / 500) : 0.5;
  const typeBonus = compatible ? 0.2 : 0;
  const totalScore = sim * 0.65 + distScore * 0.35 + typeBonus;
  return { candidate, sim, dist, compatible, totalScore };
}

function pickBestGoogleCandidate(place, candidates = []) {
  const scored = candidates
    .map((candidate) => scoreGoogleCandidate(place, candidate))
    .filter(Boolean)
    .sort((a, b) => b.totalScore - a.totalScore);
  return scored[0] ?? null;
}

function getDailyLimit() {
  const raw = Number(process.env.GOOGLE_PHOTOS_DAILY_LIMIT || 500);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 500;
}

const currentDateCR = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date());

// Per-endpoint circuit breaker: when Google answers 429 (quota) or 403 (denied)
// we stop calling that specific endpoint for a while instead of burning quota
// and silently returning "no photo" for every card.
const googleBlocks = new Map(); // kind -> { until, status, reason }
const searchMisses = new Map(); // slug -> expiry ms (no confident Google match)
const SEARCH_MISS_TTL_MS = 24 * 60 * 60 * 1000;

function endpointKind(path) {
  if (path.includes('/media')) return 'media';
  if (path === 'places:searchText') return 'searchText';
  return 'details';
}

function getGoogleBlock(kind) {
  const block = googleBlocks.get(kind);
  if (!block) return null;
  if (Date.now() > block.until) {
    googleBlocks.delete(kind);
    return null;
  }
  return block;
}

function registerGoogleFailure(kind, status, reason) {
  if (status === 429) {
    googleBlocks.set(kind, { until: Date.now() + 60 * 60 * 1000, status, reason: reason || 'RESOURCE_EXHAUSTED' });
  } else if (status === 403) {
    googleBlocks.set(kind, { until: Date.now() + 30 * 60 * 1000, status, reason: reason || 'REQUEST_DENIED' });
  }
}

function getGoogleStatusSummary() {
  return Object.fromEntries(['searchText', 'details', 'media'].map((kind) => {
    const block = getGoogleBlock(kind);
    return [kind, block ? { blocked: true, status: block.status, reason: block.reason } : { blocked: false }];
  }));
}

function isSearchMiss(slug) {
  const expiry = searchMisses.get(slug);
  if (!expiry) return false;
  if (Date.now() > expiry) {
    searchMisses.delete(slug);
    return false;
  }
  return true;
}

async function checkAndConsumeQuota(database, amount = 1) {
  const limit = getDailyLimit();
  if (!database?.query) return { allowed: true, used: 0, limit };
  const today = currentDateCR();
  try {
    const { rows: [row] } = await database.query(
      'select calls_count from rutea.google_photo_quota where quota_date = $1::date',
      [today],
    );
    const current = Number(row?.calls_count ?? 0);
    if (current + amount > limit) return { allowed: false, used: current, limit };
    await database.query(
      `insert into rutea.google_photo_quota (quota_date, calls_count, updated_at)
       values ($1::date, $2, now())
       on conflict (quota_date) do update
       set calls_count = rutea.google_photo_quota.calls_count + $2, updated_at = now()`,
      [today, amount],
    );
    return { allowed: true, used: current + amount, limit };
  } catch {
    return { allowed: true, used: 0, limit };
  }
}

async function callPlacesApi(key, path, { fields, body, database, timeout = 9000 } = {}) {
  const kind = endpointKind(path);
  const block = getGoogleBlock(kind);
  if (block) {
    const blocked = new Error(`Google Places ${kind} temporalmente bloqueado (${block.reason}).`);
    blocked.upstreamStatus = block.status;
    blocked.googleStatus = block.reason;
    blocked.circuitOpen = true;
    throw blocked;
  }
  const endpoint = path.includes('/media') ? '/v1/places/:id/photos/:name/media'
    : path === 'places:searchText' ? '/v1/places:searchText' : '/v1/places/:id';
  return tracked(database, 'Google Places', endpoint, async () => {
    const response = await fetch(`${PLACES_API_BASE}/${path}`, {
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
      let detail = null;
      try { detail = await response.json(); } catch { detail = null; }
      const error = new Error(detail?.error?.message || 'Google Places request failed');
      error.upstreamStatus = response.status;
      error.googleStatus = detail?.error?.status || (response.status === 403 ? 'REQUEST_DENIED' : 'UPSTREAM_ERROR');
      error.googleMessage = detail?.error?.message || '';
      registerGoogleFailure(kind, response.status, error.googleStatus);
      throw error;
    }
    return response.json();
  });
}

function buildGooglePhotoUrl({ photoName = '', photoReference = '', maxWidthPx = 800, maxHeightPx = 500, key = '' }) {
  const w = Math.min(1600, Math.max(100, Number(maxWidthPx) || 800));
  const h = Math.min(1600, Math.max(100, Number(maxHeightPx) || 500));
  if (photoName) {
    return `${PLACES_API_BASE}/${photoName}/media?maxWidthPx=${w}&maxHeightPx=${h}&key=${encodeURIComponent(key)}`;
  }
  if (photoReference) {
    return `https://maps.googleapis.com/maps/api/place/photo?maxwidth=${w}&photoreference=${encodeURIComponent(photoReference)}&key=${encodeURIComponent(key)}`;
  }
  return '';
}

async function fetchGooglePhotoBinary({ photoName = '', photoReference = '', maxWidthPx = 800, maxHeightPx = 500, key = '', timeout = 10000 }) {
  if (!key) {
    const error = new Error('Google Places API key no configurada.');
    error.upstreamStatus = 503;
    error.googleStatus = 'NOT_CONFIGURED';
    throw error;
  }
  const url = buildGooglePhotoUrl({ photoName, photoReference, maxWidthPx, maxHeightPx, key });
  if (!url) {
    const error = new Error('Identificador de foto inválido.');
    error.upstreamStatus = 400;
    error.googleStatus = 'INVALID_ID';
    throw error;
  }
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) {
    let detail = null;
    try { detail = await response.json(); } catch { detail = null; }
    const error = new Error(detail?.error?.message || 'No se pudo obtener la fotografía desde Google Places.');
    error.upstreamStatus = response.status;
    error.googleStatus = detail?.error?.status || (response.status === 403 ? 'REQUEST_DENIED' : 'UPSTREAM_ERROR');
    throw error;
  }
  const contentType = response.headers.get('content-type') || 'image/jpeg';
  if (!contentType.startsWith('image/')) {
    const error = new Error('Google Places no devolvió una imagen válida.');
    error.upstreamStatus = 502;
    error.googleStatus = 'INVALID_MEDIA';
    throw error;
  }
  const arrayBuffer = await response.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType,
  };
}

async function resolveGooglePlaceForCatalogItem(database, key, place) {
  if (!key || !place?.name) return { matched: false, calls: 0 };
  if (place.slug && isSearchMiss(place.slug)) return { matched: false, cachedMiss: true, calls: 0 };
  const quota = await checkAndConsumeQuota(database, 1);
  if (!quota.allowed) return { matched: false, quotaExceeded: true, calls: 0 };

  const categoryHint = {
    nature: 'parque natural',
    culture: 'museo cultura',
    restaurant: 'restaurante',
    lodging: 'hospedaje',
  }[place.category] || '';
  const textQuery = [place.name, place.canton, place.province, 'Costa Rica', categoryHint].filter(Boolean).join(' ');
  const body = {
    textQuery,
    languageCode: 'es',
    regionCode: 'CR',
    pageSize: 5,
    ...(place.latitude != null && place.longitude != null && {
      locationBias: {
        circle: {
          center: { latitude: Number(place.latitude), longitude: Number(place.longitude) },
          radius: 300.0,
        },
      },
    }),
  };

  const payload = await callPlacesApi(key, 'places:searchText', {
    fields: SEARCH_TEXT_FIELDS,
    body,
    database,
  });

  const best = pickBestGoogleCandidate(place, payload.places ?? []);
  if (!best) {
    if (place.slug) searchMisses.set(place.slug, Date.now() + SEARCH_MISS_TTL_MS);
    return { matched: false, calls: 1, candidates: (payload.places ?? []).length, textQuery };
  }

  const googlePlaceId = best.candidate.id;

  // Avoid duplicate google_place_id across different places: keep best match
  if (database?.query && place.slug) {
    const { rows: existing } = await database.query(
      'select slug, name, category, latitude, longitude from rutea.places where google_place_id = $1 and slug <> $2',
      [googlePlaceId, place.slug],
    ).catch(() => ({ rows: [] }));

    if (existing.length > 0) {
      const other = existing[0];
      const otherScore = scoreGoogleCandidate(other, best.candidate)?.totalScore ?? 0;
      if (otherScore >= best.totalScore) {
        return { matched: false, duplicateRejected: true, calls: 1 };
      }
      await database.query(
        'update rutea.places set google_place_id = null, photo_verified = false, photo_source = null where slug = $1',
        [other.slug],
      ).catch(() => {});
    }

    await database.query(
      `update rutea.places
       set google_place_id = $1, photo_verified = true, photo_source = 'google_places', photo_credit = 'Google'
       where slug = $2`,
      [googlePlaceId, place.slug],
    ).catch(() => {});
  }

  return {
    matched: true,
    googlePlaceId,
    score: best.totalScore,
    photos: best.candidate.photos ?? [],
    calls: 1,
  };
}

/**
 * Lista de fotos de un Place ID de Google. Se cachea por place_id: una consulta de detalles
 * cuesta cuota diaria, así que recargar la ficha no debe volver a gastarla.
 * Los errores (403, 429, cuota local agotada) se lanzan para que el llamador los registre;
 * no se convierten en "sin fotos".
 */
async function fetchFreshGooglePhotoList(database, key, googlePlaceId) {
  if (!key || !googlePlaceId) return [];
  const cached = await cachedExternal(database, `google-photos:${googlePlaceId}`, 'Google Places', PHOTO_LIST_TTL_MS, async () => {
    const quota = await checkAndConsumeQuota(database, 1);
    if (!quota.allowed) {
      throw Object.assign(new Error('Cuota diaria local de fotos agotada (GOOGLE_PHOTOS_DAILY_LIMIT).'), {
        upstreamStatus: 429,
        googleStatus: 'QUOTA_EXCEEDED_LOCAL',
      });
    }
    const details = await callPlacesApi(key, `places/${googlePlaceId}`, { fields: DETAIL_PHOTO_FIELDS, database });
    return (details.photos ?? []).filter((p) => typeof p?.name === 'string').slice(0, 6).map((p) => ({
      name: p.name,
      authorAttributions: p.authorAttributions ?? [],
    }));
  }, { ttlForData: (data) => (Array.isArray(data) && data.length ? PHOTO_LIST_TTL_MS : PHOTO_LIST_EMPTY_TTL_MS) });
  return Array.isArray(cached.data) ? cached.data : [];
}

async function resolveGooglePhotoMediaUrl(database, key, photoName, maxWidthPx = 800, allowRefresh = true, maxHeightPx = 500) {
  if (!key || !photoName) return null;
  const quota = await checkAndConsumeQuota(database, 1);
  if (!quota.allowed) return { quotaExceeded: true };

  try {
    const media = await callPlacesApi(
      key,
      `${photoName}/media?maxWidthPx=${maxWidthPx}&maxHeightPx=${maxHeightPx}&skipHttpRedirect=true`,
      { database },
    );
    return { photoUri: media.photoUri };
  } catch (error) {
    if (!allowRefresh || ![400, 404].includes(error.upstreamStatus)) throw error;
    const placeId = String(photoName).split('/')[1];
    const freshList = await fetchFreshGooglePhotoList(database, key, placeId);
    const freshName = freshList[0]?.name;
    if (!freshName) return null;
    const retried = await callPlacesApi(
      key,
      `${freshName}/media?maxWidthPx=${maxWidthPx}&maxHeightPx=${maxHeightPx}&skipHttpRedirect=true`,
      { database },
    );
    return { photoUri: retried.photoUri, refreshedName: freshName, authorAttributions: freshList[0].authorAttributions };
  }
}

module.exports = {
  normalizePlaceName,
  nameSimilarity,
  haversineMeters,
  isTypeCompatible,
  scoreGoogleCandidate,
  pickBestGoogleCandidate,
  checkAndConsumeQuota,
  getGoogleStatusSummary,
  buildGooglePhotoUrl,
  fetchGooglePhotoBinary,
  resolveGooglePlaceForCatalogItem,
  fetchFreshGooglePhotoList,
  resolveGooglePhotoMediaUrl,
};
