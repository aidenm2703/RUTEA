const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { agents, examples, canRun, routeIntent, generateDetailed } = require('../services/agents');
const { loadGeminiCredentials } = require('../services/geminiService');
const { packingRules } = require('../services/weatherService');
const { findProvince, listProvinces, listCantons } = require('../repositories/catalog.repository');
const { getPassport } = require('../repositories/passport.repository');
const { requestGoogle } = require('./google-places.routes');
const { minimizeSensitiveText } = require('../services/agents/privacy');
const { PROACTIVE_ROLES, sanitizeProactiveInput, clientCandidates } = require('../services/agents/proactive');
const {
  SERVER_SURFACES,
  serverSurfaceInsights,
  agentStatus,
  loadFeedback,
  recordDismissal,
  decide,
} = require('../services/agents/insights');
const { PROFILES } = require('../services/agents/profiles');
const { buildUserContext, clearUserContextCache } = require('../services/agents/context');
const { buildGreeting } = require('../services/agents/greeting');
const {
  detectLocationInPrompt,
  hasForbiddenPhrases,
  sanitizeContext,
  stripForbiddenParagraphs,
} = require('../services/agents/responseGuard');
const {
  getMemorySettings,
  updateMemorySettings,
  loadMemoryContext,
  persistTurnAndExtract,
} = require('../services/agents/memoryService');

function createAgentsRouter(database, gemini, exchange, forecastService, services = {}) {
  const router = Router();
  const credentials = loadGeminiCredentials(gemini);
  const available = Boolean(credentials.length || (gemini?.key && gemini?.model));
  const { recope, events, biodiversity, geoExplore, routing, googlePlacesKey, elevation, earthquakes, semanticCatalog, exploreData } = services;

  function safeAgentSurfaceContext(value) {
    if (!value || typeof value !== 'object') return {};
    const clean = {};
    if (typeof value.pantalla === 'string') clean.pantalla = value.pantalla.slice(0, 80);
    const location = value.ubicacionActual ?? value.location;
    if (location && Number.isFinite(Number(location.lat)) && Number(location.lat) >= 7 && Number(location.lat) <= 12
      && Number.isFinite(Number(location.lon)) && Number(location.lon) >= -87 && Number(location.lon) <= -82) {
      clean.ubicacionActual = { lat: Number(location.lat), lon: Number(location.lon) };
    }
    const nearby = value.destinosCercanos ?? value.nearby;
    if (Array.isArray(nearby)) clean.destinosCercanos = nearby.slice(0, 8).map((place) => ({
      name: String(place?.name ?? '').slice(0, 100),
      category: String(place?.category ?? '').slice(0, 30),
      province: String(place?.province ?? place?.province_slug ?? '').slice(0, 50),
      distanceKm: Number.isFinite(Number(place?.distanceKm)) ? Number(place.distanceKm) : null,
      address: String(place?.address ?? '').slice(0, 180),
      url: typeof place?.url === 'string' && /^https:\/\//.test(place.url) ? place.url.slice(0, 500) : null,
      costStatus: ['free', 'paid', 'unknown'].includes(place?.costStatus) ? place.costStatus : null,
      source: String(place?.source ?? '').slice(0, 60),
    })).filter((place) => place.name);
    const forecast = value.pronóstico ?? value.pronostico ?? value.forecast;
    if (forecast && typeof forecast === 'object') {
      clean.pronostico = {};
      if (forecast.current && typeof forecast.current === 'object') {
        clean.pronostico.actual = {
          temperatureCelsius: Number.isFinite(Number(forecast.current.temperatureCelsius)) ? Number(forecast.current.temperatureCelsius) : null,
          feelsLikeCelsius: Number.isFinite(Number(forecast.current.feelsLikeCelsius)) ? Number(forecast.current.feelsLikeCelsius) : null,
          precipitationMm: Number.isFinite(Number(forecast.current.precipitationMm)) ? Number(forecast.current.precipitationMm) : null,
        };
      }
      if (Array.isArray(forecast.days)) clean.pronostico.dias = forecast.days.slice(0, 5).map((day) => ({
        date: String(day?.date ?? '').slice(0, 10),
        minCelsius: Number.isFinite(Number(day?.minCelsius)) ? Number(day.minCelsius) : null,
        maxCelsius: Number.isFinite(Number(day?.maxCelsius)) ? Number(day.maxCelsius) : null,
        rainProbability: Number.isFinite(Number(day?.rainProbability)) ? Number(day.rainProbability) : null,
      }));
    }
    return clean;
  }

  async function lookupGooglePlacesContext(textQuery) {
    const key = googlePlacesKey || process.env.GOOGLE_PLACES_API_KEY?.trim();
    if (!key || !textQuery) return [];
    try {
      const result = await requestGoogle(key, 'places:searchText', {
        fields: 'places.displayName,places.formattedAddress,places.googleMapsUri,places.rating',
        timeout: 4500,
        database,
        body: {
          textQuery: `${textQuery.slice(0, 120)}, Costa Rica`,
          languageCode: 'es',
          regionCode: 'CR',
          pageSize: 4,
        },
      });
      return (result.places ?? []).map((p) => ({
        name: p.displayName?.text,
        address: p.formattedAddress,
        rating: p.rating ?? null,
        url: p.googleMapsUri ?? null,
      })).filter((p) => p.name);
    } catch {
      return [];
    }
  }

  async function lookupGooglePlacesNear(location, prompt) {
    const key = googlePlacesKey || process.env.GOOGLE_PLACES_API_KEY?.trim();
    if (!key || !location) return [];
    const foodIntent = /comer|comida|restaurante|caf[eé]|pizza|snack|antojo|desayuno|almuerzo/i.test(prompt);
    const types = foodIntent ? ['restaurant', 'cafe', 'bakery'] : ['tourist_attraction', 'park', 'museum', 'restaurant', 'cafe'];
    try {
      const result = await requestGoogle(key, 'places:searchNearby', {
        fields: 'places.id,places.displayName,places.formattedAddress,places.location,places.googleMapsUri,places.primaryType,places.types,places.rating,places.userRatingCount',
        timeout: 8000,
        database,
        body: {
          includedTypes: types,
          maxResultCount: 20,
          languageCode: 'es',
          regionCode: 'CR',
          rankPreference: 'DISTANCE',
          locationRestriction: { circle: { center: { latitude: location.lat, longitude: location.lon }, radius: foodIntent ? 5000 : 12000 } },
        },
      });
      return (result.places ?? []).map((place) => {
        const lat = place.location?.latitude;
        const lon = place.location?.longitude;
        const distanceKm = Number.isFinite(lat) && Number.isFinite(lon)
          ? Math.hypot((lat - location.lat) * 111, (lon - location.lon) * 70) : null;
        return {
          name: place.displayName?.text ?? 'Lugar en Google Maps',
          address: place.formattedAddress ?? null,
          category: place.primaryType ?? place.types?.[0] ?? 'destino',
          distanceKm: distanceKm == null ? null : Number(distanceKm.toFixed(2)),
          rating: place.rating ?? null,
          url: place.googleMapsUri ?? null,
          costStatus: 'unknown',
          source: 'Google Maps',
        };
      }).filter((place) => place.name).sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)).slice(0, 10);
    } catch {
      return [];
    }
  }

  router.get('/', (_request, response) => response.json({
    available: true,
    aiAvailable: available,
    credentialsConfigured: credentials.length,
    agents: agents.map(({ id, name, audience, kind, specialist, complexity, description, inputs, outputs }) => ({
      id, name, audience, kind, specialist, complexity, description, inputs, outputs, example: examples[id],
    })),
  }));

  router.get('/permissions', (request, response) => {
    response.json({ allowed: agents.filter((agent) => canRun(agent, request.user.role)).map(({ id }) => id) });
  });

  // ---- Bloque 3: Endpoints de Memoria Personal por Usuario ----
  router.get('/memory/settings', async (request, response) => {
    const settings = await getMemorySettings(database, request.user.id);
    return response.json({ settings });
  });

  router.put('/memory/settings', async (request, response) => {
    const { enabled, greetingEnabled, retentionDays } = request.body ?? {};
    if (enabled !== undefined && typeof enabled !== 'boolean') {
      return response.status(400).json({ error: 'El estado de memoria debe ser booleano.' });
    }
    if (greetingEnabled !== undefined && typeof greetingEnabled !== 'boolean') {
      return response.status(400).json({ error: 'El estado de saludo debe ser booleano.' });
    }
    if (retentionDays !== undefined && (!Number.isInteger(Number(retentionDays)) || Number(retentionDays) < 7 || Number(retentionDays) > 730)) {
      return response.status(400).json({ error: 'La retención debe estar entre 7 y 730 días.' });
    }
    const settings = await updateMemorySettings(database, request.user.id, { enabled, greetingEnabled, retentionDays });
    clearUserContextCache();
    return response.json({ settings });
  });

  router.get('/conversations', async (request, response) => {
    const agentId = typeof request.query.agent_id === 'string' ? request.query.agent_id.trim().slice(0, 40) : null;
    const limit = Math.min(50, Math.max(1, Number(request.query.limit) || 20));
    const { rows } = await database.query(
      `select id, agent_id, title, summary, context_ref, status, message_count, created_at, updated_at
       from rutea.agent_conversations
       where user_id = $1 and ($2::text is null or agent_id = $2)
       order by updated_at desc limit $3`,
      [request.user.id, agentId || null, limit],
    );
    return response.json({ conversations: rows });
  });

  router.get('/conversations/:convId', async (request, response) => {
    const { rows: [conv] } = await database.query(
      `select id, agent_id, title, summary, context_ref, status, message_count, created_at, updated_at
       from rutea.agent_conversations where id = $1 and user_id = $2`,
      [request.params.convId, request.user.id],
    );
    if (!conv) return response.status(404).json({ error: 'Conversación no encontrada.' });
    const { rows: messages } = await database.query(
      `select id, role, content, created_at, expires_at
       from rutea.agent_messages
       where conversation_id = $1 and user_id = $2 and expires_at > now()
       order by created_at asc`,
      [conv.id, request.user.id],
    );
    return response.json({ conversation: conv, messages });
  });

  router.delete('/conversations/:convId', async (request, response) => {
    const { rowCount } = await database.query(
      'delete from rutea.agent_conversations where id = $1 and user_id = $2',
      [request.params.convId, request.user.id],
    );
    if (!rowCount) return response.status(404).json({ error: 'Conversación no encontrada.' });
    return response.json({ deleted: true });
  });

  router.get('/memories', async (request, response) => {
    const { rows } = await database.query(
      `select id, kind, key, value, source_agent, confidence, pinned, last_used_at, created_at, updated_at
       from rutea.agent_memories
       where user_id = $1 and deleted_at is null
       order by pinned desc, updated_at desc`,
      [request.user.id],
    );
    return response.json({ memories: rows });
  });

  router.patch('/memories/:memId', async (request, response) => {
    const { value, pinned } = request.body ?? {};
    if (value !== undefined && (typeof value !== 'string' || value.trim().length < 2 || value.length > 240)) {
      return response.status(400).json({ error: 'El recuerdo debe tener entre 2 y 240 caracteres.' });
    }
    if (pinned !== undefined && typeof pinned !== 'boolean') {
      return response.status(400).json({ error: 'pinned debe ser booleano.' });
    }
    const { rows: [updated] } = await database.query(
      `update rutea.agent_memories
       set value = coalesce($3, value), pinned = coalesce($4, pinned), updated_at = now()
       where id = $1 and user_id = $2 and deleted_at is null
       returning id, kind, key, value, source_agent, confidence, pinned, updated_at`,
      [request.params.memId, request.user.id, value?.trim() ?? null, typeof pinned === 'boolean' ? pinned : null],
    );
    if (!updated) return response.status(404).json({ error: 'Recuerdo no encontrado.' });
    return response.json({ memory: updated });
  });

  router.delete('/memories/:memId', async (request, response) => {
    const { rowCount } = await database.query(
      'update rutea.agent_memories set deleted_at = now() where id = $1 and user_id = $2 and deleted_at is null',
      [request.params.memId, request.user.id],
    );
    if (!rowCount) return response.status(404).json({ error: 'Recuerdo no encontrado.' });
    return response.json({ deleted: true });
  });

  router.delete('/memories', async (request, response) => {
    const confirmed = request.query.confirm === 'true' || request.body?.confirm === true;
    if (!confirmed) {
      return response.status(400).json({ error: 'Confirma el borrado total de tu memoria.' });
    }
    await database.query('delete from rutea.agent_memories where user_id = $1', [request.user.id]);
    await database.query('delete from rutea.agent_conversations where user_id = $1', [request.user.id]);
    return response.json({ cleared: true });
  });

  router.get('/memory/export', async (request, response) => {
    const [settings, { rows: conversations }, { rows: messages }, { rows: memories }] = await Promise.all([
      getMemorySettings(database, request.user.id),
      database.query('select id, agent_id, title, summary, context_ref, status, message_count, created_at, updated_at from rutea.agent_conversations where user_id = $1 order by updated_at desc', [request.user.id]),
      database.query('select id, conversation_id, role, content, created_at, expires_at from rutea.agent_messages where user_id = $1 order by created_at desc', [request.user.id]),
      database.query('select id, kind, key, value, source_agent, confidence, pinned, last_used_at, created_at, updated_at from rutea.agent_memories where user_id = $1 and deleted_at is null order by updated_at desc', [request.user.id]),
    ]);
    response.set('Content-Disposition', 'attachment; filename="rutea-memoria-agentes.json"');
    return response.json({ exportedAt: new Date().toISOString(), settings, memories, conversations, messages });
  });

  async function buildCatalogContext(agentId, prompt, provinceSlug, sources, userLocation = null) {
    const province = provinceSlug ? await findProvince(database, provinceSlug) : null;
    if (provinceSlug && !province) throw Object.assign(new Error('Provincia inválida'), { httpStatus: 400 });
    const allProvincesMeta = await listProvinces(database);
    const allCantonsList = await listCantons(database);
    const cantons = new Map(allCantonsList.map(({ code, name }) => [code, name]));

    let regions = province ? [province] : await Promise.all(allProvincesMeta.map(({ slug }) => findProvince(database, slug)));
    const allPlaces = regions.flatMap((r) => (r?.places ?? []).map((p) => ({ ...p, province_slug: r.slug })));
    const locationIntent = detectLocationInPrompt(prompt, allProvincesMeta, allCantonsList, allPlaces, provinceSlug);

    if (!province && locationIntent.provinceSlug) {
      const matchedRegion = regions.find((r) => r?.slug === locationIntent.provinceSlug);
      if (matchedRegion) regions = [matchedRegion];
    }

    const terms = new Map();
    const words = prompt.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').match(/[a-z]{4,}/g) ?? [];
    const placeMatches = [];
    const termMatches = [];
    let regionSummary = regions.map((region) => {
      if (province || locationIntent.provinceSlug) sources.push({ label: `Información de ${region.name}`, url: region.source_url });
      region.glossary.forEach(({ slug, expression, usage_notes }) => {
        const term = { slug, expression, usage_notes };
        terms.set(slug, term);
        termMatches.push({ key: `glossary:${slug}`, type: 'glossary', content: `${expression}. ${usage_notes}`, term });
      });
      if (!(locationIntent.isGeneral && ['preguntale', 'explorador'].includes(agentId))) {
        for (const place of region.places) {
          const searchable = `${place.name} ${region.name} ${place.visit_notes} ${place.subtype ?? ''}`.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
          const explicitBonus = locationIntent.matchedPlaceSlugs.includes(place.slug) ? 50 : 0;
          placeMatches.push({
            key: `place:${place.slug}`,
            type: 'place',
            content: `${place.name}. ${region.name}. ${place.visit_notes}. ${place.subtype ?? ''}. ${place.category ?? ''}. ${place.accessibility_features?.join(' ') ?? ''}`,
            place,
            region: region.name,
            regionSlug: region.slug,
            score: explicitBonus + words.filter((word) => searchable.includes(word)).length,
            distanceKm: userLocation && place.latitude != null && place.longitude != null
              ? Math.hypot((Number(place.latitude) - userLocation.lat) * 111, (Number(place.longitude) - userLocation.lon) * 70)
              : null,
          });
        }
      }
      return { slug: region.slug, name: region.name, curiosity: region.curiosity };
    });

    let topPlaces = [];
    let selectedTerms;
    if (userLocation && !provinceSlug) {
      const nearest = placeMatches.filter((item) => item.distanceKm != null).sort((a, b) => a.distanceKm - b.distanceKm)[0];
      if (nearest) {
        const nearProvince = nearest.regionSlug;
        regions = regions.filter((region) => region.slug === nearProvince);
        regionSummary = regionSummary.filter((region) => region.slug === nearProvince);
        for (let index = placeMatches.length - 1; index >= 0; index -= 1) {
          if (placeMatches[index].regionSlug !== nearProvince || placeMatches[index].distanceKm > 15) placeMatches.splice(index, 1);
        }
      } else {
        placeMatches.length = 0;
      }
    }

    if (agentId === 'preguntale' && semanticCatalog && !userLocation) {
      if (placeMatches.length) topPlaces = await semanticCatalog.rankDocuments(prompt, placeMatches, 5);
      selectedTerms = (await semanticCatalog.rankDocuments(prompt, termMatches, 5)).map(({ term }) => term);
    } else {
      topPlaces = userLocation
        ? placeMatches.sort((left, right) => (left.distanceKm ?? Infinity) - (right.distanceKm ?? Infinity)).slice(0, 12)
        : placeMatches.sort((left, right) => right.score - left.score).slice(0, 12);
      selectedTerms = [...terms.values()].slice(0, 15);
    }
    const firstWithCoords = topPlaces.find(({ place }) => place.latitude != null && place.longitude != null)?.place;
    const places = topPlaces.map(({ place: { slug, name, visit_notes, category, subtype, vegan_menu, canton_code, links, cuisine_codes,
      vegetarian_options, accessibility_features, services: placeServices, evidence_kind }, region, distanceKm }) => {
      const link = links.find(({ kind }) => kind === 'official_site' || kind === 'source');
      if (link) sources.push({ label: name, url: link.url });
      return {
        slug,
        name,
        provincia: region,
        cercaDe: cantons.get(canton_code),
        canton_code,
        visit_notes,
        category,
        subtype,
        vegan_menu,
        cuisine_codes,
        vegetarian_options,
        accessibility_features,
        services: placeServices,
        evidence_kind,
        distanceKm: distanceKm == null ? null : Number(distanceKm.toFixed(1)),
      };
    });
    return {
      isGeneral: locationIntent.isGeneral,
      regions: locationIntent.isGeneral ? [] : regionSummary,
      places,
      glossary: selectedTerms,
      focusPoint: firstWithCoords ? { lat: Number(firstWithCoords.latitude), lon: Number(firstWithCoords.longitude) } : { lat: 9.9333, lon: -84.0833 },
    };
  }

  async function gatherSpecialistContext(agentId, { prompt, provinceSlug, cantonCode, userId, location }, sources) {
    const context = {};
    let weather;
    let isGeneral = false;
    const needsCatalog = ['preguntale', 'itinerario', 'accesibilidad', 'maleta', 'explorador', 'planificador', 'cultura', 'biodiversidad', 'sellos'].includes(agentId);
    let focusPoint = { lat: 9.9333, lon: -84.0833 };

    if (needsCatalog) {
      const cat = await buildCatalogContext(agentId, prompt, provinceSlug, sources, location);
      isGeneral = cat.isGeneral;
      if (cat.regions.length) context.regions = cat.regions;
      if (cat.places.length) context.places = cat.places;
      if (cat.glossary.length) context.glossary = cat.glossary;
      focusPoint = cat.focusPoint;
    }
    if (location) {
      focusPoint = location;
      context.ubicacionActual = 'Costa Rica, ubicación compartida por la persona para esta consulta';
    }

    if (isGeneral && agentId === 'preguntale') {
      const rate = await exchange?.get().catch(() => null);
      if (rate) {
        context.tipoCambioReferencia = rate;
        sources.push({ label: `Tipo de cambio de referencia (${rate.fecha})`, url: 'https://api.hacienda.go.cr/indicadores/tc/dolar' });
      }
      if (recope) {
        const fuel = await recope.getFuelPrices().catch(() => null);
        if (fuel) {
          context.combustiblesRecope = fuel;
          sources.push({ label: 'Precios oficiales RECOPE', url: fuel.sourceUrl });
        }
      }
      if (exploreData) {
        const year = new Date().getFullYear();
        const [holidayData, guide] = await Promise.all([
          exploreData.holidays(year).catch(() => ({ holidays: [] })),
          exploreData.destinationGuide('Costa Rica').catch(() => null),
        ]);
        if (holidayData.holidays?.length) {
          context.feriadosCostaRica = holidayData.holidays.slice(0, 8);
          sources.push({ label: 'Nager.Date — feriados de Costa Rica', url: 'https://date.nager.at/' });
        }
        if (guide?.extract) {
          context.guiaCostaRica = { title: guide.title, extract: guide.extract.slice(0, 1200), source: guide.url };
          sources.push({ label: `${guide.source} (CC BY-SA)`, url: guide.url });
        }
      }
      if (routing?.getSafetyInfo) {
        const safety = await routing.getSafetyInfo().catch(() => null);
        if (safety) {
          context.seguridadBomberos = { emergencia: safety.emergencyNumber, avisos: safety.bulletins?.slice(0, 2) };
          sources.push({ label: safety.source, url: safety.sourceUrl });
        }
      }
    }

    if (agentId === 'presupuesto' || agentId === 'planificador') {
      const rate = await exchange.get();
      context.tipoCambioReferencia = rate ?? 'Desconocido';
      if (rate) sources.push({ label: `Tipo de cambio de referencia (${rate.fecha})`, url: 'https://api.hacienda.go.cr/indicadores/tc/dolar' });
      if (recope) {
        const fuel = await recope.getFuelPrices().catch(() => null);
        context.combustiblesRecope = fuel ?? 'Desconocido';
        if (fuel) sources.push({ label: 'Precios oficiales RECOPE', url: fuel.sourceUrl });
      }
    }

    if (agentId === 'maleta' || agentId === 'planificador') {
      const fallbackCanton = context.places?.find((p) => Number.isInteger(Number(p.canton_code)))?.canton_code ?? null;
      const resolvedCanton = cantonCode != null ? Number(cantonCode) : (fallbackCanton != null ? Number(fallbackCanton) : null);
      if (location && forecastService.forCoordinates) {
        weather = await forecastService.forCoordinates(location.lat, location.lon);
        if (weather) sources.push({ label: 'Clima en tu ubicación actual — Open-Meteo', url: weather.source });
        if (forecastService.airQualityForCoordinates) {
          const air = await forecastService.airQualityForCoordinates(location.lat, location.lon, 2).catch(() => null);
          context.calidadAire = air ?? 'Desconocido';
        }
      }
      if (!weather && resolvedCanton != null && resolvedCanton >= 101) {
        weather = await forecastService.forCanton(resolvedCanton, 5);
        context.pronostico = weather ?? 'Desconocido';
        context.reglasEquipaje = weather ? packingRules(weather.days) : [];
        if (weather) sources.push({ label: 'Weather data by Open-Meteo.com', url: weather.source });
        if (forecastService.airQualityForCanton) {
          const air = await forecastService.airQualityForCanton(resolvedCanton, 2).catch(() => null);
          context.calidadAire = air ?? 'Desconocido';
        }
        if (elevation) {
          const highlandPlace = context.places?.find((place) => Number(place.canton_code) === resolvedCanton
            && place.latitude != null && place.longitude != null);
          if (highlandPlace) {
            const altitude = await elevation.lookup([{ lat: Number(highlandPlace.latitude), lon: Number(highlandPlace.longitude) }]).catch(() => null);
            context.altitudDestinoMsnm = altitude?.points?.[0]?.elevationMeters ?? null;
            if (altitude?.points?.[0]) sources.push({ label: 'Open-Elevation', url: altitude.source });
          }
        }
      }
      if (weather && location) {
        context.pronostico = weather;
        context.reglasEquipaje = packingRules(weather.days ?? []);
      }
    }

    if (['planificador', 'itinerario'].includes(agentId) && earthquakes) {
      const recent = await earthquakes.recent().catch(() => null);
      context.sismosRecientesCostaRica = recent?.earthquakes?.slice(0, 10) ?? [];
      if (recent?.earthquakes?.length) sources.push({ label: 'USGS Earthquake Hazards Program', url: recent.source });
    }

    if (exploreData && ['itinerario', 'planificador'].includes(agentId)) {
      const year = Number((prompt.match(/\b20\d{2}\b/) || [])[0] || new Date().getFullYear());
      const [holidayData, eventData] = await Promise.all([
        exploreData.holidays(year).catch(() => ({ holidays: [] })),
        exploreData.naturalEvents(30).catch(() => ({ events: [] })),
      ]);
      context.feriadosCostaRica = holidayData.holidays?.slice(0, 20) ?? [];
      context.eventosNaturalesInformativos = eventData.events?.slice(0, 10) ?? [];
      if (context.feriadosCostaRica.length) sources.push({ label: 'Nager.Date — feriados de Costa Rica', url: 'https://date.nager.at/' });
      if (context.eventosNaturalesInformativos.length) sources.push({ label: 'NASA EONET (información, no pronóstico)', url: 'https://eonet.gsfc.nasa.gov/' });
    }

    if (exploreData && agentId === 'preguntale') {
      const guide = await exploreData.destinationGuide(prompt).catch(() => null);
      if (guide?.extract) {
        context.guiaDestino = { title: guide.title, extract: guide.extract.slice(0, 1800), license: guide.attribution, source: guide.url };
        sources.push({ label: `${guide.source} (CC BY-SA)`, url: guide.url });
      }
    }

    if (exploreData && ['maleta', 'itinerario', 'planificador'].includes(agentId) && context.places?.some((p) => p.latitude && p.longitude)) {
      const place = context.places.find((p) => p.latitude && p.longitude);
      const solar = exploreData.sun({ lat: Number(place.latitude), lng: Number(place.longitude), date: new Date().toISOString().slice(0, 10) });
      context.luzSolarDestino = solar.status === 'active' ? { fecha: new Date().toISOString().slice(0, 10), amanecer: solar.sunrise, atardecer: solar.sunset, zonaHoraria: solar.timezone } : null;
    }

    if (['explorador', 'eventos', 'planificador'].includes(agentId)) {
      const gPlaces = location
        ? await lookupGooglePlacesNear(location, prompt.trim())
        : await lookupGooglePlacesContext(prompt.trim());
      if (gPlaces.length) {
        context.establecimientosGooglePlaces = gPlaces;
        sources.push({ label: 'Google Places', url: 'https://maps.google.com/' });
      }
    }

    if (['explorador', 'biodiversidad'].includes(agentId)) {
      if (geoExplore) {
        const geo = await geoExplore.discoverNearby({ lat: focusPoint.lat, lon: focusPoint.lon, query: prompt.slice(0, 60) }).catch(() => null);
        if (geo) {
          context.atractivosOpenTripMap = geo.opentripmap?.places?.slice(0, 6) ?? [];
          context.patrimonioWikidata = geo.wikidata?.slice(0, 6) ?? [];
          context.accesibilidadOverpass = geo.overpass?.slice(0, 6) ?? [];
          context.fotografiasFlickr = geo.flickr?.photos?.slice(0, 4) ?? [];
          if (geo.opentripmap?.places?.length) sources.push({ label: 'OpenTripMap', url: 'https://opentripmap.com/' });
          if (geo.wikidata?.length) sources.push({ label: 'Wikidata', url: 'https://www.wikidata.org/' });
          if (geo.overpass?.length) sources.push({ label: 'OpenStreetMap / Overpass', url: 'https://www.openstreetmap.org/' });
          if (geo.flickr?.photos?.length) sources.push({ label: 'Flickr Creative Commons', url: 'https://www.flickr.com/' });
        }
      }
      if (biodiversity && (agentId === 'biodiversidad' || /\b(naturaleza|biodiversidad|ave|pajaro|flora|fauna|especie|parque|bosque|volcan)\b/i.test(prompt))) {
        const bio = await biodiversity.explore({ lat: focusPoint.lat, lon: focusPoint.lon }).catch(() => null);
        if (bio) {
          context.biodiversidad = {
            inaturalist: bio.inaturalist?.slice(0, 5) ?? [],
            ebird: bio.ebird?.birds?.slice(0, 5) ?? [],
            gbifTotalArea: bio.gbif?.totalInArea ?? 0,
            gbifRecords: bio.gbif?.records?.slice(0, 5) ?? [],
          };
          sources.push({ label: 'iNaturalist Costa Rica', url: 'https://www.inaturalist.org/' });
          if (bio.gbif?.records?.length) sources.push({ label: 'GBIF Costa Rica', url: 'https://www.gbif.org/' });
          if (bio.ebird?.birds?.length) sources.push({ label: 'eBird Costa Rica', url: 'https://ebird.org/' });
          if (exploreData) {
            const names = [...new Set([...(bio.inaturalist || []).map((r) => r.scientificName), ...(bio.ebird?.birds || []).map((r) => r.scientificName), ...(bio.gbif?.records || []).map((r) => r.scientificName)].filter((name) => typeof name === 'string' && name.trim().split(/\s+/).length === 2))].slice(0, 3);
            const enrichment = await Promise.all(names.map(async (name) => {
              const [conservation, sounds] = await Promise.all([exploreData.conservationStatus(name).catch(() => null), exploreData.birdSounds(name).catch(() => null)]);
              return { scientificName: name, conservation, recordings: sounds?.recordings || [] };
            }));
            context.estadoConservacionYCantos = enrichment;
            if (enrichment.some((item) => item.conservation?.status === 'active')) sources.push({ label: 'IUCN Red List', url: 'https://www.iucnredlist.org/' });
            if (enrichment.some((item) => item.recordings.length)) sources.push({ label: 'Xeno-canto', url: 'https://xeno-canto.org/' });
          }
        }
      }
    }

    if (agentId === 'eventos') {
      if (events) {
        const agenda = await events.listEvents({ province: provinceSlug || undefined, canton: cantonCode || undefined }).catch(() => ({ events: [] }));
        context.agendaEventos = agenda.events.slice(0, 12);
        sources.push({ label: 'Agenda Cultural MCJ', url: 'https://agenda.mcj.go.cr/listado-eventos' });
      }
    }

    if (agentId === 'planificador' || agentId === 'itinerario') {
      if (routing && context.places?.length >= 2) {
        const withCoords = context.places.filter((p) => p.latitude != null && p.longitude != null).slice(0, 3);
        if (withCoords.length >= 2) {
          const route = await routing.calculateRoute(withCoords.map((p) => ({ lat: Number(p.latitude), lon: Number(p.longitude) }))).catch(() => null);
          if (route) {
            context.rutaEstimada = { provider: route.provider, distanceKm: route.distanceKm, durationMinutes: route.durationMinutes, isEstimate: route.isEstimate };
            if (route.sourceUrl) sources.push({ label: route.provider, url: route.sourceUrl });
          }
        }
        const safety = await routing.getSafetyInfo().catch(() => null);
        if (safety) {
          context.seguridadBomberos = { emergencia: safety.emergencyNumber, avisos: safety.bulletins.slice(0, 3) };
          sources.push({ label: safety.source, url: safety.sourceUrl });
        }
      }
    }

    if (agentId === 'recuerdos') {
      const passport = await getPassport(database, userId);
      context.visits = passport.visits.slice(0, 15).map(({ place_slug, province_slug, visited_on }) => ({ place_slug, province_slug, visited_on }));
    }

    return { context: sanitizeContext(context), weather, isGeneral };
  }

  async function generateWithResponseGuard(agent, promptText, context, options = {}, { isGeneral = false } = {}) {
    let result = await generateDetailed(gemini, agent, promptText, context, database, options);
    let guardEvent = null;
    if (!['moderacion', 'privacidad'].includes(agent.id) && hasForbiddenPhrases(result.answer)) {
      guardEvent = 'guard:retried';
      const retried = await generateDetailed(gemini, agent, promptText, context, database, {
        ...options,
        reinforced: true,
      }).catch(() => null);
      if (retried && !hasForbiddenPhrases(retried.answer)) {
        result = retried;
      } else {
        guardEvent = 'guard:stripped';
        const baseAnswer = retried?.answer ?? result.answer;
        result = { ...(retried || result), answer: stripForbiddenParagraphs(baseAnswer, { isGeneral }) };
      }
    }
    return { result, guardEvent };
  }

  async function logRun({ userId, agentSlug, specialistSlug, purpose, result, failure, durationMs }) {
    await database.query(
      `insert into rutea.ai_agent_runs (user_id, agent_slug, specialist_slug, purpose, model_used, prompt_tokens, output_tokens, error_code, status, duration_ms)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        userId,
        agentSlug,
        specialistSlug,
        purpose,
        result?.model ?? null,
        result?.usage?.promptTokens ?? null,
        result?.usage?.outputTokens ?? null,
        failure ? String(failure.status ?? failure.code ?? failure.name ?? 'error') : null,
        failure ? 'error' : 'ok',
        durationMs,
      ],
    ).catch(async () => {
      // Compatibility fallback if running against pre-v2 schema in legacy unit tests.
      await database.query(
        'insert into rutea.ai_agent_runs (user_id, agent_slug, status, duration_ms) values ($1, $2, $3, $4)',
        [userId, agentSlug, failure ? 'error' : 'ok', durationMs],
      ).catch(() => {});
    });
  }

  // Saludo del agente: cálido, con la hora y el nombre de pila. Solo recuerda si la memoria está activa.
  router.get('/greeting', rateLimit({ windowMs: 60000, limit: 60,
    message: { error: 'Demasiados saludos seguidos. Intenta en un minuto.' } }), async (request, response) => {
    const agentId = typeof request.query.agent === 'string' ? request.query.agent : '';
    if (!PROFILES[agentId]) return response.status(404).json({ error: 'Agente no encontrado' });
    const ctx = await buildUserContext(database, request.user.id, { now: Date.now() });
    return response.json(buildGreeting(agentId, ctx));
  });

  // Sugerencias proactivas: sin llamadas al modelo. Va antes de '/:id' para no confundirse con un agente.
  router.post('/proactive', rateLimit({ windowMs: 60000, limit: 30,
    message: { error: 'Demasiadas sugerencias seguidas. Intenta en un minuto.' } }), async (request, response) => {
    if (!PROACTIVE_ROLES.includes(request.user.role)) return response.json({ insight: null, personalized: false });
    const input = sanitizeProactiveInput(request.body);
    if (!input) return response.status(400).json({ error: 'Pantalla o contexto de sugerencia inválido.' });

    // Las preferencias solo se leen si la persona activó la memoria.
    const settings = await getMemorySettings(database, request.user.id).catch(() => null);
    let prefs = null;
    if (settings?.agent_memory_enabled === true) {
      const { rows: [row] } = await database.query(
        'select interests, travel_style, accessibility_needs from rutea.user_preferences where user_id = $1',
        [request.user.id],
      ).catch(() => ({ rows: [] }));
      prefs = row ?? null;
    }
    const now = Date.now();
    // Superficies de servidor: los agentes leen la capa de contexto con los datos de la persona.
    // 'viaje' combina al Planificador de servidor con las reglas de la pantalla.
    const serverSurface = SERVER_SURFACES.includes(input.surface);
    let candidates = [];
    if (serverSurface) {
      candidates = await serverSurfaceInsights(input.surface, {
        database,
        userId: request.user.id,
        agentId: input.agentId,
        role: request.user.role,
        biodiversity: services.biodiversity ?? null,
        now,
      });
    }
    if (!serverSurface || input.surface === 'viaje' || input.surface === 'agente') {
      candidates = candidates.concat(clientCandidates(input, prefs, now));
    }

    const feedback = await loadFeedback(database, request.user.id);
    const [top] = decide(candidates, {
      dismissed: [...input.dismissed, ...feedback.dismissedIds],
      suppressedAgents: feedback.suppressedAgents,
      limit: 1,
    });
    return response.json({ insight: top ?? null, personalized: Boolean(prefs) });
  });

  // Estado de cada agente para el panel de Agentes: qué cubre y qué descubrió por última vez.
  router.get('/status', async (request, response) => {
    if (!PROACTIVE_ROLES.includes(request.user.role)) return response.json({ agents: [], suppressedAgents: [] });
    const feedback = await loadFeedback(database, request.user.id);
    return response.json({ agents: agentStatus(request.user.id), suppressedAgents: feedback.suppressedAgents });
  });

  // «No me interesa»: se guarda para no repetir el insight y para silenciar al agente si se repite.
  router.post('/proactive/dismiss', rateLimit({ windowMs: 60000, limit: 60,
    message: { error: 'Demasiados rechazos seguidos. Intenta en un minuto.' } }), async (request, response) => {
    const id = typeof request.body?.id === 'string' ? request.body.id.trim().slice(0, 120) : '';
    const agenteId = typeof request.body?.agenteId === 'string' ? request.body.agenteId.trim().slice(0, 40) : '';
    if (!id || !agenteId) return response.status(400).json({ error: 'Falta el insight a descartar.' });
    await recordDismissal(database, request.user.id, { id, agenteId }).catch(() => {});
    return response.json({ ok: true });
  });

  router.post('/:id', rateLimit({ windowMs: 60000, limit: 8,
    message: { error: 'Espera un minuto antes de realizar más consultas.' } }), async (request, response) => {
    const agent = agents.find((item) => item.id === request.params.id);
    if (!agent) return response.status(404).json({ error: 'Agente no encontrado' });
    if (!canRun(agent, request.user.role)) return response.status(403).json({ error: 'Tu rol no tiene acceso a este agente' });

    const { prompt, provinceSlug, cantonCode, conversation_id: conversationId, context_ref: contextRef } = request.body ?? {};
    if (typeof prompt !== 'string' || prompt.trim().length < 5 || prompt.length > 2500
      || (provinceSlug != null && (typeof provinceSlug !== 'string' || !/^[a-z-]{1,30}$/.test(provinceSlug)))) {
      return response.status(400).json({ error: 'Escribe una consulta de 5 a 2500 caracteres y elige una provincia válida' });
    }
    if (cantonCode != null && !/^[0-9]{3}$/.test(String(cantonCode))) {
      return response.status(400).json({ error: 'Cantón inválido.' });
    }

    const sources = [];
    const providerPrompt = ['privacidad', 'moderacion'].includes(agent.id) ? minimizeSensitiveText(prompt.trim()) : prompt.trim();
    const dedupeSources = (items) => {
      const seen = new Set();
      return items.filter((s) => {
        const k = `${s.label}::${s.url}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    };

    try {
      if (agent.id === 'orquestador') {
        const surfaceContext = safeAgentSurfaceContext(contextRef);
        const currentLocation = surfaceContext.ubicacionActual;
        delete surfaceContext.ubicacionActual;
        const selectedSlugs = routeIntent(prompt);
        const specialistsUsed = [];
        let weatherResult = null;
        const specialistReports = [];

        for (const specSlug of selectedSlugs) {
          const specAgent = agents.find((a) => a.id === specSlug);
          if (!specAgent) continue;
          const startedSpec = Date.now();
          const { context, weather } = await gatherSpecialistContext(specSlug, {
            prompt, provinceSlug, cantonCode, userId: request.user.id, location: currentLocation,
          }, sources);
          if (weather) weatherResult = weather;
          let specRes;
          let specErr;
          try {
            specRes = await generateDetailed(gemini, specAgent, providerPrompt, { ...context, ...surfaceContext }, database, { specialistSlug: specSlug });
            specialistReports.push({ specialist: specSlug, name: specAgent.name, model: specRes.model, summary: specRes.answer });
            specialistsUsed.push(specSlug);
          } catch (error) {
            specErr = error;
          }
          await logRun({
            userId: request.user.id,
            agentSlug: specSlug,
            specialistSlug: specSlug,
            purpose: `orchestrated:${specSlug}`,
            result: specRes,
            failure: specErr,
            durationMs: Date.now() - startedSpec,
          });
          if (specErr && selectedSlugs.length === 1) throw specErr;
        }

        if (!specialistReports.length) {
          return response.status(502).json({ error: 'Los especialistas no pudieron responder en este momento.' });
        }

        if (specialistReports.length === 1) {
          return response.json({
            answer: specialistReports[0].summary,
            sources: dedupeSources(sources),
            weather: weatherResult,
            orchestration: { routedTo: specialistsUsed, model: specialistReports[0].model },
          });
        }

        const startedOrch = Date.now();
        let orchRes;
        let orchErr;
        try {
          orchRes = await generateDetailed(gemini, agent, prompt.trim(), { reportesEspecialistas: specialistReports }, database, { specialistSlug: 'orquestador' });
        } catch (error) {
          orchErr = error;
        }
        await logRun({
          userId: request.user.id,
          agentSlug: 'orquestador',
          specialistSlug: 'orquestador',
          purpose: `synthesize:${specialistsUsed.join('+')}`,
          result: orchRes,
          failure: orchErr,
          durationMs: Date.now() - startedOrch,
        });
        if (orchErr) throw orchErr;
        return response.json({
          answer: orchRes.answer,
          sources: dedupeSources(sources),
          weather: weatherResult,
          orchestration: { routedTo: specialistsUsed, model: orchRes.model },
        });
      }

      const safeSurfaceContext = safeAgentSurfaceContext(contextRef);
      const currentLocation = safeSurfaceContext.ubicacionActual;
      delete safeSurfaceContext.ubicacionActual;
      const [{ context, weather, isGeneral }, memoryState] = await Promise.all([
        gatherSpecialistContext(agent.id, {
          prompt, provinceSlug, cantonCode, userId: request.user.id,
          location: currentLocation,
        }, sources),
        loadMemoryContext(database, {
          userId: request.user.id,
          agentId: agent.id,
          prompt: providerPrompt,
          conversationId: conversationId || null,
          contextRef: contextRef || null,
        }),
      ]);
      const agentContext = { ...context, ...safeSurfaceContext };
      const started = Date.now();
      let res;
      let guardEvent = null;
      let failure;
      try {
        const guarded = await generateWithResponseGuard(
          agent,
          providerPrompt,
          agentContext,
          { specialistSlug: agent.specialist, memoryBlock: memoryState.memoryBlock },
          { isGeneral },
        );
        res = guarded.result;
        guardEvent = guarded.guardEvent;
      } catch (error) {
        failure = error;
      }
      await logRun({
        userId: request.user.id,
        agentSlug: agent.id,
        specialistSlug: agent.specialist,
        purpose: `${agent.kind === 'specialist' ? `specialist:${agent.id}` : `registered:${agent.id}`}${guardEvent ? `|${guardEvent}` : ''}`,
        result: res,
        failure,
        durationMs: Date.now() - started,
      });
      if (failure?.name === 'TimeoutError') return response.status(504).json({
        error: 'Gemini tardó demasiado en responder. Intenta de nuevo.',
      });
      if (failure) return response.status(failure.status === 429 ? 429 : 502).json({
        error: failure.status === 429 ? 'Gemini alcanzó su cuota. Intenta más tarde.' : 'Gemini no pudo responder. Intenta de nuevo.',
      });

      let savedConvId = conversationId || null;
      if (memoryState.enabled) {
        const persistedContextRef = contextRef && typeof contextRef === 'object'
          ? { ...contextRef } : (provinceSlug ? { provinceSlug } : {});
        delete persistedContextRef.ubicacionActual;
        delete persistedContextRef.location;
        const persisted = await persistTurnAndExtract(database, {
          userId: request.user.id,
          agentId: agent.id,
          conversationId: savedConvId,
          prompt: providerPrompt,
          answer: res.answer,
          contextRef: persistedContextRef,
          retentionDays: memoryState.settings?.agent_history_retention_days || 180,
        }).catch(() => ({ conversationId: savedConvId }));
        savedConvId = persisted.conversationId || savedConvId;
      }

      return response.json({
        answer: res.answer,
        sources: dedupeSources(sources),
        weather,
        conversation_id: savedConvId,
        memoryConsentNeeded: memoryState.needsConsent,
        usedMemories: memoryState.usedMemories,
        resumableConversation: memoryState.resumableConversation,
        ...(isGeneral && {
          suggestions: ['Playa', 'Volcanes y naturaleza', 'Cultura y ciudad'],
          provinceSelector: true,
        }),
        ...((agent.id === 'itinerario' || agent.id === 'planificador') && Array.isArray(context.places) && context.places.length > 0 && {
          itineraryDraft: {
            title: `Ruta sugerida: ${agentContext.regions?.[0]?.name || 'Costa Rica'}`,
            provinceSlug: provinceSlug || agentContext.regions?.[0]?.slug || null,
            days: Math.max(1, Math.min(7, Number((prompt.match(/(\d+)\s*d[ií]as?/i) || [])[1]) || 2)),
            stops: agentContext.places.filter((place) => place.slug).slice(0, 8).map((place, index) => ({
              slug: place.slug,
              name: place.name,
              category: place.category,
              province: place.provincia,
              dayNumber: Math.floor(index / 2) + 1,
              plannedTime: index % 2 ? '13:30' : '09:00',
            })),
          },
        }),
        meta: { model: res.model, specialist: agent.specialist },
      });
    } catch (error) {
      if (error.httpStatus === 400) return response.status(400).json({ error: error.message });
      if (error.name === 'TimeoutError') return response.status(504).json({ error: 'Gemini tardó demasiado en responder. Intenta de nuevo.' });
      return response.status(error.status === 429 ? 429 : 502).json({
        error: error.status === 429 ? 'Gemini alcanzó su cuota. Intenta más tarde.' : 'No se pudo completar la consulta del agente.',
      });
    }
  });

  return router;
}

module.exports = { createAgentsRouter };
