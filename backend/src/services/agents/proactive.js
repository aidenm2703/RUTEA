// Sugerencias proactivas: el agente habla primero según la pantalla y el contexto,
// sin esperar a que la persona escriba. Reglas deterministas (sin llamadas al modelo),
// así cada vista es barata y predecible. Solo usa memoria si la persona dio consentimiento.

const SURFACES = ['mapa', 'lugar', 'viaje', 'pasaporte'];
const PROACTIVE_ROLES = ['traveler', 'admin'];
const DAY_MS = 86400000;
const TOTAL_PROVINCES = 7;

const CATEGORY_HINTS = {
  nature: { interest: /naturaleza|aves?|sendero|volcan|biodiversidad|fauna|flora/i, label: 'Naturaleza y aire libre', tip: 'Busca senderos y miradores; lleva agua y calzado cómodo.' },
  culture: { interest: /cultura|historia|patrimonio|museo|arquitectura/i, label: 'Cultura y patrimonio', tip: 'Revisa horarios de museos antes de salir.' },
  restaurant: { interest: /comida|gastronom|mercado|cocina/i, label: 'Comida local', tip: 'Pregunta por los platos del día; suele ser lo más fresco.' },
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
  if (!SURFACES.includes(surface)) return null;
  const ctx = body.context && typeof body.context === 'object' ? body.context : {};

  const nearby = Array.isArray(ctx.nearby) ? ctx.nearby.slice(0, 3).map((p) => ({
    name: clampText(p?.name, 80),
    category: clampText(p?.category, 20),
    distanceKm: toNumber(p?.distanceKm, 0, 500),
  })).filter((p) => p.name) : [];

  const forecast = ctx.forecast && typeof ctx.forecast === 'object' ? {
    rainProbability: toNumber(ctx.forecast.rainProbability, 0, 100),
    maxCelsius: toNumber(ctx.forecast.maxCelsius, -10, 60),
  } : null;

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

  return { surface, nearby, forecast, place, trip, passport };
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

function candidatesForMap(input, prefs) {
  const out = [];
  const [first] = input.nearby;
  if (first) {
    const hint = CATEGORY_HINTS[first.category];
    out.push({
      id: 'mapa-cercano', agentId: 'explorador', priority: 60 + interestBoost(first.category, prefs),
      title: `${first.name}${first.distanceKm != null ? ` · ${first.distanceKm} km` : ''}`,
      body: hint ? `${hint.label}. ${hint.tip}` : 'Abre la ficha para ver actividades y datos disponibles.',
    });
  }
  const rain = input.forecast?.rainProbability;
  if (rain != null && rain >= 60) {
    out.push({ id: 'mapa-lluvia', agentId: 'maleta', priority: 85,
      title: `Probable lluvia (${rain}%)`, body: 'Lleva impermeable y guarda tus equipos en bolsa sellada.' });
  } else if (input.forecast?.maxCelsius != null && input.forecast.maxCelsius >= 30) {
    out.push({ id: 'mapa-calor', agentId: 'maleta', priority: 70,
      title: `Calor fuerte (${Math.round(input.forecast.maxCelsius)} °C)`, body: 'Lleva agua extra, protector solar y una gorra.' });
  }
  if (first && prefs.accessibilityNeeds.length) {
    out.push({ id: 'mapa-accesible', agentId: 'accesibilidad', priority: 75,
      title: `Accesibilidad de ${first.name}`, body: 'Revisa en su ficha lo documentado antes de salir.' });
  }
  return out;
}

function candidatesForPlace(input, prefs) {
  const out = [];
  const place = input.place;
  if (!place?.name) return out;
  if (!place.hasAccessibilityData) {
    out.push({ id: 'lugar-accesible', agentId: 'accesibilidad', priority: prefs.accessibilityNeeds.length ? 90 : 65,
      title: 'Sin accesibilidad documentada', body: 'Confirma con el lugar antes de ir si necesitas rampas, baños o senderos adaptados.' });
  }
  const hint = CATEGORY_HINTS[place.category];
  if (hint) {
    out.push({ id: 'lugar-consejo', agentId: 'explorador', priority: 55 + interestBoost(place.category, prefs),
      title: `Preparar tu visita: ${hint.label}`, body: hint.tip });
  }
  out.push({ id: 'lugar-conocer', agentId: 'preguntale', priority: 40,
    title: `Antes de visitar ${place.name}`, body: 'Pregunta qué saber del lugar, horarios y cómo llegar.' });
  return out;
}

function candidatesForTrip(input, prefs, now) {
  const out = [];
  const trip = input.trip;
  if (!trip) return out;
  const days = trip.startDate ? daysUntil(trip.startDate, now) : null;
  const missing = Math.max(0, trip.packingTotal - trip.packingPacked);
  if (days != null && days >= 0 && days <= 7 && missing > 0) {
    out.push({ id: 'viaje-mochila', agentId: 'maleta', priority: 90,
      title: days === 0 ? 'Sales hoy' : `Sales en ${days} ${days === 1 ? 'día' : 'días'}`,
      body: `Te faltan ${missing} artículo${missing === 1 ? '' : 's'} por empacar en «${trip.title || 'tu viaje'}».` });
  }
  if (trip.stopsWithoutDay > 0) {
    out.push({ id: 'viaje-dias', agentId: 'itinerario', priority: 70,
      title: `${trip.stopsWithoutDay} parada${trip.stopsWithoutDay === 1 ? '' : 's'} sin día`,
      body: 'Asígnales un día para que el recorrido quede ordenado y con traslados razonables.' });
  }
  if (trip.stopsCount >= 2 && !trip.hasRoute) {
    out.push({ id: 'viaje-ruta', agentId: 'planificador', priority: 60,
      title: 'Calcula los traslados', body: 'Con dos o más paradas, la distancia y el tiempo ayudan a no sobrecargar un día.' });
  }
  if (days != null && days >= 0 && days <= 14 && trip.expensesCount === 0) {
    out.push({ id: 'viaje-gastos', agentId: 'presupuesto', priority: 50,
      title: 'Aún no registras gastos', body: 'Anota combustible y hospedaje para ver el total real frente a tu presupuesto.' });
  }
  if (prefs.travelStyle === 'relaxed' && trip.stopsCount > 3) {
    out.push({ id: 'viaje-ritmo', agentId: 'itinerario', priority: 55,
      title: 'Tu estilo es tranquilo', body: `Con ${trip.stopsCount} paradas quizá convenga quitar una para descansar.` });
  }
  return out;
}

function candidatesForPassport(input) {
  const visited = input.passport?.provincesVisited;
  if (visited == null || visited >= TOTAL_PROVINCES) return [];
  const left = TOTAL_PROVINCES - visited;
  return [{ id: 'pasaporte-provincias', agentId: 'recuerdos', priority: 40,
    title: `Te faltan ${left} ${left === 1 ? 'provincia' : 'provincias'}`,
    body: 'Elige la más cercana a tus planes y crea una nueva escapada con sello en tu pasaporte.' }];
}

/**
 * Devuelve las sugerencias más relevantes para la pantalla actual.
 * Por defecto solo una: la idea es no saturar la vista.
 */
function buildProactiveSuggestions(input, rawPrefs = null, { now = Date.now(), limit = 1 } = {}) {
  if (!input) return [];
  const prefs = normalizePreferences(rawPrefs ?? {});
  const bySurface = {
    mapa: () => candidatesForMap(input, prefs),
    lugar: () => candidatesForPlace(input, prefs),
    viaje: () => candidatesForTrip(input, prefs, now),
    pasaporte: () => candidatesForPassport(input),
  };
  const candidates = (bySurface[input.surface] ?? (() => []))();
  return candidates
    .sort((a, b) => b.priority - a.priority)
    .slice(0, Math.max(1, limit))
    .map(({ priority, ...rest }) => rest);
}

module.exports = {
  SURFACES,
  PROACTIVE_ROLES,
  sanitizeProactiveInput,
  normalizePreferences,
  buildProactiveSuggestions,
};
