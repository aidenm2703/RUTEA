const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { loadGeminiCredentials } = require('../services/geminiService');
const { placesWithinRadius } = require('../services/proximityService');

function createExploreRouter(database, services) {
  const router = Router();
  const { events, biodiversity, geoExplore, routing, recope, weather, exchange, earthquakes, snitLayers } = services;

  router.get('/status', async (_request, response) => {
    const geminiCreds = loadGeminiCredentials();
    const snitLayersConfigured = await snitLayers.list().then((layers) => layers.length > 0).catch(() => false);
    response.json({
      apis: {
        gemini: { configured: geminiCreds.length > 0, credentialsCount: geminiCreds.length },
        hacienda: { configured: true },
        openMeteo: { configured: true },
        openMeteoAirQuality: { configured: true },
        recope: { configured: true },
        mcj: { configured: true },
        bomberos: { configured: true },
        inaturalist: { configured: true },
        gbif: { configured: true },
        wikidata: { configured: true },
        overpass: { configured: true },
        ebird: { configured: Boolean(process.env.EBIRD_API_KEY?.trim()) },
        openRouteService: { configured: Boolean(process.env.OPENROUTESERVICE_API_KEY?.trim()) },
        openTripMap: { configured: Boolean(process.env.OPENTRIPMAP_API_KEY?.trim()) },
        mapTiler: { configured: Boolean(process.env.MAPTILER_API_KEY?.trim()) },
        googlePlaces: { configured: Boolean(process.env.GOOGLE_PLACES_API_KEY?.trim()) },
        googleRoutes: { configured: Boolean(process.env.GOOGLE_ROUTES_API_KEY?.trim()) },
        osrm: { configured: true },
        openElevation: { configured: true },
        usgs: { configured: true },
        snitGeoJsonLayers: { configured: snitLayersConfigured },
        ticketmaster: { configured: Boolean(process.env.TICKETMASTER_API_KEY?.trim()) },
        chepetownEvents: { configured: Boolean(process.env.CHEPETOWN_EVENTS_API?.trim()) },
        chepetownTribe: { configured: Boolean(process.env.CHEPETOWN_TRIBE_API?.trim()) },
        culturaCrEvents: { configured: Boolean(process.env.CULTURACR_EVENTS_API?.trim()) },
        flickr: { configured: Boolean(process.env.FLICKR_API_KEY?.trim()) },
        brevoSmtp: { configured: Boolean(process.env.BREVO_SMTP_KEY?.trim() && process.env.BREVO_SMTP_USER?.trim() && process.env.MAIL_FROM?.trim()) },
      },
    });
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
    const googlePlaceId = typeof request.query.googlePlaceId === 'string' ? request.query.googlePlaceId.trim().slice(0, 255) : '';
    if (!slug && !name) return response.status(400).json({ error: 'Indica un lugar para buscar fotografía.' });
    const data = await geoExplore.resolvePlacePhoto({ slug, name, province, googlePlaceId });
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
