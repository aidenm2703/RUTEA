const http = require('node:http');
const express = require('express');
const {
  pickBestGoogleCandidate,
  resolveGooglePlaceForCatalogItem,
  resolveGooglePhotoMediaUrl,
} = require('../src/services/googlePhotoResolver');
const { createExploreRouter } = require('../src/routes/explore.routes');

function createMockPhotoDb({ dailyLimit = 500, initialUsed = 0, existingOwner = null } = {}) {
  const places = new Map();
  let usedToday = initialUsed;
  const logs = [];
  if (existingOwner) places.set(existingOwner.slug, existingOwner);

  return {
    places,
    logs,
    getUsed: () => usedToday,
    async query(sql, params = []) {
      const s = sql.toLowerCase();
      if (s.includes('from rutea.google_photo_quota')) {
        return { rows: [{ calls_count: usedToday }] };
      }
      if (s.includes('insert into rutea.google_photo_quota')) {
        usedToday += Number(params[1] || 1);
        return { rows: [] };
      }
      if (s.includes('from rutea.places where google_place_id = $1 and slug <> $2')) {
        const match = [...places.values()].find((p) => p.google_place_id === params[0] && p.slug !== params[1]);
        return { rows: match ? [match] : [] };
      }
      if (s.includes('update rutea.places set google_place_id = null')) {
        const p = places.get(params[0]);
        if (p) {
          p.google_place_id = null;
          p.photo_verified = false;
          p.photo_source = null;
        }
        return { rows: [] };
      }
      if (s.includes('update rutea.places') && s.includes('photo_verified = true')) {
        const existing = places.get(params[1]) || { slug: params[1] };
        existing.google_place_id = params[0];
        existing.photo_verified = true;
        existing.photo_source = 'google_places';
        places.set(params[1], existing);
        return { rows: [] };
      }
      if (s.includes('from rutea.places p') && s.includes('where p.slug = $1')) {
        const p = places.get(params[0]);
        return { rows: p ? [p] : [] };
      }
      if (s.includes('from rutea.community_photos')) {
        return { rows: [] };
      }
      if (s.includes('insert into rutea.integration_logs')) {
        logs.push({ api: params[0], endpoint: params[1], status: params[2] });
        return { rows: [] };
      }
      return { rows: [] };
    },
    dailyLimit,
  };
}

describe('Bloque 2: Fotos reales desde Google Places', () => {
  let originalFetch;
  let originalLimit;
  let originalKey;

  beforeEach(() => {
    originalFetch = global.fetch;
    originalLimit = process.env.GOOGLE_PHOTOS_DAILY_LIMIT;
    originalKey = process.env.GOOGLE_PLACES_API_KEY;
    process.env.GOOGLE_PHOTOS_DAILY_LIMIT = '500';
    process.env.GOOGLE_PLACES_API_KEY = 'fake-google-key';
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env.GOOGLE_PHOTOS_DAILY_LIMIT = originalLimit;
    process.env.GOOGLE_PLACES_API_KEY = originalKey;
  });

  test('1. Coincidencia por nombre normalizado y distancia < 500 m', () => {
    const place = { name: 'Hotel Cabañas Monteverde', category: 'lodging', latitude: 10.3009, longitude: -84.8255 };
    const candidates = [
      {
        id: 'ChIJ_monteverde_1',
        displayName: { text: 'Cabinas Monteverde Lodge' },
        location: { latitude: 10.3015, longitude: -84.8258 },
        types: ['lodging'],
      },
    ];
    const best = pickBestGoogleCandidate(place, candidates);
    expect(best).not.toBeNull();
    expect(best.candidate.id).toBe('ChIJ_monteverde_1');
  });

  test('2. Coincidencia solo por distancia < 150 m y tipo compatible', () => {
    const place = { name: 'Soda El Mirador', category: 'restaurant', latitude: 9.9333, longitude: -84.0833 };
    const candidates = [
      {
        id: 'ChIJ_rest_near',
        displayName: { text: 'Cocina Tica La Esquina' },
        location: { latitude: 9.9337, longitude: -84.0835 },
        types: ['restaurant'],
      },
    ];
    const best = pickBestGoogleCandidate(place, candidates);
    expect(best).not.toBeNull();
    expect(best.candidate.id).toBe('ChIJ_rest_near');
  });

  test('3. Candidato rechazado cuando está lejos (> 500 m) o es incompatible', () => {
    const place = { name: 'Museo del Oro', category: 'culture', latitude: 9.9333, longitude: -84.0833 };
    const candidates = [
      {
        id: 'ChIJ_far',
        displayName: { text: 'Museo del Oro' },
        location: { latitude: 10.05, longitude: -84.20 },
        types: ['museum'],
      },
      {
        id: 'ChIJ_wrong_type',
        displayName: { text: 'Taller Mecánico' },
        location: { latitude: 9.9334, longitude: -84.0833 },
        types: ['car_repair'],
      },
    ];
    expect(pickBestGoogleCandidate(place, candidates)).toBeNull();
  });

  test('4. Evita google_place_id duplicado entre dos lugares conservando la mejor coincidencia', async () => {
    const db = createMockPhotoDb({
      existingOwner: {
        slug: 'otro-lugar',
        name: 'Otro Lugar',
        category: 'restaurant',
        latitude: 9.9333,
        longitude: -84.0833,
        google_place_id: 'ChIJ_SHARED',
      },
    });
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        places: [{
          id: 'ChIJ_SHARED',
          displayName: { text: 'Restaurante La Casona' },
          location: { latitude: 9.9333, longitude: -84.0833 },
          types: ['restaurant'],
          photos: [{ name: 'places/ChIJ_SHARED/photos/p1' }],
        }],
      }),
    }));

    const res = await resolveGooglePlaceForCatalogItem(db, 'fake-google-key', {
      slug: 'la-casona',
      name: 'Restaurante La Casona',
      category: 'restaurant',
      latitude: 9.9333,
      longitude: -84.0833,
    });

    expect(res.matched).toBe(true);
    expect(db.places.get('la-casona').google_place_id).toBe('ChIJ_SHARED');
    expect(db.places.get('otro-lugar').google_place_id).toBeNull();
  });

  test('5. Referencia de foto caducada (404) se regenera automáticamente una vez', async () => {
    const db = createMockPhotoDb();
    let mediaCalls = 0;
    global.fetch = jest.fn(async (url) => {
      const u = String(url);
      if (u.includes('/media') && mediaCalls === 0) {
        mediaCalls += 1;
        return { ok: false, status: 404, json: async () => ({}) };
      }
      if (u.includes('places/ChIJ_X') && !u.includes('/media')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ photos: [{ name: 'places/ChIJ_X/photos/fresh_ref', authorAttributions: [{ displayName: 'Ana' }] }] }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ photoUri: 'https://lh3.googleusercontent.com/fresh-image' }),
      };
    });

    const media = await resolveGooglePhotoMediaUrl(db, 'fake-google-key', 'places/ChIJ_X/photos/expired_ref', 640, true);
    expect(media.photoUri).toBe('https://lh3.googleusercontent.com/fresh-image');
    expect(media.refreshedName).toBe('places/ChIJ_X/photos/fresh_ref');
  });

  test('6. Límite diario GOOGLE_PHOTOS_DAILY_LIMIT alcanzado detiene llamadas a Google', async () => {
    process.env.GOOGLE_PHOTOS_DAILY_LIMIT = '2';
    const db = createMockPhotoDb({ initialUsed: 2 });
    global.fetch = jest.fn();

    const res = await resolveGooglePlaceForCatalogItem(db, 'fake-google-key', {
      slug: 'arenal',
      name: 'Volcán Arenal',
      category: 'nature',
    });

    expect(res.matched).toBe(false);
    expect(res.quotaExceeded).toBe(true);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('7. Fallback a marcador de categoría cuando no hay foto disponible', async () => {
    const db = createMockPhotoDb({ initialUsed: 500 });
    const app = express();
    const geoExplore = { resolvePlacePhoto: async () => ({ photos: [] }) };
    app.use('/api/explore', createExploreRouter(db, {
      events: {}, biodiversity: {}, geoExplore, routing: {}, exchange: {}, weather: {}, earthquakes: {}, snitLayers: { list: async () => [] },
    }));

    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const { port } = server.address();
      const res = await originalFetch(`http://127.0.0.1:${port}/api/explore/place-photo?slug=sitio-sin-foto&name=Sitio%20Desconocido`);
      const body = await res.json();
      expect(res.status).toBe(200);
      expect(body.photo).toBeNull();
      expect(body.fallback).toBe('marker');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
