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
    expect(top.agentId).toBe('maleta');
    expect(top.title).toContain('80%');
  });

  test('sin lluvia ni calor sugiere el lugar cercano con el explorador', () => {
    const input = sanitizeProactiveInput({
      surface: 'mapa',
      context: { nearby: [{ name: 'Museo Nacional', category: 'culture', distanceKm: 2 }], forecast: { rainProbability: 10, maxCelsius: 24 } },
    });
    const [top] = buildProactiveSuggestions(input, null, { now: NOW });
    expect(top.agentId).toBe('explorador');
    expect(top.title).toContain('Museo Nacional');
  });

  test('un viaje que sale pronto con equipaje pendiente sugiere maleta con el conteo', () => {
    const input = sanitizeProactiveInput({
      surface: 'viaje',
      context: { trip: { title: 'Cartago', startDate: '2026-12-13', stopsCount: 2, packingTotal: 6, packingPacked: 4, expensesCount: 1, hasRoute: true } },
    });
    const [top] = buildProactiveSuggestions(input, null, { now: NOW });
    expect(top.agentId).toBe('maleta');
    expect(top.body).toContain('2 artículos');
    expect(top.title).toContain('2 días');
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
    expect(sinMemoria[0].agentId).toBe('accesibilidad');
    expect(conMemoria[0].agentId).toBe('accesibilidad');
    expect(conMemoria[0].title).toContain('Sin accesibilidad');
  });

  test('los intereses guardados cambian la prioridad entre lugares de categorías distintas', () => {
    const input = sanitizeProactiveInput({
      surface: 'lugar',
      context: { place: { name: 'Mercado Central', category: 'restaurant', hasAccessibilityData: true } },
    });
    const base = buildProactiveSuggestions(input, null, { now: NOW, limit: 3 });
    const withInterest = buildProactiveSuggestions(input, { interests: ['gastronomía'] }, { now: NOW, limit: 3 });
    expect(base[0].agentId).toBe('explorador');
    expect(withInterest[0].agentId).toBe('explorador');
    expect(withInterest[0].title).toContain('Comida local');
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
    expect(top.agentId).toBe('recuerdos');
    expect(top.title).toBe('Te faltan 2 provincias');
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
