const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const { test } = require('node:test');
const { createAgentsRouter } = require('../src/routes/agents.routes');

test('Explorador usa la ubicación validada para consultar Google Places cercano', async () => {
  const nativeFetch = global.fetch;
  let placesRequest;
  let generatedContext;
  let weatherCoordinates;
  global.fetch = async (url, options) => {
    if (String(url).startsWith('http://127.0.0.1:')) return nativeFetch(url, options);
    if (String(url).includes('places.googleapis.com')) {
      placesRequest = JSON.parse(options.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({ places: [{
          displayName: { text: 'Punto Café de prueba' },
          formattedAddress: 'San José, Costa Rica',
          location: { latitude: 9.91, longitude: -84.04 },
          primaryType: 'cafe',
          types: ['cafe'],
          rating: 4.7,
          googleMapsUri: 'https://maps.google.com/?q=punto-cafe-prueba',
        }] }),
      };
    }
    if (String(url).includes('generativelanguage.googleapis.com')) {
      generatedContext = JSON.parse(options.body).contents[0].parts[0].text;
      return {
        ok: true,
        status: 200,
        json: async () => ({ candidates: [{ content: { parts: [{ text: 'Punto Café está muy cerca de tu ubicación. Confirma su horario antes de ir.' }] } }] }),
      };
    }
    throw new Error(`Unexpected external request: ${url}`);
  };

  const database = { async query(sql) {
    if (String(sql).includes('insert into rutea.agent_conversations')) return { rows: [{ id: 'conversation-test' }] };
    return { rows: [] };
  } };
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.user = { id: 'location-test-user', role: 'traveler' }; next(); });
  app.use('/api/agents', createAgentsRouter(database,
    { key: 'test-gemini-key', model: 'gemini-2.5-flash' },
    { get: async () => null },
    {
      forCanton: async () => null,
      forCoordinates: async (lat, lon) => {
        weatherCoordinates = { lat, lon };
        return { place: 'tu ubicación actual', source: 'https://open-meteo.com/en/docs', current: { temperatureCelsius: 24 }, days: [{ rainProbability: 80, minCelsius: 20, maxCelsius: 28 }] };
      },
    },
    { googlePlacesKey: 'test-places-key' },
  ));

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address();
    const response = await nativeFetch(`http://127.0.0.1:${port}/api/agents/explorador`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Quiero comer algo cerca de donde estoy.',
        context_ref: { ubicacionActual: { lat: 9.91, lon: -84.04 } },
      }),
    });
    const payload = await response.json();
    assert.equal(response.status, 200, JSON.stringify(payload));
    assert.equal(placesRequest.locationRestriction.circle.center.latitude, 9.91);
    assert.equal(placesRequest.locationRestriction.circle.center.longitude, -84.04);
    assert.deepEqual(placesRequest.includedTypes, ['restaurant', 'cafe', 'bakery']);
    assert.match(generatedContext, /Punto Café de prueba/);
    assert.match(payload.answer, /Punto Café/);
    assert.doesNotMatch(generatedContext, /"lat"\s*:/);
    const packingResponse = await nativeFetch(`http://127.0.0.1:${port}/api/agents/maleta`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: '¿Qué debo llevar hoy según el clima donde estoy?', context_ref: { ubicacionActual: { lat: 9.91, lon: -84.04 } } }),
    });
    assert.equal(packingResponse.status, 200);
    assert.deepEqual(weatherCoordinates, { lat: 9.91, lon: -84.04 });
    assert.match(generatedContext, /24/);
    assert.match(generatedContext, /impermeable/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    global.fetch = nativeFetch;
  }
});
