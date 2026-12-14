const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizePlaceName,
  nameSimilarity,
  resolveGooglePlaceForCatalogItem,
  fetchFreshGooglePhotoList,
} = require('../src/services/googlePhotoResolver');

const FAKE_KEY = 'AIzaSyTestSecretKeyNeverExpose123456789';

function mockFetch(handler) {
  const original = global.fetch;
  const calls = [];
  global.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    return handler(String(url), init);
  };
  return { calls, restore: () => { global.fetch = original; } };
}

test('nombres formados solo por palabras genéricas conservan su forma normalizada', () => {
  assert.equal(normalizePlaceName('Museo Nacional de Costa Rica'), 'museo nacional de costa rica');
  assert.equal(nameSimilarity('Museo Nacional de Costa Rica', 'Museo Nacional de Costa Rica'), 1);
  // Los nombres con palabra distintiva siguen normalizándose sin genéricas
  assert.equal(normalizePlaceName('Parque Nacional Manuel Antonio'), 'manuel antonio');
});

test('Text Search pide places.location y places.photos en el FieldMask', async () => {
  const mock = mockFetch(() => new Response(JSON.stringify({ places: [] }), {
    status: 200, headers: { 'content-type': 'application/json' },
  }));
  try {
    await resolveGooglePlaceForCatalogItem(null, FAKE_KEY, {
      name: 'Volcán Arenal', canton: 'La Fortuna', province: 'Alajuela', category: 'nature',
      latitude: 10.4663, longitude: -84.7032,
    });
    const headers = mock.calls[0].init.headers;
    const fields = headers['x-goog-fieldmask'].split(',');
    for (const required of ['places.id', 'places.displayName', 'places.formattedAddress', 'places.location', 'places.photos']) {
      assert.ok(fields.includes(required), `Falta ${required} en el FieldMask`);
    }
    assert.equal(headers['x-goog-api-key'], FAKE_KEY);
  } finally {
    mock.restore();
  }
});

test('la lista de fotos de Details se cachea por place_id y no vuelve a consultar Google', async () => {
  const placeId = 'ChIJ_cache_test_unique_1';
  const mock = mockFetch(() => new Response(JSON.stringify({
    photos: [{ name: `places/${placeId}/photos/PHOTO_A`, authorAttributions: [{ displayName: 'Autor' }] }],
  }), { status: 200, headers: { 'content-type': 'application/json' } }));
  try {
    const first = await fetchFreshGooglePhotoList(null, FAKE_KEY, placeId);
    const second = await fetchFreshGooglePhotoList(null, FAKE_KEY, placeId);
    assert.equal(first.length, 1);
    assert.deepEqual(second, first);
    assert.equal(mock.calls.length, 1, 'la segunda lectura debe salir de caché');
  } finally {
    mock.restore();
  }
});

test('un error 403 de Details se propaga para que el llamador lo registre', async () => {
  const placeId = 'ChIJ_forbidden_test_unique_2';
  const mock = mockFetch(() => new Response(JSON.stringify({
    error: { code: 403, message: 'The caller does not have permission', status: 'PERMISSION_DENIED' },
  }), { status: 403, headers: { 'content-type': 'application/json' } }));
  try {
    await assert.rejects(
      () => fetchFreshGooglePhotoList(null, FAKE_KEY, placeId),
      (error) => error.upstreamStatus === 403 && error.googleStatus === 'PERMISSION_DENIED',
    );
  } finally {
    mock.restore();
  }
});
