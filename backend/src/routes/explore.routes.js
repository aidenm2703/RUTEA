const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { loadGeminiCredentials } = require('../services/geminiService');
const { placesWithinRadius } = require('../services/proximityService');
const { integrationStatus } = require('../config/integrationStatus');

function createExploreRouter(database, services) {
  const router = Router();
  const { events, biodiversity, geoExplore, routing, recope, weather, exchange, earthquakes, snitLayers, exploreData, push } = services;
  const integrationStatusFor = (name) => ({ ...integrationStatus(name), status: integrationStatus(name).configured ? 'configured' : 'not_configured' });

  router.get('/status', async (_request, response) => {
    const geminiCreds = loadGeminiCredentials();
    const snitLayersConfigured = await snitLayers.list().then((layers) => layers.length > 0).catch(() => false);
    response.json({
      apis: {
        gemini: { configured: geminiCreds.length > 0, credentialsCount: geminiCreds.length, missing: geminiCreds.length ? [] : ['GEMINI_API_KEY'] },
        hacienda: integrationStatus('hacienda'),
        openMeteo: integrationStatus('openMeteo'),
        openMeteoAirQuality: integrationStatus('openMeteoAirQuality'),
        recope: integrationStatus('recope'),
        mcj: integrationStatus('mcj'),
        bomberos: integrationStatus('bomberos'),
        inaturalist: integrationStatus('inaturalist'),
        gbif: integrationStatus('gbif'),
        wikidata: integrationStatus('wikidata'),
        overpass: integrationStatus('overpass'),
        ebird: integrationStatus('ebird'),
        openRouteService: integrationStatus('openRouteService'),
        openTripMap: integrationStatus('openTripMap'),
        mapTiler: integrationStatus('mapTiler'),
        googlePlaces: integrationStatus('googlePlaces'),
        googleRoutes: integrationStatus('googleRoutes'),
        osrm: { configured: true },
        openElevation: { configured: true },
        usgs: { configured: true },
        snitGeoJsonLayers: { configured: snitLayersConfigured },
        ticketmaster: integrationStatus('ticketmaster'),
        chepetownEvents: integrationStatus('chepetownEvents'),
        chepetownTribe: integrationStatus('chepetownTribe'),
        culturaCrEvents: integrationStatus('culturaCrEvents'),
        flickr: integrationStatus('flickr'),
        brevoSmtp: integrationStatus('brevoSmtp'),
        nagerDate: integrationStatusFor('nagerDate'), nasaEonet: integrationStatusFor('nasaEonet'),
        wikimedia: integrationStatusFor('wikimedia'), iucn: integrationStatusFor('iucn'),
        protectedPlanet: integrationStatusFor('protectedPlanet'), xenoCanto: integrationStatusFor('xenoCanto'),
        unsplash: integrationStatusFor('unsplash'), pexels: integrationStatusFor('pexels'),
        googleOAuth: { ...integrationStatusFor('googleOAuth'), active: false },
        webPush: { ...integrationStatusFor('webPush'), active: Boolean(push?.configured), remindersActive: false },
      },
    });
  });

  const { createExploreDataController } = require('../controllers/exploreData.controller');
  const dataController = createExploreDataController(exploreData);
  router.get('/holidays', rateLimit({ windowMs: 60000, limit: 30 }), async (req, res) => {
    const year = Number(req.query.year || new Date().getFullYear());
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (!Number.isInteger(year) || year < 2000 || year > 2100 || (req.query.from && !datePattern.test(String(req.query.from))) || (req.query.to && !datePattern.test(String(req.query.to))) || (req.query.from && req.query.to && req.query.from > req.query.to)) return res.status(400).json({ status: 'error', error: 'Año o rango inválido.' });
    return dataController.holidays(req, res);
  });
  router.get('/natural-events', rateLimit({ windowMs: 60000, limit: 30 }), async (req, res) => {
    if (req.query.status && req.query.status !== 'open') return res.status(400).json({ status: 'error', error: 'Solo se admite status=open.' });
    if (req.query.days && (!/^\d{1,3}$/.test(String(req.query.days)) || Number(req.query.days) < 1 || Number(req.query.days) > 365)) return res.status(400).json({ status: 'error', error: 'days debe estar entre 1 y 365.' });
    return dataController.naturalEvents(req, res);
  });
  router.get('/destination-guide', rateLimit({ windowMs: 60000, limit: 20 }), async (req, res) => {
    if (typeof req.query.q !== 'string' || req.query.q.trim().length < 2 || req.query.q.length > 120) return res.status(400).json({ status: 'error', error: 'q debe tener entre 2 y 120 caracteres.' });
    return dataController.destinationGuide(req, res);
  });
  router.get('/nearby-services', rateLimit({ windowMs: 60000, limit: 20 }), async (req, res) => {
    const lat = Number(req.query.lat); const lng = Number(req.query.lng); const radius = Number(req.query.radius || 1000);
    const types = String(req.query.types || '').split(',');
    const allowed = new Set(['fuel','pharmacy','hospital','clinic','atm','bank','bus_stop','drinking_water','toilets','supermarket','police']);
    if (!Number.isFinite(lat) || lat < 7 || lat > 12 || !Number.isFinite(lng) || lng < -87 || lng > -82 || !Number.isFinite(radius) || radius < 100 || radius > 5000 || types.some((t) => t && !allowed.has(t))) return res.status(400).json({ status: 'error', error: 'Coordenadas, radio o tipos inválidos.' });
    const mapped = types.map((t) => ({ clinic: 'hospital', bank: 'atm' })[t] || t);
    req.query.types = mapped.join(',');
    return dataController.nearbyServices(req, res);
  });
  router.get('/sun', rateLimit({ windowMs: 60000, limit: 30 }), async (req, res) => {
    const lat = Number(req.query.lat); const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || lat < 7 || lat > 12 || !Number.isFinite(lng) || lng < -87 || lng > -82 || !/^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date || ''))) return res.status(400).json({ status: 'error', error: 'Coordenadas o fecha inválidas.' });
    return dataController.sun(req, res);
  });
  router.get('/conservation-status', rateLimit({ windowMs: 60000, limit: 10 }), async (req, res) => {
    if (typeof req.query.taxon !== 'string' || req.query.taxon.trim().length < 3 || req.query.taxon.length > 120) return res.status(400).json({ status: 'error', error: 'taxon inválido.' });
    return dataController.conservationStatus(req, res);
  });
  router.get('/protected-areas', rateLimit({ windowMs: 60000, limit: 10 }), async (req, res) => {
    const q = String(req.query.q || '');
    if (q.length > 120) return res.status(400).json({ status: 'error', error: 'q demasiado largo.' });
    if ((req.query.lat || req.query.lng) && (!Number.isFinite(Number(req.query.lat)) || !Number.isFinite(Number(req.query.lng)))) return res.status(400).json({ status: 'error', error: 'Coordenadas inválidas.' });
    return dataController.protectedAreas(req, res);
  });
  router.get('/bird-sounds', rateLimit({ windowMs: 60000, limit: 10 }), async (req, res) => {
    if (typeof req.query.species !== 'string' || req.query.species.trim().length < 2 || req.query.species.length > 100) return res.status(400).json({ status: 'error', error: 'species inválida.' });
    return dataController.birdSounds(req, res);
  });

  router.get('/events', async (request, response) => {
    const { province, canton, category, freeOnly, familyOnly, search, fromDate, toDate } = request.query;
    if (province && !/^[a-z-]{1,30}$/.test(String(province))) return response.status(400).json({ error: 'Provincia inválida' });
    if (canton && !/^\d{3}$/.test(String(canton))) return response.status(400).json({ error: 'Cantón inválido' });
    const data = await events.listEvents({
      province: province ? String(province) : undefined,
      canton: canton ? Number(canton) : undefined,
      category: category ? String(category) : undefined,
      freeOnly: freeOnly === 'true',
      familyOnly: familyOnly === 'true',
      search: typeof search === 'string' ? search.slice(0, 120) : undefined,
      fromDate: /^\d{4}-\d{2}-\d{2}$/.test(String(fromDate)) ? String(fromDate) : undefined,
      toDate: /^\d{4}-\d{2}-\d{2}$/.test(String(toDate)) ? String(toDate) : undefined,
    });
    return response.json(data);
  });

  router.get('/biodiversity', rateLimit({ windowMs: 60000, limit: 20 }), async (request, response) => {
    const { lat, lon, taxon, q } = request.query;
    const parsedLat = lat != null && lat !== '' ? Number(lat) : null;
    const parsedLon = lon != null && lon !== '' ? Number(lon) : null;
    if ((parsedLat != null && (!Number.isFinite(parsedLat) || parsedLat < 7 || parsedLat > 12))
      || (parsedLon != null && (!Number.isFinite(parsedLon) || parsedLon < -87 || parsedLon > -82))) {
      return response.status(400).json({ error: 'Coordenadas fuera de rango para Costa Rica.' });
    }
    const allowedTaxa = new Set(['Aves', 'Plantae', 'Mammalia', 'Reptilia', 'Amphibia', 'Insecta', 'Fungi']);
    const iconicTaxon = typeof taxon === 'string' && allowedTaxa.has(taxon) ? taxon : '';
    const data = await biodiversity.explore({
      lat: parsedLat,
      lon: parsedLon,
      iconicTaxon,
      query: typeof q === 'string' ? q.trim().slice(0, 80) : '',
    });
    return response.json(data);
  });

  router.get('/nearby', rateLimit({ windowMs: 60000, limit: 20 }), async (request, response) => {
    const lat = Number(request.query.lat ?? 9.9333);
    const lon = Number(request.query.lon ?? -84.0833);
    if (!Number.isFinite(lat) || lat < 7 || lat > 12 || !Number.isFinite(lon) || lon < -87 || lon > -82) {
      return response.status(400).json({ error: 'Coordenadas inválidas para Costa Rica.' });
    }
    const q = typeof request.query.q === 'string' ? request.query.q.trim().slice(0, 80) : '';
    return response.json(await geoExplore.discoverNearby({ lat, lon, query: q }));
  });

  router.get('/proximity', rateLimit({ windowMs: 60000, limit: 30 }), async (request, response) => {
    const lat = Number(request.query.lat);
    const lon = Number(request.query.lon);
    const radiusKm = Number(request.query.radiusKm ?? 25);
    if (!Number.isFinite(lat) || lat < 7 || lat > 12 || !Number.isFinite(lon) || lon < -87 || lon > -82
      || !Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 500) {
      return response.status(400).json({ error: 'Indica coordenadas válidas de Costa Rica y un radio entre 0 y 500 km.' });
    }
    const { rows } = await database.query(`
      select slug, name, province_slug, canton_code, category, latitude::float8, longitude::float8
      from rutea.places where latitude is not null and longitude is not null
    `);
    return response.json({ places: placesWithinRadius({ lat, lon }, rows, radiusKm), radiusKm });
  });

  router.get('/geocode', rateLimit({ windowMs: 60000, limit: 20 }), async (request, response) => {
    const q = typeof request.query.q === 'string' ? request.query.q.trim() : '';
    if (q.length < 2 || q.length > 100) return response.status(400).json({ error: 'Indica de 2 a 100 caracteres para geocodificar.' });
    const res = await geoExplore.geocode(q);
    return response.json(res.data ?? { configured: false, features: [] });
  });

  router.get('/place-photo', rateLimit({ windowMs: 60000, limit: 120 }), async (request, response) => {
    const slug = typeof request.query.slug === 'string' ? request.query.slug.trim().slice(0, 120) : '';
    const name = typeof request.query.name === 'string' ? request.query.name.trim().slice(0, 120) : '';
    const province = typeof request.query.province === 'string' ? request.query.province.trim().slice(0, 60) : '';
    if (!slug && !name) return response.status(400).json({ error: 'Indica un lugar para buscar fotografía.' });
    let place = { slug, name, province };
    if (slug) {
      const { rows: [record] } = await database.query(`
        select p.slug, p.name, v.name as province, p.google_place_id, p.latitude::float8 as latitude, p.longitude::float8 as longitude
        from rutea.places p join rutea.provinces v on v.slug = p.province_slug where p.slug = $1
      `, [slug]);
      if (!record) return response.json({ photo: null, photos: [], status: 'not_found' });
      place = record;
    }
    const data = await geoExplore.resolvePlacePhoto(place);
    response.set('Cache-Control', 'no-store');
    return response.json(data);
  });

  // Server-side raster map tile proxy so MAPTILER_API_KEY stays strictly on backend.
  router.get('/tiles/:z/:x/:y', async (request, response) => {
    const z = Number(request.params.z);
    const x = Number(request.params.x);
    const y = Number(request.params.y);
    if (![z, x, y].every((n) => Number.isInteger(n) && n >= 0) || z > 18) {
      return response.status(400).end();
    }
    const key = process.env.MAPTILER_API_KEY?.trim();
    const base = process.env.MAPTILER_API_URL || 'https://api.maptiler.com';
    const tileUrl = key
      ? `${base}/maps/streets-v2/256/${z}/${x}/${y}.png?key=${encodeURIComponent(key)}`
      : `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
    try {
      const upstream = await fetch(tileUrl, {
        signal: AbortSignal.timeout(6000),
        headers: { 'User-Agent': 'RUTEA-CostaRica/1.0' },
      });
      if (!upstream.ok) return response.status(upstream.status).end();
      const buf = Buffer.from(await upstream.arrayBuffer());
      response.set('Content-Type', upstream.headers.get('content-type') || 'image/png');
      response.set('Cache-Control', 'public, max-age=86400');
      return response.send(buf);
    } catch {
      return response.status(502).end();
    }
  });

  router.get('/safety', async (_request, response) => {
    return response.json(await routing.getSafetyInfo());
  });

  router.get('/earthquakes', async (_request, response) => response.json(await earthquakes.recent()));
  router.get('/snit-layers', async (_request, response) => response.json({ layers: await snitLayers.list() }));
  router.get('/snit-layers/:id', async (request, response) => {
    const layer = await snitLayers.get(request.params.id);
    if (!layer) return response.status(404).json({ error: 'Capa SNIT no configurada.' });
    return response.json(layer);
  });

  router.get('/weather-destinations', async (_request, response) => {
    const spots = [
      { canton: 101, label: 'San José (Valle Central)' },
      { canton: 305, label: 'Turrialba (Cartago)' },
      { canton: 501, label: 'Liberia (Guanacaste)' },
      { canton: 606, label: 'Quepos / Manuel Antonio' },
      { canton: 704, label: 'Talamanca / Cahuita' },
    ];
    const results = await Promise.all(spots.map(async (s) => {
      const forecast = await weather.forCanton(s.canton, 2).catch(() => null);
      const today = forecast?.days?.[0];
      const recommended = today ? (today.rainProbability ?? 100) < 50 : null;
      return {
        ...s,
        forecast: today ?? null,
        suggestion: today == null ? 'Pronóstico desconocido'
          : recommended ? 'Buen clima para actividades al aire libre'
          : 'Alta probabilidad de lluvia: prioriza museos, cafés o centros culturales',
      };
    }));
    const rate = await exchange.get().catch(() => null);
    const fuel = recope ? await recope.getFuelPrices().catch(() => null) : null;
    return response.json({ destinations: results, rate, fuel });
  });

  return router;
}

module.exports = { createExploreRouter };
