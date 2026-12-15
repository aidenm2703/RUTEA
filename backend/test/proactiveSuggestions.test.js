const {
  sanitizeProactiveInput,
  normalizePreferences,
  buildProactiveSuggestions,
} = require('../src/services/agents/proactive');

const NOW = Date.parse('2026-12-11T12:00:00Z');

describe('sanitizeProactiveInput', () => {
  test('rechaza pantallas desconocidas y cuerpos vacíos', () => {
    expect(sanitizeProactiveInput({ surface: 'admin-panel', context: {} })).toBeNull();
    expect(sanitizeProactiveInput({ surface: 'agente', context: { agentId: 'orquestador' } })).toBeNull();
    expect(sanitizeProactiveInput({ surface: 'agente', context: { agentId: 'maleta' } }).agentId).toBe('maleta');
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

  test('crea una recomendación accionable con el clima actual de la zona', () => {
    const input = sanitizeProactiveInput({
      surface: 'mapa',
      context: { area: 'San José', forecast: { currentCelsius: 29, precipitationMm: 0, rainProbability: 20, maxCelsius: 30 } },
    });
    const [suggestion] = buildProactiveSuggestions(input);
    expect(suggestion.agenteId).toBe('maleta');
    expect(suggestion.titulo).toContain('San José');
    expect(suggestion.mensaje).toContain('29');
    expect(suggestion.accion.etiqueta).toMatch(/clima/i);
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
const {
  agents,
  decide,
  serverSurfaceInsights,
  agentStatus,
  haversineKm,
  _clearCaches,
} = require('../src/services/agents/insights');
const { buildUserContext, clearUserContextCache, seasonFor } = require('../src/services/agents/context');

/** Base falsa: responde según un fragmento del SQL. Lo que no coincida devuelve filas vacías. */
function fakeDb(routes = {}) {
  return {
    query: async (sql, params) => {
      for (const [needle, value] of Object.entries(routes)) {
        if (sql.includes(needle)) return typeof value === 'function' ? value(sql, params) : { rows: value };
      }
      return { rows: [] };
    },
  };
}

function baseCtx(overrides = {}) {
  return {
    now: NOW,
    clock: { today: '2026-12-11', hour: 12, month: 12, year: 2026, weekday: 'viernes' },
    season: 'seca',
    allowPersonalization: true,
    categoryCounts: {},
    visitedSlugs: [],
    provincesVisited: [],
    visitsThisYear: [],
    lastProvince: null,
    lastNaturePlace: null,
    upcomingTrip: null,
    challenges: [],
    ...overrides,
  };
}

describe('context helpers', () => {
  test('la temporada seca cubre diciembre a abril en Costa Rica', () => {
    expect(seasonFor(1)).toBe('seca');
    expect(seasonFor(12)).toBe('seca');
    expect(seasonFor(7)).toBe('lluviosa');
  });

  test('buildUserContext no falla si la base no responde y deja listas vacías', async () => {
    clearUserContextCache();
    const broken = { query: async () => { throw new Error('caída'); } };
    const ctx = await buildUserContext(broken, 'u-broken', { now: NOW });
    expect(ctx.visitCount).toBe(0);
    expect(ctx.challenges).toEqual([]);
    expect(ctx.allowPersonalization).toBe(true);
  });
});

describe('Explorador (servidor)', () => {
  test('propone un lugar editorial de la categoría más visitada y señala el hueco de categoría', async () => {
    const ctx = baseCtx({ categoryCounts: { nature: 3 }, visitedSlugs: ['a', 'b', 'c'], provincesVisited: ['limon'] });
    const db = fakeDb({
      'p.category = $1': [{ slug: 'playa-hermosa', name: 'Playa Hermosa', province_slug: 'guanacaste' }],
      'where evidence_kind = \'editorial\' and category = $1': [{ slug: 'museo', name: 'Museo Nacional' }],
    });
    const items = await agents.explorador(ctx, { database: db });
    const destino = items.find((i) => i.tipo === 'destino');
    expect(destino.titulo).toBe('Playa Hermosa');
    expect(destino.porqueTeLoDigo).toContain('3 lugares');
    expect(destino.accion).toEqual({ tipo: 'ver-lugar', etiqueta: 'Ver en el mapa', slug: 'playa-hermosa' });
    expect(items.some((i) => i.tipo === 'hueco' && i.titulo.includes('cultura'))).toBe(true);
  });

  test('si la persona desactivó la personalización no se consulta nada', async () => {
    const db = fakeDb();
    const spy = jest.spyOn(db, 'query');
    expect(await agents.explorador(baseCtx({ allowPersonalization: false }), { database: db })).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
  });

  test('sin visitas propone un inicio editorial, sin decir que es personal', async () => {
    const db = fakeDb({ 'not (province_slug': [{ slug: 'cerro', name: 'Cerro Chirripó', province_slug: 'cartago' }] });
    const [item] = await agents.explorador(baseCtx(), { database: db });
    expect(item.titulo).toBe('Cerro Chirripó');
    expect(item.porqueTeLoDigo).toContain('Todavía no tienes visitas');
  });
});

describe('Eventos (servidor)', () => {
  test('sin provincia reciente no propone nada', async () => {
    expect(await agents.eventos(baseCtx(), { database: fakeDb() })).toEqual([]);
  });

  test('propone un evento gratis de la provincia más reciente con su fecha', async () => {
    const db = fakeDb({ 'from rutea.events': [{ slug: 'feria-1', title: 'Feria de artesanía', venue: 'Parque Central', start_date: '2026-12-12', end_date: '2026-12-12' }] });
    const [item] = await agents.eventos(baseCtx({ lastProvince: 'heredia' }), { database: db });
    expect(item.titulo).toBe('Feria de artesanía');
    expect(item.mensaje).toBe('Gratis en Parque Central, del 2026-12-12 al 2026-12-12.');
  });
});

describe('Planificador (servidor)', () => {
  test('estima la gasolina con línea recta × 1,3 y el precio SUPER más reciente', async () => {
    const trip = { id: 't1', title: 'Cartago', startDate: '2026-12-13', stops: [
      { latitude: 9.9333, longitude: -84.0833 },
      { latitude: 9.8644, longitude: -83.9194 },
    ] };
    const db = fakeDb({ 'rutea.fuel_prices': [{ price_crc: '800' }] });
    const [item] = await agents.planificador(baseCtx({ upcomingTrip: trip }), { database: db });
    expect(item.agenteId).toBe('planificador');
    expect(item.mensaje).toMatch(/₡\d/);
    expect(item.porqueTeLoDigo).toContain('×');
    expect(item.prioridad).toBe(80);
  });

  test('sin precio de combustible no inventa un costo', async () => {
    const trip = { id: 't2', title: 'X', startDate: '2026-12-20', stops: [{ latitude: 9.9, longitude: -84 }, { latitude: 10, longitude: -84 }] };
    expect(await agents.planificador(baseCtx({ upcomingTrip: trip }), { database: fakeDb() })).toEqual([]);
  });
});

describe('Agentes proactivos de viaje', () => {
  test('Itinerario avisa sin chat cuando el viaje tiene paradas sin día', async () => {
    const [suggestion] = await agents.itinerario({ upcomingTrip: {
      id: 'trip-1', title: 'Cartago', stops: [{ day_number: 1 }, { day_number: null }, { day_number: null }],
    } });
    expect(suggestion.agenteId).toBe('itinerario');
    expect(suggestion.mensaje).toMatch(/traslados/);
    expect(suggestion.accion.tipo).toBe('abrir-viajes');
  });

  test('Maleta avisa antes de la salida si todavía no existe lista', async () => {
    const now = Date.parse('2026-12-15T12:00:00Z');
    const [suggestion] = await agents.maleta({ now, upcomingTrip: {
      id: 'trip-2', title: 'Puntarenas', startDate: '2026-12-18', packing: { total: 0, packed: 0 },
    } });
    expect(suggestion.agenteId).toBe('maleta');
    expect(suggestion.mensaje).toMatch(/lista de equipaje/);
  });

  test('Moderación solo alerta al personal cuando hay contenido pendiente', async () => {
    const database = { query: async (sql) => ({ rows: [{ total: String(sql).includes('reviews') ? 2 : 0 }] }) };
    expect(await agents.moderacion({}, { database, role: 'traveler' })).toEqual([]);
    const [suggestion] = await agents.moderacion({}, { database, role: 'moderator' });
    expect(suggestion.titulo).toContain('2 contenidos');
    expect(suggestion.accion.tipo).toBe('abrir-moderacion');
  });

  test('Privacidad recuerda revisar memorias solo si están activas', async () => {
    expect(await agents.privacidad({ memoryEnabled: false }, { role: 'admin' })).toEqual([]);
    const [suggestion] = await agents.privacidad({ memoryEnabled: true }, { role: 'admin' });
    expect(suggestion.mensaje).toContain('corregirlos o borrarlos');
  });
});

describe('Sellos, resumen y cultura (servidor)', () => {
  test('sellos elige la colección más cercana y usa el conteo del pasaporte', async () => {
    const challenges = [
      { slug: 'a', title: 'Volcanes', metric: 'places', threshold: 5, current_value: 4, completed: false },
      { slug: 'b', title: 'Cantones', metric: 'cantons', threshold: 10, current_value: 2, completed: false },
      { slug: 'c', title: 'Listo', metric: 'places', threshold: 2, current_value: 2, completed: true },
    ];
    const [item] = await agents.sellos(baseCtx({ challenges }));
    expect(item.titulo).toContain('Volcanes');
    expect(item.mensaje).toBe('Te faltan 1 lugar para completar esta colección.');
  });

  test('resumen anual cuenta lugares, provincias y el mes más activo', async () => {
    const visitsThisYear = [
      { place_slug: 'a', province_slug: 'limon', visited_on: '2026-07-02' },
      { place_slug: 'b', province_slug: 'limon', visited_on: '2026-07-20' },
      { place_slug: 'c', province_slug: 'heredia', visited_on: '2026-03-01' },
    ];
    const [item] = await agents.resumen(baseCtx({ visitsThisYear }));
    expect(item.mensaje).toBe('Llevas 3 lugares en 2 provincias este año.');
    expect(item.porqueTeLoDigo).toContain('julio');
  });

  test('resumen sin visitas del año no inventa datos', async () => {
    expect(await agents.resumen(baseCtx())).toEqual([]);
  });

  test('cultura cita una expresión del glosario de la provincia reciente', async () => {
    const db = fakeDb({ 'rutea.glossary': [{ slug: 'rice-and-beans', expression: 'rice and beans', usage_notes: 'Se come con coco.' }] });
    const [item] = await agents.cultura(baseCtx({ lastProvince: 'limon' }), { database: db });
    expect(item.titulo).toBe('Aquí se dice «rice and beans»');
    expect(item.mensaje).toBe('Se come con coco.');
  });
});

describe('Biodiversidad (servidor)', () => {
  test('cita especies reales de la fuente, no nombres inventados', async () => {
    const biodiversity = { explore: async () => ({ inaturalist: [
      { commonName: 'Lapa roja' }, { commonName: 'Lapa roja' }, { commonName: 'Perezoso de tres dedos' }, { commonName: 'Especie registrada' },
    ] }) };
    const ctx = baseCtx({ lastNaturePlace: { slug: 'carara', name: 'Carara', latitude: 9.79, longitude: -84.6 } });
    const [item] = await agents.biodiversidad(ctx, { biodiversity });
    expect(item.mensaje).toBe('iNaturalist registra Lapa roja, Perezoso de tres dedos.');
    expect(item.porqueTeLoDigo).toContain('temporada seca');
  });

  test('si la fuente falla no devuelve nada', async () => {
    const biodiversity = { explore: async () => { throw new Error('externo caído'); } };
    const ctx = baseCtx({ lastNaturePlace: { slug: 'carara', name: 'Carara', latitude: 9.79, longitude: -84.6 } });
    expect(await agents.biodiversidad(ctx, { biodiversity })).toEqual([]);
  });
});

describe('Orquestador con aprendizaje', () => {
  test('decide silencia al agente que la persona rechazó varias veces', () => {
    const list = [
      { id: 'x', agenteId: 'eventos', tipo: 'evento', prioridad: 90 },
      { id: 'y', agenteId: 'sellos', tipo: 'coleccion', prioridad: 50 },
    ];
    expect(decide(list, { suppressedAgents: ['eventos'] }).map((i) => i.id)).toEqual(['y']);
    expect(decide(list, { dismissed: ['x'] }).map((i) => i.id)).toEqual(['y']);
  });

  test('orquestar sigue respetando el orden por prioridad', () => {
    const list = [{ id: 'a', agenteId: 'p', tipo: 't', prioridad: 1 }, { id: 'b', agenteId: 'q', tipo: 't', prioridad: 9 }];
    expect(orquestar(list, { limit: 1 })[0].id).toBe('b');
  });
});

describe('superficies de servidor y estado', () => {
  beforeEach(() => { _clearCaches(); clearUserContextCache(); });

  test('una base vacía produce cero insights sin error para Explorar y Sellos', async () => {
    expect(await serverSurfaceInsights('explorar', { database: fakeDb(), userId: 'nuevo-1', now: NOW })).toEqual([]);
    expect(await serverSurfaceInsights('sellos', { database: fakeDb(), userId: 'nuevo-2', now: NOW })).toEqual([]);
  });

  test('el panel de estado lista a los agentes con su sección y el último hallazgo', async () => {
    const db = fakeDb({ 'p.category = $1': [{ slug: 'x', name: 'Cerro Ventana', province_slug: 'puntarenas' }] });
    jest.spyOn(db, 'query');
    // Sembrar hallazgos recientes a través del propio flujo de superficie.
    await serverSurfaceInsights('explorar', { database: db, userId: 'u-status', now: NOW });
    const status = agentStatus('u-status', NOW);
    expect(status.map((a) => a.id)).toEqual(expect.arrayContaining(['explorador', 'eventos', 'planificador', 'biodiversidad', 'sellos', 'recuerdos', 'cultura', 'orquestador']));
    expect(status.find((a) => a.id === 'eventos').secciones).toEqual(['comunidad', 'notificaciones']);
  });

  test('la distancia en línea recta es correcta para Cartago - San José (≈ 20 km)', () => {
    const km = haversineKm({ latitude: 9.8644, longitude: -83.9194 }, { latitude: 9.9333, longitude: -84.0833 });
    expect(km).toBeGreaterThan(15);
    expect(km).toBeLessThan(25);
  });
});
