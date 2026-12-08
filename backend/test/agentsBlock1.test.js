const http = require('node:http');
const express = require('express');
const { createAgentsRouter } = require('../src/routes/agents.routes');
const { sanitizeContext, GENERAL_INVITATION, FORBIDDEN_PHRASES_RE } = require('../src/services/agents/responseGuard');

function createMockDb() {
  const runs = [];
  const provinces = [
    {
      slug: 'cartago',
      name: 'Cartago',
      curiosity: 'Antigua capital',
      source_url: 'https://rutea.cr/cartago',
      glossary: [{ slug: 'pura-vida', expression: 'Pura vida', usage_notes: 'Saludo tico' }],
      places: [
        {
          slug: 'monumento-guayabo',
          name: 'Monumento Nacional Guayabo',
          visit_notes: 'Calzadas arqueológicas (Estimación verificada por OSM) Osm-node-12345',
          category: 'culture',
          subtype: 'arqueologia',
          vegan_menu: null,
          canton_code: 305,
          links: [],
          cuisine_codes: [],
          vegetarian_options: null,
          accessibility_features: [],
          services: [],
          latitude: 9.9722,
          longitude: -83.6914,
          evidence_kind: 'editorial',
        },
      ],
    },
    {
      slug: 'limon',
      name: 'Limón',
      curiosity: 'Costa Caribe',
      source_url: 'https://rutea.cr/limon',
      glossary: [],
      places: [
        {
          slug: 'parque-cahuita',
          name: 'Parque Nacional Cahuita',
          visit_notes: 'Sendero costero',
          category: 'nature',
          subtype: 'parque',
          vegan_menu: null,
          canton_code: 704,
          links: [],
          cuisine_codes: [],
          vegetarian_options: null,
          accessibility_features: [],
          services: [],
          latitude: 9.7386,
          longitude: -82.8403,
          evidence_kind: 'editorial',
        },
      ],
    },
  ];

  return {
    runs,
    async query(sql, params = []) {
      const s = sql.toLowerCase();
      if (s.includes('from rutea.provinces') && (s.includes('province.slug = $1') || s.includes('where slug ='))) {
        const prov = provinces.find((p) => p.slug === params[0]);
        return { rows: prov ? [prov] : [] };
      }
      if (s.includes('from rutea.provinces')) {
        return { rows: provinces.map(({ slug, name, curiosity, source_url }) => ({ slug, name, curiosity, source_url })) };
      }
      if (s.includes('from rutea.cantons')) {
        return {
          rows: [
            { code: 305, name: 'Turrialba', province_slug: 'cartago' },
            { code: 704, name: 'Talamanca', province_slug: 'limon' },
          ],
        };
      }
      if (s.includes('from rutea.places')) {
        const prov = provinces.find((p) => p.slug === params[0]);
        return { rows: prov ? prov.places : [] };
      }
      if (s.includes('from rutea.glossary_terms') || s.includes('from rutea.glossary')) {
        const prov = provinces.find((p) => p.slug === params[0]);
        return { rows: prov ? prov.glossary : [] };
      }
      if (s.includes('from rutea.place_links')) {
        return { rows: [] };
      }
      if (s.includes('insert into rutea.ai_agent_runs')) {
        runs.push({ agent_slug: params[1], purpose: params[3] });
        return { rows: [] };
      }
      return { rows: [] };
    },
  };
}

function buildApp(database) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = { id: 'user-1', role: 'traveler' };
    next();
  });
  const exchange = { get: async () => ({ venta: 515, compra: 508, fecha: '2026-12-07' }) };
  const forecast = { forCanton: async () => null };
  const exploreData = {
    holidays: async () => ({ holidays: [{ date: '2026-12-25', localName: 'Navidad' }] }),
    destinationGuide: async () => ({ title: 'Costa Rica', extract: 'País de naturaleza y cultura.', attribution: 'Wikivoyage', url: 'https://es.wikivoyage.org/wiki/Costa_Rica', source: 'Wikivoyage' }),
  };
  app.use('/api/agents', createAgentsRouter(database, { key: 'test-key', model: 'gemini-2.5-flash' }, exchange, forecast, { exploreData }));
  return app;
}

async function postAgent(app, agentId, body, nativeFetch) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address();
    const res = await nativeFetch(`http://127.0.0.1:${port}/api/agents/${agentId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

describe('Bloque 1: Respuestas limpias de los agentes', () => {
  let originalFetch;
  beforeEach(() => {
    originalFetch = global.fetch;
  });
  afterEach(() => {
    global.fetch = originalFetch;
  });

  test('sanitizeContext elimina campos vacíos, null, Desconocido, coordenadas crudas e IDs OSM', () => {
    const cleaned = sanitizeContext({
      name: 'Guayabo',
      latitude: 9.9722,
      longitude: -83.6914,
      tarifa: null,
      horario: '',
      accesibilidad: [],
      nota: 'Sendero bonito (Estimación verificada por OSM) Osm-node-98765',
      extra: 'Desconocido',
      nested: { empty: 'N/A', valid: 'Abierto' },
    });
    expect(cleaned).toEqual({
      name: 'Guayabo',
      nota: 'Sendero bonito',
      nested: { valid: 'Abierto' },
    });
  });

  test('Pregunta general "¿Qué debería saber antes de viajar?" no vuelca lugares, evita frases prohibidas y ofrece sugerencias', async () => {
    const db = createMockDb();
    const sentPayloads = [];
    let callCount = 0;
    global.fetch = jest.fn(async (url, init) => {
      if (String(url).startsWith('http://127.0.0.1')) return originalFetch(url, init);
      callCount += 1;
      const body = JSON.parse(init.body);
      sentPayloads.push(body);
      const text = callCount === 1
        ? 'No tengo tarifas ni horarios.\n\nEn Costa Rica el colón es la moneda local y conviene revisar el clima antes de salir.'
        : `En Costa Rica el clima varía según la región y el tipo de cambio ronda los ₡515. ${GENERAL_INVITATION}`;
      return {
        ok: true,
        status: 200,
        json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }),
      };
    });

    const res = await postAgent(buildApp(db), 'preguntale', { prompt: '¿Qué debería saber antes de viajar?' }, originalFetch);

    expect(res.status).toBe(200);
    expect(FORBIDDEN_PHRASES_RE.test(res.body.answer)).toBe(false);
    expect(res.body.answer).toContain('Si me dices a qué provincia o destino vas');
    expect(res.body.suggestions).toEqual(['Playa', 'Volcanes y naturaleza', 'Cultura y ciudad']);
    expect(res.body.provinceSelector).toBe(true);

    const userContext = JSON.parse(sentPayloads[0].contents[0].parts[0].text).contexto;
    expect(userContext.places).toBeUndefined();
    expect(db.runs.some((r) => r.purpose.includes('guard:retried'))).toBe(true);
  });

  test('"Qué hacer en Cartago" solo envía lugares de Cartago, sin coordenadas crudas ni IDs OSM', async () => {
    const db = createMockDb();
    const sentPayloads = [];
    global.fetch = jest.fn(async (url, init) => {
      if (String(url).startsWith('http://127.0.0.1')) return originalFetch(url, init);
      sentPayloads.push(JSON.parse(init.body));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'En Cartago puedes visitar el Monumento Nacional Guayabo cerca de Turrialba.' }] } }],
        }),
      };
    });

    const res = await postAgent(buildApp(db), 'preguntale', { prompt: 'Qué hacer en Cartago' }, originalFetch);

    expect(res.status).toBe(200);
    const userContext = JSON.parse(sentPayloads[0].contents[0].parts[0].text).contexto;
    expect(userContext.places).toHaveLength(1);
    expect(userContext.places[0].provincia).toBe('Cartago');
    expect(userContext.places[0].latitude).toBeUndefined();
    expect(userContext.places[0].longitude).toBeUndefined();
    expect(JSON.stringify(userContext)).not.toMatch(/Osm-node-|Estimación verificada por OSM/i);
  });

  test('accesibilidad sin datos responde en positivo sin afirmar accesibilidad no documentada', async () => {
    const db = createMockDb();
    const sentPayloads = [];
    global.fetch = jest.fn(async (url, init) => {
      if (String(url).startsWith('http://127.0.0.1')) return originalFetch(url, init);
      sentPayloads.push(JSON.parse(init.body));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'Para confirmar accesibilidad en este lugar, te recomiendo contactarlos antes de ir.' }] } }],
        }),
      };
    });

    const res = await postAgent(buildApp(db), 'accesibilidad', { prompt: '¿Guayabo en Cartago tiene acceso para silla de ruedas?' }, originalFetch);

    expect(res.status).toBe(200);
    expect(FORBIDDEN_PHRASES_RE.test(res.body.answer)).toBe(false);
    expect(res.body.answer).toContain('contactarlos antes de ir');
    expect(sentPayloads[0].systemInstruction.parts[0].text).toContain('Para confirmar accesibilidad en este lugar, te recomiendo contactarlos antes de ir');
  });
});
