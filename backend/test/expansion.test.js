const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const { routeIntent, agents } = require('../src/services/agents');
const { pickModelsForComplexity, loadGeminiCredentials, selectCredential } = require('../src/services/geminiService');
const { parseMcjHtml } = require('../src/services/eventsService');
const { resolveOrsBase } = require('../src/services/routingService');
const { getAirQuality } = require('../src/services/weatherService');
const { clearMemoryCache } = require('../src/services/externalCache');
const { distanceKm, placesWithinRadius, optimizeNearestNeighbor } = require('../src/services/proximityService');
const { createTripReminderScheduler } = require('../src/services/tripReminderScheduler');

jest.setTimeout(30000);

describe('Gemini numbered key pairs', () => {
  const names = ['GEMINI_API_KEY_PAIR_1', 'GEMINI_API_KEY_PAIR_2', 'GEMINI_API_KEY_PAIR_3', 'GEMINI_API_KEY_PAIR_4'];
  const original = Object.fromEntries([...names, 'GEMINI_API_KEY', 'GEMINI_API_KEY_EXPLORER', 'GEMINI_API_KEY_EVENTS', 'GEMINI_API_KEY_PLANNER'].map((name) => [name, process.env[name]]));

  afterEach(() => {
    for (const [name, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  test('loads four pair variables and assigns specialist agents', () => {
    for (const name of [...names, 'GEMINI_API_KEY', 'GEMINI_API_KEY_EXPLORER', 'GEMINI_API_KEY_EVENTS', 'GEMINI_API_KEY_PLANNER']) delete process.env[name];
    names.forEach((name, index) => { process.env[name] = `test-key-${index + 1}`; });

    const credentials = loadGeminiCredentials();
    expect(credentials).toHaveLength(4);
    expect(selectCredential(credentials, 'explorador').key).toBe('test-key-2');
    expect(selectCredential(credentials, 'eventos').key).toBe('test-key-3');
    expect(selectCredential(credentials, 'planificador').key).toBe('test-key-4');
  });
});

const sqlDir = resolve(__dirname, '../../database');
const secret = 'local-test-secret-only-for-validation';
const realFetch = global.fetch;

let db;
let server;
let origin;
let travelerToken;
let businessToken;
let moderatorToken;
let auditorToken;

async function call(path, method = 'GET', body, token = travelerToken) {
  const response = await realFetch(`${origin}/api/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, data: await response.json().catch(() => null) };
}

beforeAll(async () => {
  db = new PGlite();
  const files = [
    'catalogo-schema.sql', 'catalogo-seed.sql', 'cantones.sql', 'catalogo-ampliacion.sql',
    'pasaporte.sql', 'catalogo-filtros-agentes.sql', 'catalogo-atributos.sql',
    'catalogo-detalles.sql', 'catalogo-entradas.sql', 'catalogo-mascotas-menu.sql',
    'catalogo-google-id.sql', 'resenas.sql', 'gobernanza.sql', 'tipo-cambio.sql',
    'integraciones.sql', 'google-oauth.sql', 'user-profile-media.sql', 'expansion-v2.sql', 'trip-reminders.sql', 'google-calendar.sql', 'agent-memory.sql', 'social-year-review.sql', 'social-likes-notifications.sql', 'business-profiles.sql',
  ];
  for (const file of files) {
    await db.exec(readFileSync(resolve(sqlDir, file), 'utf8'));
  }

  const hash = await bcrypt.hash('local-test-password-123', 4);
  const createUser = async (email, role) => {
    const { rows: [u] } = await db.query(
      `insert into rutea.users (email, password_hash, display_name, role, email_verified_at)
       values ($1, $2, $3, $4, now()) returning id, role`,
      [email, hash, `Test ${role}`, role],
    );
    return jwt.sign({ role: u.role, version: 0 }, secret, { issuer: 'rutea', subject: u.id, algorithm: 'HS256', expiresIn: '30m' });
  };

  travelerToken = await createUser('traveler@rutea.test', 'traveler');
  businessToken = await createUser('business@rutea.test', 'business');
  moderatorToken = await createUser('moderator@rutea.test', 'moderator');
  auditorToken = await createUser('auditor@rutea.test', 'auditor');

  await new Promise((done) => {
    server = createApp(db, {
      jwtSecret: secret,
      allowRegistration: true,
      gemini: { key: 'fake-test-gemini-key', model: 'gemini-2.5-flash', skipEnvScan: true },
    }).listen(0, '127.0.0.1', done);
  });
  origin = `http://127.0.0.1:${server.address().port}`;
});

afterEach(() => {
  jest.restoreAllMocks();
  clearMemoryCache();
});

afterAll(async () => {
  if (server) await new Promise((done) => server.close(done));
  if (db) await db.close();
});

test('preserves 8 registered agents and exposes 6 specialists plus orchestrator', async () => {
  expect(agents.length).toBe(15);
  const res = await call('agents');
  expect(res.status).toBe(200);
  const ids = res.data.agents.map((a) => a.id);
  for (const required of ['preguntale', 'itinerario', 'accesibilidad', 'maleta', 'presupuesto', 'moderacion', 'recuerdos', 'privacidad', 'explorador', 'eventos', 'planificador', 'cultura', 'biodiversidad', 'sellos', 'orquestador']) {
    expect(ids).toContain(required);
  }
});

test('saves and reloads personal agent-memory consent through the authenticated API', async () => {
  const saved = await call('agents/memory/settings', 'PUT', { enabled: true });
  expect(saved.status).toBe(200);
  expect(saved.data.settings).toMatchObject({ agent_memory_enabled: true });
  expect(saved.data.settings.agent_memory_consent_at).toBeTruthy();

  const loaded = await call('agents/memory/settings');
  expect(loaded.status).toBe(200);
  expect(loaded.data.settings.agent_memory_enabled).toBe(true);
});

test('supports friend requests, private year reviews, shared photos and photo visibility controls', async () => {
  const { rows: [owner] } = await db.query("select id from rutea.users where email = 'traveler@rutea.test'");
  const hash = await bcrypt.hash('local-test-password-123', 4);
  const { rows: [friend] } = await db.query(`
    insert into rutea.users (email, password_hash, display_name, role, email_verified_at)
    values ('friend@rutea.test', $1, 'Amiga RUTEA', 'traveler', now()) returning id
  `, [hash]);
  const friendToken = jwt.sign({ role: 'traveler', version: 0 }, secret,
    { issuer: 'rutea', subject: friend.id, algorithm: 'HS256', expiresIn: '30m' });

  expect((await call(`me/friends/${friend.id}`, 'POST', {})).status).toBe(201);
  expect((await call(`me/friends/${owner.id}/accept`, 'POST', {}, friendToken)).status).toBe(200);
  expect((await call('me/friends')).data.friends).toEqual(expect.arrayContaining([
    expect.objectContaining({ other_id: friend.id, other_name: 'Amiga RUTEA' }),
  ]));

  await db.query(`insert into rutea.visits (user_id, place_slug, visited_on)
    values ($1, 'teatro-nacional-san-jose', '2026-12-01')`, [owner.id]);
  const { rows: [photo] } = await db.query(`insert into rutea.community_photos
    (user_id, place_slug, caption, image_url, visibility, status, visited_on)
    values ($1, 'teatro-nacional-san-jose', 'Recuerdo del viaje', 'https://example.test/photo.jpg', 'friends', 'aprobada', '2026-12-01') returning id`, [owner.id]);
  const own = await call('me/year-in-review?year=2026&preview=true');
  expect(own.status).toBe(200);
  expect(own.data).toMatchObject({ available: true, stats: { places: 1, visits: 1 }, photos: [{ id: photo.id }] });
  expect((await call('me/year-in-review/share', 'POST', { year: 2026, visibility: 'friends' })).status).toBe(200);
  const shared = await call(`me/friends/${owner.id}/year-in-review?year=2026`, 'GET', null, friendToken);
  expect(shared.status).toBe(200);
  expect(shared.data.photos).toEqual([expect.objectContaining({ id: photo.id, visibility: 'friends' })]);
  expect((await call(`me/community-photos/${photo.id}/visibility`, 'PATCH', { visibility: 'private' }, friendToken)).status).toBe(404);
  expect((await call(`me/community-photos/${photo.id}/visibility`, 'PATCH', { visibility: 'private' })).data.photo.visibility).toBe('friends');
  expect((await call(`me/community-photos/${photo.id}/visibility`, 'PATCH', { visibility: 'friends' })).data.photo.visibility).toBe('friends');
  await db.query('delete from rutea.community_photos where id = $1', [photo.id]);
  await db.query('delete from rutea.visits where user_id = $1 and visited_on = $2', [owner.id, '2026-12-01']);
  await db.query('delete from rutea.users where id = $1', [friend.id]);
});

test('uses Turf for proximity and nearest-neighbor itinerary ordering', () => {
  const points = [{ slug: 'a', lat: 9.9, lon: -84.1 }, { slug: 'b', lat: 9.91, lon: -84.1 }, { slug: 'c', lat: 10.1, lon: -84.1 }];
  expect(distanceKm(points[0], points[1])).toBeGreaterThan(0);
  expect(placesWithinRadius(points[0], points, 5).map(({ slug }) => slug)).toEqual(['a', 'b']);
  expect(optimizeNearestNeighbor(points).stops.map(({ slug }) => slug)).toEqual(['a', 'b', 'c']);
});

test('sends scheduled trip stop reminders at 24 and 2 hours using Costa Rica local time', async () => {
  const { rows: [traveler] } = await db.query("select id from rutea.users where email = 'traveler@rutea.test'");
  const insertStop = async (startDate, plannedTime, name) => {
    const { rows: [trip] } = await db.query(`
      insert into rutea.trips (user_id, title, start_date, end_date)
      values ($1, $2, $3, $3) returning id
    `, [traveler.id, `Reminder ${name}`, startDate]);
    await db.query(`
      insert into rutea.trip_stops (trip_id, day_number, stop_order, custom_name, planned_time)
      values ($1, 1, 1, $2, $3::time)
    `, [trip.id, name, plannedTime]);
  };
  await insertStop('2026-12-15', '06:00', 'Parada 24 horas');
  await insertStop('2026-12-14', '08:00', 'Parada 2 horas');
  const delivered = [];
  const scheduler = createTripReminderScheduler(db, {
    async sendToUser(userId, payload) { delivered.push({ userId, payload }); return { sent: 1 }; },
  });

  expect(await scheduler.tick(new Date('2026-12-14T12:00:00.000Z'))).toEqual({ status: 'ok', sent: 2 });
  expect(delivered.map(({ payload }) => payload.title)).toEqual(['Tu parada es mañana', 'Tu parada empieza pronto']);
  expect(await scheduler.tick(new Date('2026-12-14T12:00:00.000Z'))).toEqual({ status: 'ok', sent: 0 });
});

test('optimizes an owned trip and estimates RECOPE fuel cost without a paid route provider', async () => {
  const { rows: [owner] } = await db.query("select id from rutea.users where email = 'traveler@rutea.test'");
  const { rows: [trip] } = await db.query(`insert into rutea.trips
    (user_id, title, start_date, end_date, transport_mode)
    values ($1, 'Ruta Turf de prueba', '2026-12-03', '2026-12-03', 'car') returning id`, [owner.id]);
  const { rows: stops } = await db.query(`insert into rutea.trip_stops
    (trip_id, day_number, stop_order, custom_name, latitude, longitude)
    values ($1, 1, 1, 'Inicio', 10.2, -84.1), ($1, 1, 2, 'Lejos', 10.4, -84.1), ($1, 1, 3, 'Cerca', 10.21, -84.1) returning id`, [trip.id]);
  jest.spyOn(global, 'fetch').mockRejectedValue(new Error('offline'));
  const optimized = await call(`trips/${trip.id}/optimize`, 'POST', {});
  expect(optimized.status).toBe(200);
  expect(optimized.data).toMatchObject({ optimizedBy: 'Turf nearest-neighbor', trip: { stops: expect.any(Array) } });
  expect(optimized.data.distanceKm).toBeGreaterThan(0);
  expect(optimized.data.trip.stops.map(({ custom_name }) => custom_name)).toEqual(['Inicio', 'Cerca', 'Lejos']);
  await db.query('delete from rutea.trips where id = $1', [trip.id]);
  expect(stops).toHaveLength(3);
});

test('blocks personal identifiers from public community content before saving', async () => {
  const response = await call('community/routes', 'POST', {
    title: 'Ruta de alguien@example.test', summary: 'Un recorrido cultural por Cartago.',
    theme: 'culture', durationDays: 1, stops: [{ placeSlug: 'teatro-nacional-san-jose' }],
  });
  expect(response.status).toBe(400);
  expect(response.data.personalDataDetected).toContain('correo');
});

test('orchestrator intent router activates only needed specialists', () => {
  expect(routeIntent('Quiero saber qué aves y museos hay en Cartago')).toEqual(['explorador']);
  expect(routeIntent('¿Qué conciertos y ferias gratis hay este fin de semana?')).toEqual(['eventos']);
  expect(routeIntent('Planifica un viaje de 3 días con presupuesto de gasolina y clima')).toEqual(['planificador']);
  expect(routeIntent('Planifica una ruta por San José y dime qué eventos gratuitos hay')).toEqual(['planificador', 'eventos']);
});

test('selects Gemini models by complexity tier and honors the configured ORS URL', () => {
  expect(pickModelsForComplexity('simple')[0]).toBe('gemini-3.5-flash-lite');
  expect(pickModelsForComplexity('standard')[0]).toBe('gemini-3.6-flash');
  expect(pickModelsForComplexity('complex')[0]).toBe('gemini-3.6-flash');
  const previousOrsUrl = process.env.OPENROUTESERVICE_API_URL;
  process.env.OPENROUTESERVICE_API_URL = 'https://api.openrouteservice.org';
  expect(resolveOrsBase()).toBe('https://api.openrouteservice.org');
  if (previousOrsUrl === undefined) delete process.env.OPENROUTESERVICE_API_URL;
  else process.env.OPENROUTESERVICE_API_URL = previousOrsUrl;
});

test('parses MCJ Schema.org events HTML and validates Open-Meteo Air Quality', async () => {
  const sampleHtml = String.raw`{\"name\":\"startDate\",\"content\":\"2026-12-10T18:00:00-06:00\"},{\"name\":\"@id\",\"content\":\"https://www.mcj.go.cr/evento/recital-sinem-limon\"},{\"name\":\"name\",\"content\":\"Recital SINEM Limón\"},{\"name\":\"location\",\"content\":{\"@type\":\"Place\",\"name\":\"Casa de la Cultura de Limón\",\"geo\":{\"@type\":\"GeoCoordinates\",\"latitude\":\"9.991\",\"longitude\":\"-83.030\"}}}`;
  const parsed = parseMcjHtml(sampleHtml);
  expect(parsed).toHaveLength(1);
  expect(parsed[0]).toMatchObject({
    title: 'Recital SINEM Limón',
    province_slug: 'limon',
    is_free: true,
  });

  jest.spyOn(global, 'fetch').mockResolvedValueOnce(Response.json({
    hourly: { time: ['2026-12-02T12:00'], us_aqi: [28], pm2_5: [6.4], pm10: [12.1], uv_index: [5] },
  }));
  const air = await getAirQuality(9.93, -84.08, 1);
  expect(air).toMatchObject({ aqiMax: 28, category: 'Buena', uvMax: 5 });
});

test('orchestrator logs specialist runs in ai_agent_runs and enforces role permissions', async () => {
  expect((await call('agents/moderacion', 'POST', { prompt: 'Revisa este texto de prueba' }, travelerToken)).status).toBe(403);
  expect((await call('agents/privacidad', 'POST', { prompt: 'Revisa este texto de prueba' }, travelerToken)).status).toBe(403);

  jest.spyOn(global, 'fetch').mockImplementation(async (url) => {
    const str = String(url);
    if (str.includes('generativelanguage.googleapis.com')) {
      return Response.json({
        candidates: [{ content: { parts: [{ text: 'Eventos culturales encontrados en San José.' }] } }],
        usageMetadata: { promptTokenCount: 40, candidatesTokenCount: 18 },
      });
    }
    if (str.includes('agenda.mcj.go.cr')) return new Response('<html></html>', { status: 200 });
    return new Response('{}', { status: 404 });
  });

  const orchRes = await call('agents/orquestador', 'POST', { prompt: '¿Qué eventos y ferias gratuitas hay en San José?' }, travelerToken);
  expect(orchRes.status).toBe(200);
  expect(orchRes.data.orchestration.routedTo).toEqual(['eventos']);

  const auditRes = await call('governance/audit/agents', 'GET', null, auditorToken);
  expect(auditRes.status).toBe(200);
  expect(auditRes.data.runs[0]).toMatchObject({
    agent_slug: 'eventos',
    specialist_slug: 'eventos',
    purpose: 'orchestrated:eventos',
    status: 'ok',
  });
});

test('supports trips, route-estimate with RECOPE/Hacienda, travel mode passport stamping, and shared expenses', async () => {
  const prevOrsKey = process.env.OPENROUTESERVICE_API_KEY;
  const prevGoogleRoutesKey = process.env.GOOGLE_ROUTES_API_KEY;
  process.env.OPENROUTESERVICE_API_KEY = 'fake-test-ors-key';
  delete process.env.GOOGLE_ROUTES_API_KEY;
  try {
    const dateCR = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date());
    jest.spyOn(global, 'fetch').mockImplementation(async (url) => {
      const str = String(url);
      if (str.includes('recope.go.cr')) {
        return Response.json([{ id: '1', nomprod: 'GASOLINA SUPER', preciototal: '805.00', impuesto: '270', fecha: dateCR.replaceAll('-', '') }]);
      }
      if (str.includes('hacienda.go.cr')) {
        return Response.json({ compra: { fecha: dateCR, valor: 500 }, venta: { fecha: dateCR, valor: 510 } });
      }
      if (str.includes('heigit.org/openrouteservice')) {
        return Response.json({ features: [{ properties: { summary: { distance: 25000, duration: 1800 } }, geometry: { coordinates: [[-84.08, 9.93], [-83.92, 9.86]] } }] });
      }
      if (str.includes('bomberos.go.cr')) return Response.json([]);
      if (str.includes('open-meteo.com')) return new Response('{}', { status: 404 });
      return new Response('{}', { status: 404 });
    });

    const est = await call('trips/route-estimate', 'POST', {
      points: [{ lat: 9.9333, lon: -84.0833 }, { lat: 9.8644, lon: -83.9194 }],
      fuelProduct: 'SUPER',
      litersPer100Km: 10,
      entranceFeesCrc: 5000,
      travelersCount: 2,
    });
    expect(est.status).toBe(200);
    expect(est.data.route.distanceKm).toBe(25);
    expect(est.data.fuel.pricePerLiterCrc).toBe(805);
    expect(est.data.costs.totalCrc).toBe(2013 + 5000);
    expect(est.data.costs.perPersonCrc).toBe(3507);

    const created = await call('trips', 'POST', {
      title: 'Escapada Cartago',
      provinceSlug: 'cartago',
      startDate: dateCR,
      endDate: dateCR,
      transportMode: 'car',
      travelersCount: 2,
      stopSlugs: ['monumento-guayabo'],
    });
    expect(created.status).toBe(201);
    const tripId = created.data.trip.id;
    const stopId = created.data.trip.stops[0].id;

    const mode = await call(`trips/${tripId}`, 'PATCH', { travelModeActive: true });
    expect(mode.status).toBe(200);
    expect(mode.data.trip.travel_mode_active).toBe(true);

    const stamped = await call(`trips/${tripId}/stops/${stopId}`, 'PATCH', { visitedInTrip: true });
    expect(stamped.status).toBe(200);

    const passport = await call('me/passport');
    expect(passport.status).toBe(200);
    expect(passport.data.stamps.some((s) => s.place_slug === 'monumento-guayabo')).toBe(true);
    expect(passport.data.challenges.length).toBeGreaterThan(0);

    const exp = await call(`trips/${tripId}/expenses`, 'POST', {
      description: 'Café y chorreadas',
      category: 'food',
      amount: 6000,
      currency: 'CRC',
      splitBetween: 2,
    });
    expect(exp.status).toBe(201);
    expect(exp.data.trip.expenses).toHaveLength(1);
  } finally {
    if (prevOrsKey === undefined) delete process.env.OPENROUTESERVICE_API_KEY;
    else process.env.OPENROUTESERVICE_API_KEY = prevOrsKey;
    if (prevGoogleRoutesKey === undefined) delete process.env.GOOGLE_ROUTES_API_KEY;
    else process.env.GOOGLE_ROUTES_API_KEY = prevGoogleRoutesKey;
  }
});

test('enforces community moderation, photo privacy, business claims roles, and personalization opt-out', async () => {
  // Traveler cannot submit business claim
  const deniedClaim = await call('community/business-claims', 'POST', {
    placeSlug: 'teatro-nacional-san-jose',
    businessLegalId: '3-101-123456',
    contactNote: 'Soy el administrador',
  }, travelerToken);
  expect(deniedClaim.status).toBe(403);

  // Business account can submit claim
  const okClaim = await call('community/business-claims', 'POST', {
    placeSlug: 'teatro-nacional-san-jose',
    businessLegalId: '3-101-123456',
    contactNote: 'Actualización de horario oficial',
  }, businessToken);
  expect(okClaim.status).toBe(201);

  // Private photo visible only to owner
  const ph = await call('community/photos', 'POST', {
    placeSlug: 'teatro-nacional-san-jose',
    caption: 'Fachada del teatro',
    imageUrl: 'https://example.invalid/foto.jpg',
    visibility: 'private',
  }, travelerToken);
  expect(ph.status).toBe(201);
  expect((await call('community/photos', 'GET', null, businessToken)).data.photos).toHaveLength(0);
  expect((await call('community/photos', 'GET', null, travelerToken)).data.photos).toHaveLength(1);

  // Shared route moderation workflow
  const routeRes = await call('community/routes', 'POST', {
    title: 'Ruta cultural centro',
    provinceSlug: 'san-jose',
    theme: 'culture',
    durationDays: 1,
    summary: 'Recorrido peatonal por museos históricos de San José.',
    stops: [{ placeSlug: 'teatro-nacional-san-jose', note: 'Inicio' }],
  }, travelerToken);
  expect(routeRes.status).toBe(201);
  expect((await call('community/moderation', 'GET', null, travelerToken)).status).toBe(403);
  const queue = await call('community/moderation', 'GET', null, moderatorToken);
  expect(queue.status).toBe(200);
  expect(queue.data.routes.some((r) => r.id === routeRes.data.routeId)).toBe(true);

  const approved = await call(`community/moderation/route/${routeRes.data.routeId}`, 'PATCH', { status: 'aprobada' }, moderatorToken);
  expect(approved.status).toBe(200);
  expect((await call('community/routes', 'GET', null, businessToken)).data.routes.some((r) => r.id === routeRes.data.routeId)).toBe(false);
  expect((await call('community/routes', 'GET', null, travelerToken)).data.routes.some((r) => r.id === routeRes.data.routeId)).toBe(true);

  // Personalization privacy opt-out
  const prefSave = await call('me/preferences', 'PUT', {
    interests: ['nature'],
    allowPersonalization: false,
    passportVisibility: 'private',
  }, travelerToken);
  expect(prefSave.status).toBe(200);
  const recs = await call('me/recommendations', 'GET', null, travelerToken);
  expect(recs.status).toBe(200);
  expect(recs.data.enabled).toBe(false);
  expect(recs.data.places).toEqual([]);
});

test('logout invalidates the bearer token on the server', async () => {
  const { rows: [user] } = await db.query(`
    insert into rutea.users (email, display_name, role, email_verified_at)
    values ('logout@rutea.test', 'Logout test', 'traveler', now()) returning id
  `);
  const token = jwt.sign({ role: 'traveler', version: 0 }, secret,
    { issuer: 'rutea', subject: user.id, algorithm: 'HS256', expiresIn: '30m' });

  expect((await call('agents', 'GET', undefined, token)).status).toBe(200);
  expect((await call('auth/logout', 'POST', {}, token)).status).toBe(200);
  expect((await call('agents', 'GET', undefined, token)).status).toBe(401);
});
