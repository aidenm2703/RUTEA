const { existsSync } = require('node:fs');
const { join, resolve } = require('node:path');
const express = require('express');
const cors = require('cors');
const compression = require('compression');
const helmet = require('helmet');
const { errorHandler } = require('./middlewares/errorHandler');
const { createCatalogRouter } = require('./routes/catalog.routes');
const { createAuthRouter, createAuthentication } = require('./routes/auth.routes');
const { createAdminRouter } = require('./routes/admin.routes');
const { createPassportRouter } = require('./routes/passport.routes');
const { createAgentsRouter } = require('./routes/agents.routes');
const { createGooglePlacesRouter } = require('./routes/google-places.routes');
const { createPlacePhotosRouter, createPublicPlacePhotoRouter } = require('./routes/place-photos.routes');
const { createReviewsRouter } = require('./routes/reviews.routes');
const { createGovernanceRouter } = require('./routes/governance.routes');
const { createExchangeRouter } = require('./routes/exchange.routes');
const { createWeatherRouter } = require('./routes/weather.routes');
const { createExploreRouter } = require('./routes/explore.routes');
const { createTripsRouter } = require('./routes/trips.routes');
const { createCommunityRouter } = require('./routes/community.routes');
const { createSocialRouter } = require('./routes/social.routes');

const { createExchangeRateService } = require('./services/exchangeRateService');
const { createWeatherService } = require('./services/weatherService');
const { createRecopeService } = require('./services/recopeService');
const { createEventsService } = require('./services/eventsService');
const { createBiodiversityService } = require('./services/biodiversityService');
const { createGeoExploreService } = require('./services/geoExploreService');
const { createRoutingService } = require('./services/routingService');
const { createElevationService } = require('./services/elevationService');
const { createEarthquakeService } = require('./services/earthquakeService');
const { createSnitLayersService } = require('./services/snitLayersService');
const { createSemanticCatalogService } = require('./services/semanticCatalogService');
const { createExploreDataService } = require('./services/exploreDataService');
const { createPushService } = require('./services/pushService');
const { createPushRouter } = require('./routes/push.routes');
const { createGoogleCalendarRouter } = require('./routes/google-calendar.routes');
const { createGoogleCalendarService } = require('./services/googleCalendarService');
const { createTranslateRouter } = require('./routes/translate.routes');

function createApp(database, { jwtSecret, allowRegistration = false, gemini, googlePlacesKey } = {}) {
  const app = express();
  const weather = createWeatherService(database);
  const exchange = createExchangeRateService(database);
  const recope = createRecopeService(database);
  const events = createEventsService(database);
  const biodiversity = createBiodiversityService(database);
  const geoExplore = createGeoExploreService(database);
  const routing = createRoutingService(database);
  const elevation = createElevationService(database);
  const earthquakes = createEarthquakeService(database);
  const snitLayers = createSnitLayersService(database);
  const semanticCatalog = createSemanticCatalogService(database);
  const exploreData = createExploreDataService(database);
  const push = createPushService(database);
  const googleCalendar = createGoogleCalendarService(database);

  if (process.env.NODE_ENV !== 'test' && process.env.RUTEA_INDEX_CATALOG_EMBEDDINGS !== 'false') {
    void Promise.all([
      database.query(`select 'place:' || p.slug as document_key, p.name, p.visit_notes, pr.name as province_name
        from rutea.places p join rutea.provinces pr on pr.slug = p.province_slug limit 3000`),
      database.query("select 'glossary:' || slug as document_key, expression, usage_notes from rutea.glossary limit 1000"),
    ]).then(([places, glossary]) => semanticCatalog.indexDocuments([
      ...places.rows.map((row) => ({ key: row.document_key, type: 'place', content: `${row.name}. ${row.province_name}. ${row.visit_notes}` })),
      ...glossary.rows.map((row) => ({ key: row.document_key, type: 'glossary', content: `${row.expression}. ${row.usage_notes}` })),
    ])).catch(() => console.warn('No se pudo precalcular el índice semántico local; Pregúntale usará búsqueda léxica.'));
  }

  const sharedServices = { weather, exchange, recope, events, biodiversity, geoExplore, routing, elevation, earthquakes, snitLayers, semanticCatalog, exploreData, push, googlePlacesKey };

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }));
  app.use(compression());
  if (process.env.CORS_ORIGIN) {
    const origins = process.env.CORS_ORIGIN.split(',').map((item) => item.trim()).filter(Boolean);
    app.use(cors({ origin: origins, credentials: true }));
  }
  app.use(express.json({ limit: '1mb' }));
  app.get('/health', (_request, response) => response.json({ status: 'ok' }));
  app.get('/api/health', (_request, response) => response.json({ ok: true, service: 'RUTEA API' }));
  app.use('/api/translate', createTranslateRouter(gemini));

  let authenticate = (_request, response) => response.status(503).json({ error: 'El acceso a RUTEA todavía no está configurado.' });
  if (jwtSecret) {
    if (Buffer.byteLength(jwtSecret) < 32) throw new Error('JWT_SECRET debe tener al menos 32 bytes');
    app.use('/api/auth', createAuthRouter(database, jwtSecret, allowRegistration));
    authenticate = createAuthentication(database, jwtSecret);
    app.use('/api/me', createSocialRouter(database, authenticate, routing));
    app.use('/api/me', createPassportRouter(database, authenticate));
  } else {
    // Sin JWT_SECRET el login no puede firmar tokens: responde 503 explícito en lugar de 404.
    app.use(['/api/auth', '/api/me'], (_request, response) => response.status(503).json({
      error: 'El acceso a RUTEA todavía no está configurado. Falta JWT_SECRET (32 bytes o más) en el entorno del servidor.',
      code: 'JWT_SECRET_MISSING',
    }));
  }

  app.use('/api/push', createPushRouter(push, authenticate));
  app.use('/api/google-calendar', createGoogleCalendarRouter(googleCalendar, authenticate));

  app.use('/api', createExchangeRouter(exchange, authenticate));
  app.use('/api/governance', authenticate, createGovernanceRouter(database));
  app.use('/api/admin', authenticate, createAdminRouter(database));
  app.use('/api/reviews', authenticate, createReviewsRouter(database, gemini));
  app.use('/api/places', createPublicPlacePhotoRouter(googlePlacesKey, database));
  app.use('/api/places', authenticate, createPlacePhotosRouter(googlePlacesKey, database));
  app.use('/api/catalog', authenticate, createCatalogRouter(database));
  app.use('/api/google-places', authenticate, createGooglePlacesRouter(googlePlacesKey, database));
  app.use('/api/weather', authenticate, createWeatherRouter(weather));
  app.use('/api/agents', authenticate, createAgentsRouter(database, gemini, exchange, weather, sharedServices));
  app.use('/api/explore', authenticate, createExploreRouter(database, sharedServices));
  app.use('/api/trips', authenticate, createTripsRouter(database, { ...sharedServices, googleCalendar }));
  app.use('/api/community', authenticate, createCommunityRouter(database, gemini));

  const frontendDist = resolve(__dirname, '../../Frontend/dist');
  if (process.env.NODE_ENV !== 'test' && existsSync(join(frontendDist, 'index.html'))) {
    app.use(express.static(frontendDist, { maxAge: '1d', index: false }));
    // Fallback SPA: cualquier ruta GET que no sea de API devuelve index.html.
    app.get(/^\/(?!api(?:\/|$)|health$).*/, (_request, response) => {
      response.set('Cache-Control', 'no-store');
      response.sendFile(join(frontendDist, 'index.html'));
    });
  } else if (process.env.NODE_ENV !== 'test') {
    console.warn(`[frontend] No se encontró ${join(frontendDist, 'index.html')}; ejecuta "npm run build" en la raíz.`);
  }

  app.use((_request, response) => response.status(404).json({ error: 'Ruta no encontrada' }));
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
