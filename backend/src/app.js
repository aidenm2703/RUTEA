const express = require('express');
const { createCatalogRouter } = require('./routes/catalog.routes');
const { createAuthRouter, createAuthentication } = require('./routes/auth.routes');
const { createPassportRouter } = require('./routes/passport.routes');
const { createAgentsRouter } = require('./routes/agents.routes');
const { createGooglePlacesRouter } = require('./routes/google-places.routes');
const { createPlacePhotosRouter } = require('./routes/place-photos.routes');
const { createReviewsRouter } = require('./routes/reviews.routes');
const { createGovernanceRouter } = require('./routes/governance.routes');
const { createExchangeRouter } = require('./routes/exchange.routes');
const { createWeatherRouter } = require('./routes/weather.routes');
const { createExploreRouter } = require('./routes/explore.routes');
const { createTripsRouter } = require('./routes/trips.routes');
const { createCommunityRouter } = require('./routes/community.routes');

const { createExchangeRateService } = require('./services/exchangeRateService');
const { createWeatherService } = require('./services/weatherService');
const { createRecopeService } = require('./services/recopeService');
const { createEventsService } = require('./services/eventsService');
const { createBiodiversityService } = require('./services/biodiversityService');
const { createGeoExploreService } = require('./services/geoExploreService');
const { createRoutingService } = require('./services/routingService');

function createApp(database, { jwtSecret, allowRegistration = false, gemini, googlePlacesKey } = {}) {
  const app = express();
  const weather = createWeatherService(database);
  const exchange = createExchangeRateService(database);
  const recope = createRecopeService(database);
  const events = createEventsService(database);
  const biodiversity = createBiodiversityService(database);
  const geoExplore = createGeoExploreService(database);
  const routing = createRoutingService(database);

  const sharedServices = { weather, exchange, recope, events, biodiversity, geoExplore, routing, googlePlacesKey };

  app.disable('x-powered-by');
  app.use(express.json({ limit: '160kb' }));
  app.get('/health', (_request, response) => response.json({ status: 'ok' }));

  let authenticate = (_request, response) => response.status(503).json({ error: 'El acceso a RUTEA todavía no está configurado.' });
  if (jwtSecret) {
    if (Buffer.byteLength(jwtSecret) < 32) throw new Error('JWT_SECRET debe tener al menos 32 bytes');
    app.use('/api/auth', createAuthRouter(database, jwtSecret, allowRegistration));
    authenticate = createAuthentication(database, jwtSecret);
    app.use('/api/me', createPassportRouter(database, authenticate));
  }

  app.use('/api', createExchangeRouter(exchange, authenticate));
  app.use('/api/governance', authenticate, createGovernanceRouter(database));
  app.use('/api/reviews', authenticate, createReviewsRouter(database, gemini));
  app.use('/api/places', authenticate, createPlacePhotosRouter(googlePlacesKey, database));
  app.use('/api/catalog', authenticate, createCatalogRouter(database));
  app.use('/api/google-places', authenticate, createGooglePlacesRouter(googlePlacesKey, database));
  app.use('/api/weather', authenticate, createWeatherRouter(weather));
  app.use('/api/agents', authenticate, createAgentsRouter(database, gemini, exchange, weather, sharedServices));
  app.use('/api/explore', authenticate, createExploreRouter(database, sharedServices));
  app.use('/api/trips', authenticate, createTripsRouter(database, sharedServices));
  app.use('/api/community', authenticate, createCommunityRouter(database, gemini));

  app.use((_request, response) => response.status(404).json({ error: 'Ruta no encontrada' }));
  app.use((error, _request, response, _next) => {
    if (error.type === 'entity.parse.failed') return response.status(400).json({ error: 'JSON inválido' });
    if (error.type === 'entity.too.large') return response.status(413).json({ error: 'Solicitud demasiado grande' });
    console.error('Error de API', error.code ?? error.name);
    response.status(500).json({ error: 'No se pudo completar la consulta' });
  });
  return app;
}

module.exports = { createApp };
