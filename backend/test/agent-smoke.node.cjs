const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const { test } = require('node:test');
const { createAgentsRouter } = require('../src/routes/agents.routes');
const { agents, canRun } = require('../src/services/agents');

test('todos los agentes accesibles responden con sus servicios conectados', async () => {
  const nativeFetch = global.fetch;
  global.fetch = async (url, options) => {
    if (String(url).startsWith('http://127.0.0.1:')) return nativeFetch(url, options);
    if (String(url).includes('places.googleapis.com')) {
      return { ok: true, status: 200, json: async () => ({ places: [] }) };
    }
    if (String(url).includes('generativelanguage.googleapis.com')) {
      return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'Prueba de respuesta del agente. Confirma los detalles con la fuente oficial antes de viajar.' }] } }] }) };
    }
    throw new Error(`Unexpected external request: ${url}`);
  };
  const database = { async query(sql) {
    if (String(sql).includes('from rutea.passport_visits where user_id = $1')) {
      return { rows: [{ progress: { places: 0, cantons: 0, provinces: 0 }, visits: [], stamps: [], badges: [] }] };
    }
    return { rows: [] };
  } };
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use((req, _res, next) => { req.user = { id: 'agent-smoke-user', role: 'admin' }; next(); });
  app.use('/api/agents', createAgentsRouter(database,
    { key: 'test-gemini-key', model: 'gemini-2.5-flash' },
    { get: async () => ({ fecha: '2026-12-15', venta: 520, compra: 510 }) },
    { forCanton: async () => null, airQualityForCanton: async () => null },
    {
      googlePlacesKey: 'test-places-key',
      recope: { getFuelPrices: async () => null },
      events: { listEvents: async () => ({ events: [] }) },
      biodiversity: { explore: async () => ({ inaturalist: [], ebird: { birds: [] }, gbif: { records: [] } }) },
      geoExplore: { discoverNearby: async () => ({ opentripmap: { places: [] }, wikidata: [], overpass: [], flickr: { photos: [] } }) },
      routing: { calculateRoute: async () => null, getSafetyInfo: async () => null },
      elevation: { lookup: async () => null },
      earthquakes: { recent: async () => ({ earthquakes: [] }) },
      exploreData: {
        holidays: async () => ({ holidays: [] }), destinationGuide: async () => null,
        naturalEvents: async () => ({ events: [] }), sun: async () => ({ status: 'inactive' }),
        conservationStatus: async () => null, birdSounds: async () => ({ recordings: [] }),
      },
    },
  ));
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address();
    const allowed = agents.filter((agent) => canRun(agent, 'admin'));
    const outcomes = [];
    for (const [index, agent] of allowed.entries()) {
      const response = await nativeFetch(`http://127.0.0.1:${port}/api/agents/${agent.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `192.0.2.${index + 1}` },
        body: JSON.stringify({
          prompt: 'Ayúdame a explorar Costa Rica y dime una recomendación útil.',
          context_ref: { ubicacionActual: { lat: 9.91, lon: -84.04 } },
        }),
      });
      const payload = await response.json();
      outcomes.push({ id: agent.id, status: response.status, error: payload.error });
    }
    assert.deepEqual(outcomes.filter((outcome) => outcome.status !== 200), [], JSON.stringify(outcomes));
  } finally {
    await new Promise((resolve) => server.close(resolve));
    global.fetch = nativeFetch;
  }
});
