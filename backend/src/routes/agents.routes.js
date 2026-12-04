const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { agents, examples, canRun, routeIntent, generateDetailed } = require('../services/agents');
const { loadGeminiCredentials } = require('../services/geminiService');
const { packingRules } = require('../services/weatherService');
const { findProvince, listProvinces, listCantons } = require('../repositories/catalog.repository');
const { getPassport } = require('../repositories/passport.repository');
const { requestGoogle } = require('./google-places.routes');
const { minimizeSensitiveText } = require('../services/agents/privacy');

function createAgentsRouter(database, gemini, exchange, forecastService, services = {}) {
  const router = Router();
  const credentials = loadGeminiCredentials(gemini);
  const available = Boolean(credentials.length || (gemini?.key && gemini?.model));
  const { recope, events, biodiversity, geoExplore, routing, googlePlacesKey, elevation, earthquakes, semanticCatalog, exploreData } = services;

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

  router.get('/', (_request, response) => response.json({
    available,
    credentialsConfigured: credentials.length,
    agents: agents.map(({ id, name, audience, kind, specialist, complexity, description, inputs, outputs }) => ({
      id, name, audience, kind, specialist, complexity, description, inputs, outputs, example: examples[id],
    })),
  }));

  router.get('/permissions', (request, response) => {
    response.json({ allowed: agents.filter((agent) => canRun(agent, request.user.role)).map(({ id }) => id) });
  });

  async function buildCatalogContext(agentId, prompt, provinceSlug, sources) {
    const province = provinceSlug ? await findProvince(database, provinceSlug) : null;
    if (provinceSlug && !province) throw Object.assign(new Error('Provincia inválida'), { httpStatus: 400 });
    const regions = province ? [province] : await Promise.all((await listProvinces(database))
      .map(({ slug }) => findProvince(database, slug)));
    const cantons = new Map((await listCantons(database)).map(({ code, name }) => [code, name]));
    const terms = new Map();
    const words = prompt.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').match(/[a-z]{4,}/g) ?? [];
    const placeMatches = [];
    const termMatches = [];
    const regionSummary = regions.map((region) => {
      if (province) sources.push({ label: `Información de ${region.name}`, url: region.source_url });
      region.glossary.forEach(({ slug, expression, usage_notes }) => {
        const term = { slug, expression, usage_notes };
        terms.set(slug, term);
        termMatches.push({ key: `glossary:${slug}`, type: 'glossary', content: `${expression}. ${usage_notes}`, term });
      });
      for (const place of region.places) {
        const searchable = `${place.name} ${region.name} ${place.visit_notes} ${place.subtype ?? ''}`.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
        placeMatches.push({ key: `place:${place.slug}`, type: 'place', content: `${place.name}. ${region.name}. ${place.visit_notes}. ${place.subtype ?? ''}. ${place.category ?? ''}. ${place.accessibility_features?.join(' ') ?? ''}`, place, region: region.name, score: words.filter((word) => searchable.includes(word)).length });
      }
      return { name: region.name, curiosity: region.curiosity };
    });
    let topPlaces;
    let selectedTerms;
    if (agentId === 'preguntale' && semanticCatalog) {
      topPlaces = await semanticCatalog.rankDocuments(prompt, placeMatches, 5);
      selectedTerms = (await semanticCatalog.rankDocuments(prompt, termMatches, 5)).map(({ term }) => term);
    } else {
      topPlaces = placeMatches.sort((left, right) => right.score - left.score).slice(0, 12);
      selectedTerms = [...terms.values()].slice(0, 15);
    }
    const firstWithCoords = topPlaces.find(({ place }) => place.latitude != null && place.longitude != null)?.place;
    const places = topPlaces.map(({ place: { slug, name, visit_notes, category, subtype, vegan_menu, canton_code, links, cuisine_codes,
      vegetarian_options, accessibility_features, services: placeServices, latitude, longitude, evidence_kind }, region }) => {
      const link = links.find(({ kind }) => kind === 'official_site' || kind === 'source');
      if (link) sources.push({ label: name, url: link.url });
      return { slug, name, province: region, canton: cantons.get(canton_code), canton_code, visit_notes, category, subtype, vegan_menu,
        cuisine_codes, vegetarian_options, accessibility_features, services: placeServices, latitude, longitude, evidence_kind };
    });
    return {
      regions: regionSummary,
      places,
      glossary: selectedTerms,
      focusPoint: firstWithCoords ? { lat: Number(firstWithCoords.latitude), lon: Number(firstWithCoords.longitude) } : { lat: 9.9333, lon: -84.0833 },
    };
  }

  async function gatherSpecialistContext(agentId, { prompt, provinceSlug, cantonCode, userId }, sources) {
    const context = {};
    let weather;
    const needsCatalog = ['preguntale', 'itinerario', 'accesibilidad', 'maleta', 'explorador', 'planificador'].includes(agentId);
    let focusPoint = { lat: 9.9333, lon: -84.0833 };

    if (needsCatalog) {
      const cat = await buildCatalogContext(agentId, prompt, provinceSlug, sources);
      context.regions = cat.regions;
      context.places = cat.places;
      context.glossary = cat.glossary;
      focusPoint = cat.focusPoint;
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
      if (resolvedCanton != null && resolvedCanton >= 101) {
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
      const gPlaces = await lookupGooglePlacesContext(prompt.trim());
      if (gPlaces.length) {
        context.establecimientosGooglePlaces = gPlaces;
        sources.push({ label: 'Google Places', url: 'https://maps.google.com/' });
      }
    }

    if (agentId === 'explorador') {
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
      if (biodiversity && /\b(naturaleza|biodiversidad|ave|pajaro|flora|fauna|especie|parque|bosque|volcan)\b/i.test(prompt)) {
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

    return { context, weather };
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

  router.post('/:id', rateLimit({ windowMs: 60000, limit: 8,
    message: { error: 'Espera un minuto antes de realizar más consultas.' } }), async (request, response) => {
    const agent = agents.find((item) => item.id === request.params.id);
    if (!agent) return response.status(404).json({ error: 'Agente no encontrado' });
    if (!canRun(agent, request.user.role)) return response.status(403).json({ error: 'Tu rol no tiene acceso a este agente' });
    if (!available) return response.status(503).json({ error: 'Configura la llave y el modelo de Gemini en el backend' });

    const { prompt, provinceSlug, cantonCode } = request.body ?? {};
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
        const selectedSlugs = routeIntent(prompt);
        const specialistsUsed = [];
        let weatherResult = null;
        const specialistReports = [];

        for (const specSlug of selectedSlugs) {
          const specAgent = agents.find((a) => a.id === specSlug);
          if (!specAgent) continue;
          const startedSpec = Date.now();
          const { context, weather } = await gatherSpecialistContext(specSlug, {
            prompt, provinceSlug, cantonCode, userId: request.user.id,
          }, sources);
          if (weather) weatherResult = weather;
          let specRes;
          let specErr;
          try {
          specRes = await generateDetailed(gemini, specAgent, providerPrompt, context, database, { specialistSlug: specSlug });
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

      const { context, weather } = await gatherSpecialistContext(agent.id, {
        prompt, provinceSlug, cantonCode, userId: request.user.id,
      }, sources);
      const started = Date.now();
      let res;
      let failure;
      try {
        res = await generateDetailed(gemini, agent, providerPrompt, context, database, { specialistSlug: agent.specialist });
      } catch (error) {
        failure = error;
      }
      await logRun({
        userId: request.user.id,
        agentSlug: agent.id,
        specialistSlug: agent.specialist,
        purpose: agent.kind === 'specialist' ? `specialist:${agent.id}` : `registered:${agent.id}`,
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
      return response.json({
        answer: res.answer,
        sources: dedupeSources(sources),
        weather,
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
