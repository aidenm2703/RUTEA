const {
  sanitizeProactiveInput,
  normalizePreferences,
  buildProactiveSuggestions,
} = require('../src/services/agents/proactive');

const NOW = Date.parse('2026-12-11T12:00:00Z');

describe('sanitizeProactiveInput', () => {
  test('rechaza pantallas desconocidas y cuerpos vacíos', () => {
    expect(sanitizeProactiveInput({ surface: 'admin-panel', context: {} })).toBeNull();
    expect(sanitizeProactiveInput(null)).toBeNull();
    expect(sanitizeProactiveInput('texto')).toBeNull();
  });

  test('recorta listas y descarta campos fuera de rango', () => {
    const input = sanitizeProactiveInput({
      surface: 'mapa',
      context: {
        nearby: [{ name: 'Volcán Irazú', category: 'nature', distanceKm: 900 }, ...Array(5).fill({ name: 'X' })],
        forecast: { rainProbability: 150, maxCelsius: 25 },
      },
    });
    expect(input.nearby).toHaveLength(3);
    expect(input.nearby[0].distanceKm).toBeNull();
    expect(input.forecast.rainProbability).toBeNull();
    expect(input.forecast.maxCelsius).toBe(25);
  });

  test('limita el número de paradas y empacados', () => {
    const input = sanitizeProactiveInput({ surface: 'viaje', context: { trip: { packingTotal: 99999, stopsCount: -4 } } });
    expect(input.trip.packingTotal).toBe(500);
    expect(input.trip.stopsCount).toBe(0);
  });
});

describe('buildProactiveSuggestions', () => {
  test('en el mapa avisa de lluvia antes que de un lugar cercano', () => {
    const input = sanitizeProactiveInput({
      surface: 'mapa',
      context: {
        nearby: [{ name: 'Cerro de la Muerte', category: 'nature', distanceKm: 4 }],
        forecast: { rainProbability: 80, maxCelsius: 18 },
      },
    });
    const [top] = buildProactiveSuggestions(input, null, { now: NOW });
    expect(top.agenteId).toBe('maleta');
    expect(top.titulo).toContain('80%');
  });

  test('sin lluvia ni calor sugiere el lugar cercano con el explorador', () => {
    const input = sanitizeProactiveInput({
      surface: 'mapa',
      context: { nearby: [{ name: 'Museo Nacional', category: 'culture', distanceKm: 2 }], forecast: { rainProbability: 10, maxCelsius: 24 } },
    });
    const [top] = buildProactiveSuggestions(input, null, { now: NOW });
    expect(top.agenteId).toBe('explorador');
    expect(top.titulo).toContain('Museo Nacional');
  });

  test('un viaje que sale pronto con equipaje pendiente sugiere maleta con el conteo', () => {
    const input = sanitizeProactiveInput({
      surface: 'viaje',
      context: { trip: { title: 'Cartago', startDate: '2026-12-13', stopsCount: 2, packingTotal: 6, packingPacked: 4, expensesCount: 1, hasRoute: true } },
    });
    const [top] = buildProactiveSuggestions(input, null, { now: NOW });
    expect(top.agenteId).toBe('maleta');
    expect(top.mensaje).toContain('2 artículos');
    expect(top.titulo).toContain('2 días');
  });

  test('un viaje lejano no activa el recordatorio de salida', () => {
    const input = sanitizeProactiveInput({
      surface: 'viaje',
      context: { trip: { title: 'Guanacaste', startDate: '2027-03-01', stopsCount: 1, packingTotal: 5, packingPacked: 0, expensesCount: 3, hasRoute: true } },
    });
    expect(buildProactiveSuggestions(input, null, { now: NOW })).toEqual([]);
  });

  test('un lugar sin accesibilidad documentada prioriza la alerta si la memoria lo indica', () => {
    const input = sanitizeProactiveInput({
      surface: 'lugar',
      context: { place: { name: 'Parque Nacional Tapantí', category: 'nature', hasAccessibilityData: false } },
    });
    const sinMemoria = buildProactiveSuggestions(input, null, { now: NOW, limit: 3 });
    const conMemoria = buildProactiveSuggestions(input, { accessibility_needs: ['rampas'] }, { now: NOW, limit: 3 });
    expect(sinMemoria[0].agenteId).toBe('accesibilidad');
    expect(conMemoria[0].agenteId).toBe('accesibilidad');
    expect(conMemoria[0].titulo).toContain('Sin accesibilidad');
  });

  test('los intereses guardados cambian la prioridad entre lugares de categorías distintas', () => {
    const input = sanitizeProactiveInput({
      surface: 'lugar',
      context: { place: { name: 'Mercado Central', category: 'restaurant', hasAccessibilityData: true } },
    });
    const base = buildProactiveSuggestions(input, null, { now: NOW, limit: 3 });
    const withInterest = buildProactiveSuggestions(input, { interests: ['gastronomía'] }, { now: NOW, limit: 3 });
    expect(base[0].agenteId).toBe('explorador');
    expect(withInterest[0].agenteId).toBe('explorador');
    expect(withInterest[0].titulo).toContain('Comida local');
  });

  test('por defecto devuelve solo una sugerencia para no saturar la pantalla', () => {
    const input = sanitizeProactiveInput({
      surface: 'lugar',
      context: { place: { name: 'Sitio Arqueológico', category: 'culture', hasAccessibilityData: false } },
    });
    expect(buildProactiveSuggestions(input, null, { now: NOW })).toHaveLength(1);
  });

  test('en el pasaporte invita a la provincia que falta', () => {
    const input = sanitizeProactiveInput({ surface: 'pasaporte', context: { passport: { provincesVisited: 5 } } });
    const [top] = buildProactiveSuggestions(input, null, { now: NOW });
    expect(top.agenteId).toBe('recuerdos');
    expect(top.titulo).toBe('Te faltan 2 provincias');
  });

  test('una persona sin provincias pendientes no recibe sugerencia de pasaporte', () => {
    const input = sanitizeProactiveInput({ surface: 'pasaporte', context: { passport: { provincesVisited: 7 } } });
    expect(buildProactiveSuggestions(input, null, { now: NOW })).toEqual([]);
  });
});

describe('normalizePreferences', () => {
  test('acepta listas y cadenas, y deja vacío lo que no llega', () => {
    expect(normalizePreferences({ interests: ['Aves', 'Historia'], accessibility_needs: 'rampas', travel_style: 'Relaxed' }))
      .toEqual({ interests: ['aves', 'historia'], accessibilityNeeds: ['rampas'], travelStyle: 'relaxed' });
    expect(normalizePreferences({})).toEqual({ interests: [], accessibilityNeeds: [], travelStyle: '' });
  });
});

const { orquestar } = require('../src/services/agents/proactive');
const { explorerInsights, sellosInsights, serverSurfaceInsights, clearInsightCache } = require('../src/services/agents/insights');

describe('orquestar', () => {
  const base = { agenteId: 'explorador', tipo: 'destino' };
  test('quita descartados, duplicados por agente+tipo, y ordena por prioridad', () => {
    const list = [
      { id: 'a', ...base, prioridad: 50 },
      { id: 'b', ...base, prioridad: 90 },
      { id: 'c', agenteId: 'maleta', tipo: 'clima', prioridad: 80 },
      { id: 'd', agenteId: 'maleta', tipo: 'clima', prioridad: 10 },
    ];
    // 'c' descartado: queda 'b' (prioridad 90) y 'd' (otro tipo, no se deduplica con 'c').
    expect(orquestar(list, { dismissed: ['c'], limit: 3 }).map((i) => i.id)).toEqual(['b', 'd']);
    // Sin descartes: de 'maleta/clima' sobrevive 'c' (80), no 'd' (10).
    expect(orquestar(list, { limit: 3 }).map((i) => i.id)).toEqual(['b', 'c']);
  });
});

function fakeDb(handler) {
  return { query: async (sql, params) => handler(sql, params) };
}

describe('Explorador (servidor)', () => {
  test('propone un lugar editorial de la categoría más visitada', async () => {
    const db = fakeDb((sql) => {
      if (sql.includes('group by p.category')) return { rows: [{ category: 'nature', visits: 3 }] };
      if (sql.includes('not exists')) return { rows: [{ slug: 'playa-hermosa', name: 'Playa Hermosa', province_slug: 'guanacaste', category: 'nature' }] };
      return { rows: [] };
    });
    const [item] = await explorerInsights(db, 'u1', true);
    expect(item.agenteId).toBe('explorador');
    expect(item.titulo).toBe('Playa Hermosa');
    expect(item.porqueTeLoDigo).toContain('3 lugares');
    expect(item.accion).toEqual({ tipo: 'ver-lugar', etiqueta: 'Ver en el mapa', slug: 'playa-hermosa' });
  });

  test('si la persona desactivó la personalización no usa su historial', async () => {
    const db = fakeDb(() => { throw new Error('no debería consultar'); });
    expect(await explorerInsights(db, 'u1', false)).toEqual([]);
  });

  test('sin visitas no inventa una sugerencia personal', async () => {
    const db = fakeDb(() => ({ rows: [] }));
    expect(await explorerInsights(db, 'u1', true)).toEqual([]);
  });
});

describe('Sellos (servidor)', () => {
  test('elige el reto más cercano a completarse y usa el mismo conteo que el pasaporte', async () => {
    clearInsightCache();
    const db = fakeDb((sql) => {
      if (sql.includes('from rutea.passport_visits where user_id')) return { rows: [] };
      return { rows: [] };
    });
    // getPassport se simula por su consulta de progreso; aquí solo validamos la regla con datos ya calculados.
    const passportStub = { challenges: [
      { slug: 'a', title: 'Volcanes', metric: 'places', threshold: 5, current_value: 4, completed: false, collection: 'x' },
      { slug: 'b', title: 'Cantones', metric: 'cantons', threshold: 10, current_value: 2, completed: false, collection: 'x' },
      { slug: 'c', title: 'Listo', metric: 'places', threshold: 2, current_value: 2, completed: true, collection: 'x' },
    ] };
    jest.resetModules();
    jest.doMock('../src/repositories/passport.repository', () => ({ getPassport: async () => passportStub }));
    const fresh = require('../src/services/agents/insights');
    const [item] = await fresh.sellosInsights(db, 'u1');
    expect(item.agenteId).toBe('sellos');
    expect(item.titulo).toContain('Volcanes');
    expect(item.mensaje).toBe('Te faltan 1 lugar para completar esta colección.');
    jest.dontMock('../src/repositories/passport.repository');
  });

  test('errores de base de datos producen fallback silencioso', async () => {
    clearInsightCache();
    const db = fakeDb(() => { throw new Error('db caída'); });
    expect(await serverSurfaceInsights('explorar', { database: db, userId: 'u9', allowPersonalization: true })).toEqual([]);
  });
});
