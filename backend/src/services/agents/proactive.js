// Inteligencia ambiental: los agentes observan el contexto y proponen algo sin que la persona escriba.
// Cada agente expone reglas deterministas (sin llamadas al modelo) que devuelven insights con la forma:
//   { id, agenteId, tipo, titulo, mensaje, porqueTeLoDigo, accion: { tipo, etiqueta, slug? }, prioridad }
// El orquestador (orquestar) quita duplicados, descarta lo ya rechazado, ordena por prioridad y
// devuelve como máximo `limit` insights para no saturar la vista.
// Solo usa memoria o preferencias si la persona dio consentimiento.

const SURFACES = ['mapa', 'lugar', 'viaje', 'pasaporte', 'explorar', 'sellos', 'comunidad', 'notificaciones', 'biodiversidad', 'resumen', 'glosario'];
const PROACTIVE_ROLES = ['traveler', 'admin', 'moderator', 'auditor'];
const AGENT_PROACTIVE_IDS = [
  'preguntale', 'itinerario', 'accesibilidad', 'maleta', 'presupuesto', 'recuerdos', 'moderacion', 'privacidad',
  'explorador', 'eventos', 'planificador', 'cultura', 'biodiversidad', 'sellos',
];
const DAY_MS = 86400000;
const TOTAL_PROVINCES = 7;
const MAX_DISMISSED = 50;

const CATEGORY_HINTS = {
  nature: { interest: /naturaleza|aves?|sendero|volcan|biodiversidad|fauna|flora/i, label: 'Naturaleza y aire libre', tip: 'Busca senderos y miradores; lleva agua y calzado cómodo.' },
  culture: { interest: /cultura|historia|patrimonio|museo|arquitectura/i, label: 'Cultura y patrimonio', tip: 'Revisa horarios de museos antes de salir.' },
  restaurant: { interest: /comida|gastronom|mercado|cocina/i, label: 'Comida local', tip: 'Pregunta por los platos del día; suele ser lo más fresco.' },
};

const METRIC_UNITS = {
  places: 'lugares', cantons: 'cantones', provinces: 'provincias', nature_places: 'lugares de naturaleza',
  culture_places: 'lugares culturales', restaurant_places: 'lugares de comida', accessible_places: 'lugares accesibles',
  reviews_count: 'reseñas',
};

function clampText(value, max = 80) {
  return String(value ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
}

function toNumber(value, min, max) {
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

function toList(value) {
  if (Array.isArray(value)) return value.map((v) => clampText(v, 40).toLowerCase()).filter(Boolean).slice(0, 20);
  if (typeof value === 'string' && value.trim()) return [clampText(value, 40).toLowerCase()];
  return [];
}

/** Valida y reduce el contexto recibido del cliente a campos conocidos. Devuelve null si es inválido. */
function sanitizeProactiveInput(body) {
  if (!body || typeof body !== 'object') return null;
  const surface = String(body.surface ?? '');
  if (!SURFACES.includes(surface) && surface !== 'agente') return null;
  const ctx = body.context && typeof body.context === 'object' ? body.context : {};
  const agentId = surface === 'agente' && AGENT_PROACTIVE_IDS.includes(ctx.agentId) ? ctx.agentId : null;
  if (surface === 'agente' && !agentId) return null;

  const dismissed = Array.isArray(body.dismissed)
    ? body.dismissed.map((id) => clampText(id, 80)).filter(Boolean).slice(0, MAX_DISMISSED)
    : [];

  const nearby = Array.isArray(ctx.nearby) ? ctx.nearby.slice(0, 3).map((p) => ({
    name: clampText(p?.name, 80),
    category: clampText(p?.category, 20),
    distanceKm: toNumber(p?.distanceKm, 0, 500),
  })).filter((p) => p.name) : [];

  const forecast = ctx.forecast && typeof ctx.forecast === 'object' ? {
    rainProbability: toNumber(ctx.forecast.rainProbability, 0, 100),
    maxCelsius: toNumber(ctx.forecast.maxCelsius, -10, 60),
    currentCelsius: toNumber(ctx.forecast.currentCelsius, -10, 60),
    precipitationMm: toNumber(ctx.forecast.precipitationMm, 0, 500),
  } : null;
  const area = clampText(ctx.area, 80);

  const place = ctx.place && typeof ctx.place === 'object' ? {
    name: clampText(ctx.place.name, 80),
    category: clampText(ctx.place.category, 20),
    hasAccessibilityData: Boolean(ctx.place.hasAccessibilityData),
  } : null;

  const trip = ctx.trip && typeof ctx.trip === 'object' ? {
    title: clampText(ctx.trip.title, 80),
    startDate: clampText(ctx.trip.startDate, 10),
    stopsCount: Math.max(0, Math.min(200, Math.trunc(Number(ctx.trip.stopsCount) || 0))),
    stopsWithoutDay: Math.max(0, Math.min(200, Math.trunc(Number(ctx.trip.stopsWithoutDay) || 0))),
    packingTotal: Math.max(0, Math.min(500, Math.trunc(Number(ctx.trip.packingTotal) || 0))),
    packingPacked: Math.max(0, Math.min(500, Math.trunc(Number(ctx.trip.packingPacked) || 0))),
    expensesCount: Math.max(0, Math.min(1000, Math.trunc(Number(ctx.trip.expensesCount) || 0))),
    hasRoute: Boolean(ctx.trip.hasRoute),
  } : null;

  const passport = ctx.passport && typeof ctx.passport === 'object' ? {
    provincesVisited: Math.max(0, Math.min(TOTAL_PROVINCES, Math.trunc(Number(ctx.passport.provincesVisited) || 0))),
  } : null;

  return { surface, agentId, dismissed, nearby, forecast, area, place, trip, passport };
}

/** Preferencias de memoria ya filtradas por consentimiento (el llamador decide si se pasan). */
function normalizePreferences(prefs = {}) {
  return {
    interests: toList(prefs.interests),
    accessibilityNeeds: toList(prefs.accessibility_needs ?? prefs.accessibilityNeeds),
    travelStyle: clampText(prefs.travel_style ?? prefs.travelStyle, 20).toLowerCase(),
  };
}

function daysUntil(isoDate, now) {
  const t = Date.parse(isoDate);
  if (!Number.isFinite(t)) return null;
  return Math.ceil((t - now) / DAY_MS);
}

function interestBoost(category, prefs) {
  const hint = CATEGORY_HINTS[category];
  if (!hint || !prefs.interests.length) return 0;
  return prefs.interests.some((i) => hint.interest.test(i)) ? 20 : 0;
}

/** Crea un insight con la forma común. `id` es estable y sirve para descartarlo. */
function insight({ id, agenteId, tipo, prioridad, titulo, mensaje, porqueTeLoDigo, accion }) {
  return { id, agenteId, tipo, prioridad, titulo, mensaje, porqueTeLoDigo, accion };
}

// ---------- Agentes que trabajan con el contexto enviado por la pantalla ----------

function candidatesForMap(input, prefs) {
  const out = [];
  const [first] = input.nearby;
  if (first) {
    const hint = CATEGORY_HINTS[first.category];
    out.push(insight({
      id: 'mapa-cercano', agenteId: 'explorador', tipo: 'destino', prioridad: 60 + interestBoost(first.category, prefs),
      titulo: `${first.name}${first.distanceKm != null ? ` · ${first.distanceKm} km` : ''}`,
      mensaje: hint ? `${hint.label}. ${hint.tip}` : 'Abre la ficha para ver actividades y datos disponibles.',
      porqueTeLoDigo: 'Está a poca distancia de donde estás ahora mismo.',
      accion: { tipo: 'ver-en-mapa', etiqueta: 'Ver en mapa', slug: null },
    }));
  }
  const rain = input.forecast?.rainProbability;
  if (rain != null && rain >= 60) {
    out.push(insight({ id: 'mapa-lluvia', agenteId: 'maleta', tipo: 'clima', prioridad: 85,
      titulo: `Probable lluvia (${rain}%)`, mensaje: 'Lleva impermeable y guarda tus equipos en bolsa sellada.',
      porqueTeLoDigo: 'El pronóstico del cantón cercano marca alta probabilidad de lluvia hoy.',
      accion: { tipo: 'ver-clima', etiqueta: 'Ver pronóstico' } }));
  } else if (input.forecast?.maxCelsius != null && input.forecast.maxCelsius >= 30) {
    out.push(insight({ id: 'mapa-calor', agenteId: 'maleta', tipo: 'clima', prioridad: 70,
      titulo: `Calor fuerte (${Math.round(input.forecast.maxCelsius)} °C)`, mensaje: 'Lleva agua extra, protector solar y una gorra.',
      porqueTeLoDigo: 'La máxima prevista para la zona supera los 30 °C.',
      accion: { tipo: 'ver-clima', etiqueta: 'Ver pronóstico' } }));
  }
  if (input.forecast && (input.forecast.precipitationMm > 0 || input.forecast.currentCelsius >= 27)) {
    const rainNow = input.forecast.precipitationMm > 0;
    const temperature = input.forecast.currentCelsius;
    out.push(insight({
      id: rainNow ? 'mapa-clima-ahora-lluvia' : 'mapa-clima-ahora-calor',
      agenteId: 'maleta', tipo: 'clima', prioridad: 95,
      titulo: rainNow ? `Lluvia ahora${input.area ? ` cerca de ${input.area}` : ' cerca de ti'}` : `Calor ahora${input.area ? ` cerca de ${input.area}` : ' cerca de ti'}`,
      mensaje: rainNow
        ? `${input.forecast.precipitationMm} mm de precipitacion en este momento${temperature != null ? ` y ${Math.round(temperature)} C` : ''}. Si vas a salir, lleva impermeable y elige una actividad bajo techo.`
        : `${Math.round(temperature)} C ahora. Lleva agua, protector solar y busca sombra durante la caminata.`,
      porqueTeLoDigo: 'Esta sugerencia usa el clima actual de la ubicacion que compartiste.',
      accion: { tipo: 'ver-clima', etiqueta: 'Ver clima y pronostico' },
    }));
  }
  if (first && prefs.accessibilityNeeds.length) {
    out.push(insight({ id: 'mapa-accesible', agenteId: 'accesibilidad', tipo: 'accesibilidad', prioridad: 75,
      titulo: `Accesibilidad de ${first.name}`, mensaje: 'Revisa en su ficha lo documentado antes de salir.',
      porqueTeLoDigo: 'Activaste necesidades de accesibilidad en tu memoria.',
      accion: { tipo: 'abrir-ficha', etiqueta: 'Abrir ficha', slug: null } }));
  }
  return out;
}

function candidatesForPlace(input, prefs) {
  const out = [];
  const place = input.place;
  if (!place?.name) return out;
  if (!place.hasAccessibilityData) {
    out.push(insight({ id: 'lugar-accesible', agenteId: 'accesibilidad', tipo: 'accesibilidad',
      prioridad: prefs.accessibilityNeeds.length ? 90 : 65,
      titulo: 'Sin accesibilidad documentada', mensaje: 'Confirma con el lugar antes de ir si necesitas rampas, baños o senderos adaptados.',
      porqueTeLoDigo: 'Esta ficha no tiene datos de accesibilidad verificados.',
      accion: { tipo: 'ver-accesibilidad', etiqueta: 'Ver accesibilidad' } }));
  }
  const hint = CATEGORY_HINTS[place.category];
  if (hint) {
    out.push(insight({ id: 'lugar-consejo', agenteId: 'explorador', tipo: 'consejo', prioridad: 55 + interestBoost(place.category, prefs),
      titulo: `Preparar tu visita: ${hint.label}`, mensaje: hint.tip,
      porqueTeLoDigo: `Este lugar es de ${hint.label.toLowerCase()}.`,
      accion: { tipo: 'ver-lugar', etiqueta: 'Seguir leyendo' } }));
  }
  out.push(insight({ id: 'lugar-conocer', agenteId: 'preguntale', tipo: 'consejo', prioridad: 40,
    titulo: `Antes de visitar ${place.name}`, mensaje: 'Pregunta qué saber del lugar, horarios y cómo llegar.',
    porqueTeLoDigo: 'Abriste esta ficha por primera vez en esta sesión.',
    accion: { tipo: 'preguntar-agente', etiqueta: 'Preguntarle a Pregúntale', agenteId: 'preguntale' } }));
  return out;
}

function candidatesForTrip(input, prefs, now) {
  const out = [];
  const trip = input.trip;
  if (!trip) return out;
  const days = trip.startDate ? daysUntil(trip.startDate, now) : null;
  const missing = Math.max(0, trip.packingTotal - trip.packingPacked);
  if (days != null && days >= 0 && days <= 7 && missing > 0) {
    out.push(insight({ id: 'viaje-mochila', agenteId: 'maleta', tipo: 'equipaje', prioridad: 90,
      titulo: days === 0 ? 'Sales hoy' : `Sales en ${days} ${days === 1 ? 'día' : 'días'}`,
      mensaje: `Te faltan ${missing} artículo${missing === 1 ? '' : 's'} por empacar en «${trip.title || 'tu viaje'}».`,
      porqueTeLoDigo: 'Tu fecha de salida está cerca y hay equipaje sin marcar.',
      accion: { tipo: 'abrir-viajes', etiqueta: 'Revisar equipaje' } }));
  }
  if (trip.stopsWithoutDay > 0) {
    out.push(insight({ id: 'viaje-dias', agenteId: 'itinerario', tipo: 'itinerario', prioridad: 70,
      titulo: `${trip.stopsWithoutDay} parada${trip.stopsWithoutDay === 1 ? '' : 's'} sin día`,
      mensaje: 'Asígnales un día para que el recorrido quede ordenado y con traslados razonables.',
      porqueTeLoDigo: 'Hay paradas guardadas que todavía no tienen día asignado.',
      accion: { tipo: 'abrir-viajes', etiqueta: 'Ordenar itinerario' } }));
  }
  if (trip.stopsCount >= 2 && !trip.hasRoute) {
    out.push(insight({ id: 'viaje-ruta', agenteId: 'planificador', tipo: 'ruta', prioridad: 60,
      titulo: 'Calcula los traslados', mensaje: 'Con dos o más paradas, la distancia y el tiempo ayudan a no sobrecargar un día.',
      porqueTeLoDigo: `Guardaste ${trip.stopsCount} paradas y todavía no hay ruta calculada.`,
      accion: { tipo: 'abrir-viajes', etiqueta: 'Calcular ruta' } }));
  }
  if (days != null && days >= 0 && days <= 14 && trip.expensesCount === 0) {
    out.push(insight({ id: 'viaje-gastos', agenteId: 'presupuesto', tipo: 'presupuesto', prioridad: 50,
      titulo: 'Aún no registras gastos', mensaje: 'Anota combustible y hospedaje para ver el total real frente a tu presupuesto.',
      porqueTeLoDigo: 'Tu viaje es en las próximas dos semanas y no hay gastos anotados.',
      accion: { tipo: 'abrir-viajes', etiqueta: 'Registrar gasto' } }));
  }
  if (prefs.travelStyle === 'relaxed' && trip.stopsCount > 3) {
    out.push(insight({ id: 'viaje-ritmo', agenteId: 'itinerario', tipo: 'itinerario', prioridad: 55,
      titulo: 'Tu estilo es tranquilo', mensaje: `Con ${trip.stopsCount} paradas quizá convenga quitar una para descansar.`,
      porqueTeLoDigo: 'Tu estilo de viaje guardado es tranquilo.',
      accion: { tipo: 'abrir-viajes', etiqueta: 'Revisar paradas' } }));
  }
  return out;
}

function candidatesForPassport(input) {
  const visited = input.passport?.provincesVisited;
  if (visited == null || visited >= TOTAL_PROVINCES) return [];
  const left = TOTAL_PROVINCES - visited;
  return [insight({ id: 'pasaporte-provincias', agenteId: 'recuerdos', tipo: 'exploracion', prioridad: 40,
    titulo: `Te faltan ${left} ${left === 1 ? 'provincia' : 'provincias'}`,
    mensaje: 'Elige la más cercana a tus planes y crea una nueva escapada con sello en tu pasaporte.',
    porqueTeLoDigo: `Llevas ${visited} de ${TOTAL_PROVINCES} provincias en tu pasaporte.`,
    accion: { tipo: 'ver-en-mapa', etiqueta: 'Elegir provincia' } })];
}

// ---------- Orquestador ----------

/**
 * Decide qué insights mostrar: quita los descartados, elimina duplicados (mismo agente y tipo),
 * ordena por prioridad y limita la cantidad. Es el único punto que decide qué se muestra.
 */
function orquestar(insights, { dismissed = [], limit = 1 } = {}) {
  const hidden = new Set(dismissed);
  const seen = new Set();
  return insights
    .filter((item) => item && !hidden.has(item.id))
    .sort((a, b) => b.prioridad - a.prioridad)
    // Tras ordenar, el duplicado que sobrevive es el de mayor prioridad.
    .filter((item) => {
      const key = `${item.agenteId}:${item.tipo}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, Math.max(1, limit));
}

const CLIENT_BUILDERS = {
  mapa: (input, prefs) => candidatesForMap(input, prefs),
  lugar: (input, prefs) => candidatesForPlace(input, prefs),
  viaje: (input, prefs, now) => candidatesForTrip(input, prefs, now),
  pasaporte: (input) => candidatesForPassport(input),
  agente: (input, prefs, now) => input.agentId === 'maleta' ? candidatesForMap(input, prefs).filter((item) => item.agenteId === 'maleta') : [],
};

/**
 * Insights para las superficies que solo necesitan el contexto que envía el cliente.
 * Las superficies 'explorar' y 'sellos' las arma el servidor (ver services/agents/insights.js).
 */
function clientCandidates(input, rawPrefs = null, now = Date.now()) {
  if (!input) return [];
  const build = CLIENT_BUILDERS[input.surface];
  if (!build) return [];
  return build(input, normalizePreferences(rawPrefs ?? {}), now);
}

function buildProactiveSuggestions(input, rawPrefs = null, { now = Date.now(), limit = 1 } = {}) {
  return orquestar(clientCandidates(input, rawPrefs, now), { dismissed: input?.dismissed ?? [], limit });
}

module.exports = {
  SURFACES,
  PROACTIVE_ROLES,
  AGENT_PROACTIVE_IDS,
  METRIC_UNITS,
  CATEGORY_HINTS,
  sanitizeProactiveInput,
  normalizePreferences,
  buildProactiveSuggestions,
  clientCandidates,
  orquestar,
  insight,
};
