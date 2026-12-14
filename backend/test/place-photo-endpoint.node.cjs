const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { createPublicPlacePhotoRouter } = require('../src/routes/place-photos.routes');
const { buildGooglePhotoUrl } = require('../src/services/googlePhotoResolver');
const { createGeoExploreService } = require('../src/services/geoExploreService');

const FAKE_KEY = 'AIzaSyTestSecretKeyNeverExpose123456789';
const FAKE_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

function startTestServer(router) {
  const app = express();
  app.use('/api/places', router);
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('buildGooglePhotoUrl construye URL correcta para Places API (New) y API antigua', () => {
  const newUrl = buildGooglePhotoUrl({
    photoName: 'places/ChIJ123/photos/ABC_photo_1',
    maxWidthPx: 800,
    maxHeightPx: 500,
    key: FAKE_KEY,
  });
  assert.equal(
    newUrl,
    `https://places.googleapis.com/v1/places/ChIJ123/photos/ABC_photo_1/media?maxWidthPx=800&maxHeightPx=500&key=${FAKE_KEY}`,
  );

  const legacyUrl = buildGooglePhotoUrl({
    photoReference: 'Aap_uEA7vb0DDWVJ_1234567890_legacy_ref',
    maxWidthPx: 800,
    key: FAKE_KEY,
  });
  assert.equal(
    legacyUrl,
    `https://maps.googleapis.com/maps/api/place/photo?maxwidth=800&photoreference=Aap_uEA7vb0DDWVJ_1234567890_legacy_ref&key=${FAKE_KEY}`,
  );
});

test('GET /api/places/:id/photo maneja con fotos, sin fotos, ID inválido, 403/REQUEST_DENIED y ZERO_RESULTS', async () => {
  const originalFetch = global.fetch;
  const mockDb = {
    async query(_sql, params) {
      const id = params?.[0];
      if (id === 'volcan-arenal' || id === 'ChIJ_WITH_PHOTOS') {
        return { rows: [{ slug: 'volcan-arenal', name: 'Volcán Arenal', google_place_id: 'ChIJ_WITH_PHOTOS' }] };
      }
      if (id === 'lugar-sin-fotos' || id === 'ChIJ_ZERO_RESULTS') {
        return { rows: [{ slug: 'lugar-sin-fotos', name: 'Lugar Sin Fotos', google_place_id: 'ChIJ_ZERO_RESULTS' }] };
      }
      if (id === 'lugar-403' || id === 'ChIJ_FORBIDDEN_403') {
        return { rows: [{ slug: 'lugar-403', name: 'Lugar 403', google_place_id: 'ChIJ_FORBIDDEN_403' }] };
      }
      return { rows: [] };
    },
  };

  global.fetch = async (url) => {
    const str = String(url);
    // 1. Place details WITH photos
    if (str.includes('/v1/places/ChIJ_WITH_PHOTOS') && !str.includes('/media')) {
      return new Response(JSON.stringify({
        photos: [{ name: 'places/ChIJ_WITH_PHOTOS/photos/PHOTO_001', authorAttributions: [{ displayName: 'Explorador CR' }] }],
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    // 2. Binary media (New API or Legacy API)
    if (str.includes('/photos/PHOTO_001/media') || str.includes('photoreference=LegacyPhotoRef123456789012345')) {
      return new Response(FAKE_JPEG, { status: 200, headers: { 'content-type': 'image/jpeg' } });
    }
    // 3. Place details with ZERO_RESULTS (empty photos)
    if (str.includes('/v1/places/ChIJ_ZERO_RESULTS')) {
      return new Response(JSON.stringify({ photos: [] }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    // 4. Error 403 / REQUEST_DENIED
    if (str.includes('/v1/places/ChIJ_FORBIDDEN_403')) {
      return new Response(JSON.stringify({
        error: { code: 403, status: 'REQUEST_DENIED', message: 'The caller does not have permission' },
      }), { status: 403, headers: { 'content-type': 'application/json' } });
    }
    return new Response(JSON.stringify({ error: { message: 'Not found' } }), { status: 404 });
  };

  const { server, baseUrl } = await startTestServer(createPublicPlacePhotoRouter(FAKE_KEY, mockDb));

  try {
    // Caso 1: Con fotos (stream binario New API)
    const resImg = await originalFetch(`${baseUrl}/api/places/volcan-arenal/photo`);
    assert.equal(resImg.status, 200);
    assert.equal(resImg.headers.get('content-type'), 'image/jpeg');
    const buf = Buffer.from(await resImg.arrayBuffer());
    assert.deepEqual(buf, FAKE_JPEG);

    // Caso 2: Con fotos en formato JSON (sin exponer API key)
    const resJson = await originalFetch(`${baseUrl}/api/places/volcan-arenal/photo?format=json`);
    assert.equal(resJson.status, 200);
    const jsonBody = await resJson.json();
    assert.equal(jsonBody.status, 'OK');
    assert.ok(jsonBody.url.startsWith('/api/places/'));
    assert.ok(!JSON.stringify(jsonBody).includes(FAKE_KEY));

    // Caso 3: Legacy photoreference
    const resLegacy = await originalFetch(`${baseUrl}/api/places/volcan-arenal/photo?photoreference=LegacyPhotoRef123456789012345`);
    assert.equal(resLegacy.status, 200);
    assert.equal(resLegacy.headers.get('content-type'), 'image/jpeg');

    // Caso 4: Sin fotos (ZERO_RESULTS)
    const resZero = await originalFetch(`${baseUrl}/api/places/lugar-sin-fotos/photo`);
    assert.equal(resZero.status, 404);
    const zeroBody = await resZero.json();
    assert.equal(zeroBody.code, 'ZERO_RESULTS');
    assert.equal(zeroBody.fallbackUrl, '/images/rutea-placeholder.jpg');

    // Caso 5: ID inválido
    const resInvalid = await originalFetch(`${baseUrl}/api/places/$$$invalido$$$/photo`);
    assert.equal(resInvalid.status, 400);
    const invalidBody = await resInvalid.json();
    assert.equal(invalidBody.code, 'INVALID_ID');

    // Caso 6: Error 403 / REQUEST_DENIED (sin exponer API key)
    const res403 = await originalFetch(`${baseUrl}/api/places/lugar-403/photo`);
    assert.equal(res403.status, 403);
    const body403 = await res403.json();
    assert.equal(body403.code, 'REQUEST_DENIED');
    assert.equal(body403.fallbackUrl, '/images/rutea-placeholder.jpg');
    assert.ok(!JSON.stringify(body403).includes(FAKE_KEY));
  } finally {
    global.fetch = originalFetch;
    server.close();
  }
});

test('resolvePlacePhoto devuelve URL única por lugar y bloquea imágenes genéricas repetidas de Wikipedia', async () => {
  const originalFetch = global.fetch;
  const originalGoogleKey = process.env.GOOGLE_PLACES_API_KEY;
  process.env.GOOGLE_PLACES_API_KEY = '';

  const wikiPages = {
    'Volcán Arenal': {
      title: 'Volcán Arenal',
      description: 'Volcán de Costa Rica en Alajuela',
      extract: 'El volcán Arenal está situado en Costa Rica.',
      coordinates: { lat: 10.4633, lon: -84.7032 },
      thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/arenal-unique.jpg' },
    },
    'Parque Nacional Manuel Antonio': {
      title: 'Parque Nacional Manuel Antonio',
      description: 'Parque nacional en Puntarenas, Costa Rica',
      extract: 'Ubicado en Quepos, Costa Rica.',
      coordinates: { lat: 9.3892, lon: -84.1417 },
      thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/manuel-antonio-unique.jpg' },
    },
    'Museo del Jade': {
      title: 'Museo del Jade',
      description: 'Museo en San José, Costa Rica',
      extract: 'Colección precolombina de Costa Rica.',
      coordinates: { lat: 9.9331, lon: -84.0728 },
      thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/museo-jade-unique.jpg' },
    },
    'Catarata Río Celeste': {
      title: 'Río Celeste',
      description: 'Río volcánico en Alajuela, Costa Rica',
      extract: 'Famosa catarata turquesa en el Parque Nacional Volcán Tenorio, Costa Rica.',
      coordinates: { lat: 10.7064, lon: -84.9912 },
      thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/rio-celeste-unique.jpg' },
    },
    Biblioteca: {
      title: 'Biblioteca',
      description: 'Edificio con libros',
      extract: 'Una biblioteca es un lugar donde se conservan libros.',
      thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/generic-library.jpg' },
    },
  };

  global.fetch = async (url) => {
    const str = String(url);
    if (str.includes('es.wikipedia.org/api/rest_v1/page/summary/')) {
      const title = decodeURIComponent(str.split('/page/summary/')[1]);
      const entry = wikiPages[title];
      if (!entry) return new Response('{}', { status: 404 });
      return new Response(JSON.stringify(entry), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (str.includes('commons.wikimedia.org')) {
      return new Response(JSON.stringify({ query: { pages: {} } }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return new Response('{}', { status: 404 });
  };

  const geo = createGeoExploreService(null);
  const testPlaces = [
    { id: 'volcan-arenal', name: 'Volcán Arenal', province: 'Alajuela', category: 'nature', latitude: 10.4633, longitude: -84.7032 },
    { id: 'manuel-antonio', name: 'Parque Nacional Manuel Antonio', province: 'Puntarenas', category: 'nature', latitude: 9.3892, longitude: -84.1417 },
    { id: 'museo-jade', name: 'Museo del Jade', province: 'San José', category: 'culture', latitude: 9.9331, longitude: -84.0728 },
    { id: 'rio-celeste', name: 'Catarata Río Celeste', province: 'Alajuela', category: 'nature', latitude: 10.7064, longitude: -84.9912 },
    { id: 'biblioteca-san-jose', name: 'Biblioteca', province: 'San José', category: 'culture', latitude: 9.93, longitude: -84.08 },
    { id: 'biblioteca-alajuela', name: 'Biblioteca', province: 'Alajuela', category: 'culture', latitude: 10.01, longitude: -84.21 },
  ];

  try {
    const results = await Promise.all(testPlaces.map((p) => geo.resolvePlacePhoto(p)));
    const resolvedUrls = results.map((r) => r.photo?.url || null);

    // 4 distinct real URLs for the 4 Costa Rica landmarks
    const realUrls = resolvedUrls.slice(0, 4);
    assert.equal(realUrls.every(Boolean), true);
    assert.equal(new Set(realUrls).size, 4);

    // Generic "Biblioteca" places MUST NOT receive the generic repeated Wikipedia image
    assert.equal(resolvedUrls[4], null);
    assert.equal(resolvedUrls[5], null);
  } finally {
    global.fetch = originalFetch;
    process.env.GOOGLE_PLACES_API_KEY = originalGoogleKey;
  }
});
