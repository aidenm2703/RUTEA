// Agentes de servidor: leen la capa de contexto y proponen un insight con datos verificables.
// Cada agente devuelve [] si no tiene algo útil que decir; nunca inventa lugares, fechas ni precios.
// Los errores de un agente se aíslan: los demás siguen funcionando.

const { insight, orquestar } = require('./proactive');
const { PROFILES } = require('./profiles');
const { buildUserContext, monthName } = require('./context');

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
const FEEDBACK_WINDOW_DAYS = 365;
const SUPPRESS_AFTER_DISMISSALS = 3;
const SUPPRESS_WINDOW_DAYS = 30;
const TRIP_DETOUR_FACTOR = 1.3;
const DEFAULT_LITERS_PER_100KM = 8.5;

const crcFormat = new Intl.NumberFormat('es-CR', { style: 'currency', currency: 'CRC', maximumFractionDigits: 0 });

// ---------- Registro de agentes (también lo usa el panel de estado) ----------

const AGENTS = Object.fromEntries(Object.entries(PROFILES).map(([id, p]) => [id, {
  nombre: p.nombre,
  secciones: p.secciones,
  descripcion: p.funcion,
}]));

// ---------- Caché y hallazgos recientes ----------

const cache = new Map();
const lastFindings = new Map();

function cacheGet(key, now) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (now - entry.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function cacheSet(key, value, now) {
  if (cache.size >= CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value);
  cache.set(key, { at: now, value });
}

function rememberFindings(userId, candidates, now) {
  const byAgent = lastFindings.get(userId) ?? new Map();
  for (const item of candidates) byAgent.set(item.agenteId, { titulo: item.titulo, at: now });
  lastFindings.set(userId, byAgent);
  if (lastFindings.size > CACHE_MAX_ENTRIES) lastFindings.delete(lastFindings.keys().next().value);
}

/** Estado para el panel de Agentes: qué hace cada uno y qué descubrió por última vez. */
function agentStatus(userId, now = Date.now()) {
  const byAgent = lastFindings.get(userId) ?? new Map();
  return Object.entries(AGENTS).map(([id, meta]) => {
    const finding = byAgent.get(id);
    const fresh = finding && now - finding.at <= CACHE_TTL_MS;
    return {
      id,
      nombre: meta.nombre,
      secciones: meta.secciones,
      descripcion: meta.descripcion,
      ultimoHallazgo: fresh ? finding.titulo : null,
      activo: Boolean(fresh),
    };
  });
}

// ---------- Aprendizaje a partir de «No me interesa» ----------

async function loadFeedback(database, userId) {
  const empty = { dismissedIds: [], suppressedAgents: [] };
  if (!database || !userId) return empty;
  const [ids, suppressed] = await Promise.all([
    database.query(
      `select distinct insight_id from rutea.insight_feedback
       where user_id = $1 and created_at > now() - make_interval(days => $2)`,
      [userId, FEEDBACK_WINDOW_DAYS],
    ).then((r) => r.rows.map((row) => row.insight_id)).catch(() => []),
    database.query(
      `select agent_id from rutea.insight_feedback
       where user_id = $1 and created_at > now() - make_interval(days => $2)
       group by agent_id having count(*) >= $3`,
      [userId, SUPPRESS_WINDOW_DAYS, SUPPRESS_AFTER_DISMISSALS],
    ).then((r) => r.rows.map((row) => row.agent_id)).catch(() => []),
  ]);
  return { dismissedIds: ids, suppressedAgents: suppressed };
}

async function recordDismissal(database, userId, { id, agenteId }) {
  await database.query(
    'insert into rutea.insight_feedback (user_id, insight_id, agent_id) values ($1, $2, $3)',
    [userId, id, agenteId],
  );
}

// ---------- Utilidades ----------

function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const CATEGORY_LABEL = { nature: 'naturaleza', culture: 'cultura', restaurant: 'comida local' };

// ---------- Agentes ----------

/** Explorador: lugar editorial sin visitar, de la categoría que más visita, en una provincia nueva si se puede. */
async function explorador(ctx, { database }) {
  if (!ctx.allowPersonalization) return [];
  const out = [];
  const topCategory = Object.entries(ctx.categoryCounts).sort((a, b) => b[1] - a[1])[0];

  if (!topCategory) {
    const { rows: [place] } = await database.query(`
      select slug, name, province_slug from rutea.places
      where evidence_kind = 'editorial' and not (province_slug = any($1::text[]))
      order by reviewed_on desc nulls last, slug limit 1
    `, [ctx.provincesVisited]);
    if (place) {
      out.push(insight({
        id: `explorar-inicio-${place.slug}`, agenteId: 'explorador', tipo: 'destino', prioridad: 45,
        titulo: place.name,
        mensaje: 'Un buen primer sello: está en el catálogo editorial verificado de RUTEA.',
        porqueTeLoDigo: 'Todavía no tienes visitas registradas en tu pasaporte.',
        accion: { tipo: 'ver-lugar', etiqueta: 'Ver en el mapa', slug: place.slug },
      }));
    }
    return out;
  }

  const [category, visits] = topCategory;
  const { rows: [place] } = await database.query(`
    select p.slug, p.name, p.province_slug from rutea.places p
    where p.evidence_kind = 'editorial' and p.category = $1
      and not (p.slug = any($2::text[]))
    order by (p.province_slug = any($3::text[])) asc, p.reviewed_on desc nulls last, p.slug
    limit 1
  `, [category, ctx.visitedSlugs, ctx.provincesVisited]);
  if (place) {
    out.push(insight({
      id: `explorar-${place.slug}`, agenteId: 'explorador', tipo: 'destino', prioridad: 75,
      titulo: place.name,
      mensaje: `Tus visitas se inclinan por ${CATEGORY_LABEL[category] ?? 'este tipo de lugar'}, y este lugar aún no está en tu pasaporte.`,
      porqueTeLoDigo: `Has visitado ${visits} lugar${visits === 1 ? '' : 'es'} de ${CATEGORY_LABEL[category] ?? 'esta categoría'}.`,
      accion: { tipo: 'ver-lugar', etiqueta: 'Ver en el mapa', slug: place.slug },
    }));
  }

  // Hueco: una categoría que todavía no tiene ninguna visita.
  const gap = ['nature', 'culture', 'restaurant'].find((c) => !ctx.categoryCounts[c]);
  if (gap) {
    const { rows: [gapPlace] } = await database.query(`
      select slug, name from rutea.places
      where evidence_kind = 'editorial' and category = $1 and not (slug = any($2::text[]))
      order by reviewed_on desc nulls last, slug limit 1
    `, [gap, ctx.visitedSlugs]);
    if (gapPlace) {
      out.push(insight({
        id: `explorar-hueco-${gap}`, agenteId: 'explorador', tipo: 'hueco', prioridad: 55,
        titulo: `Aún no pruebas ${CATEGORY_LABEL[gap]}`,
        mensaje: `${gapPlace.name} es un buen punto para empezar.`,
        porqueTeLoDigo: `Tu pasaporte no tiene ningún lugar de ${CATEGORY_LABEL[gap]}.`,
        accion: { tipo: 'ver-lugar', etiqueta: 'Ver en el mapa', slug: gapPlace.slug },
      }));
    }
  }
  return out;
}

/** Eventos: solo eventos gratis de la base curada, en los próximos 7 días, en la provincia más reciente. */
async function eventos(ctx, { database }) {
  if (!ctx.lastProvince) return [];
  const { rows: [event] } = await database.query(`
    select slug, title, venue, start_date::text as start_date, end_date::text as end_date
    from rutea.events
    where end_date >= $1::date and start_date <= ($1::date + 7)
      and coalesce(is_free, false) = true and province_slug = $2
    order by start_date, title limit 1
  `, [ctx.clock.today, ctx.lastProvince]);
  if (!event) return [];
  return [insight({
    id: `evento-${event.slug}`, agenteId: 'eventos', tipo: 'evento', prioridad: 78,
    titulo: event.title,
    mensaje: `Gratis en ${event.venue}, del ${event.start_date} al ${event.end_date}.`,
    porqueTeLoDigo: 'Es gratis, cae en los próximos 7 días y es en la provincia donde estuviste por última vez.',
    accion: { tipo: 'abrir-comunidad', etiqueta: 'Ver agenda' },
  })];
}

/** Planificador: estimación de gasolina para el viaje guardado más cercano (línea recta × 1,3). */
async function planificador(ctx, { database }) {
  const trip = ctx.upcomingTrip;
  const stops = (trip?.stops ?? []).filter((s) => s.latitude != null && s.longitude != null)
    .map((s) => ({ latitude: Number(s.latitude), longitude: Number(s.longitude) }));
  if (!trip || stops.length < 2) return [];

  const { rows: [fuel] } = await database.query(
    "select price_crc from rutea.fuel_prices where product_id = 'SUPER' order by fecha desc limit 1",
  ).catch(() => ({ rows: [] }));
  if (!fuel?.price_crc) return [];

  let km = 0;
  for (let i = 1; i < stops.length; i += 1) km += haversineKm(stops[i - 1], stops[i]);
  km *= TRIP_DETOUR_FACTOR;
  const cost = (km / 100) * DEFAULT_LITERS_PER_100KM * Number(fuel.price_crc);
  const daysAway = Math.ceil((Date.parse(trip.startDate) - ctx.now) / 86400000);

  return [insight({
    id: `plan-${trip.id}`, agenteId: 'planificador', tipo: 'costo',
    prioridad: 70 + (daysAway >= 0 && daysAway <= 7 ? 10 : 0),
    titulo: `Gasolina estimada para «${trip.title || 'tu viaje'}»`,
    mensaje: `Unos ${crcFormat.format(Math.round(cost))} de gasolina para ${stops.length} paradas (≈${Math.round(km)} km).`,
    porqueTeLoDigo: 'Estimación en línea recta × 1,3, con 8,5 L/100 km y el precio SUPER más reciente de RECOPE.',
    accion: { tipo: 'abrir-viajes', etiqueta: 'Ver ruta' },
  })];
}

/** Sellos: la colección más cerca de completarse (a partir del 50 %), con el mismo conteo del pasaporte. */
async function sellos(ctx) {
  const next = ctx.challenges
    .filter((c) => !c.completed && Number(c.threshold) > 0)
    .map((c) => ({ ...c, current: Number(c.current_value) || 0, ratio: (Number(c.current_value) || 0) / Number(c.threshold) }))
    .filter((c) => c.ratio >= 0.5)
    .sort((a, b) => b.ratio - a.ratio || a.threshold - b.threshold)[0];
  if (!next) return [];

  const left = Number(next.threshold) - next.current;
  const unit = left === 1 ? (SINGULAR_UNITS[next.metric] ?? 'paso') : (PLURAL_UNITS[next.metric] ?? 'pasos');
  return [insight({
    id: `sellos-${next.slug}`, agenteId: 'sellos', tipo: 'coleccion',
    prioridad: 60 + Math.round(next.ratio * 30),
    titulo: `Estás cerca de «${next.title}»`,
    mensaje: `Te faltan ${left} ${unit} para completar esta colección.`,
    porqueTeLoDigo: `Llevas ${next.current} de ${next.threshold} en el reto «${next.title}».`,
    accion: { tipo: 'ver-sellos', etiqueta: 'Ver mi colección' },
  })];
}

const PLURAL_UNITS = {
  places: 'lugares', cantons: 'cantones', provinces: 'provincias', nature_places: 'lugares de naturaleza',
  culture_places: 'lugares culturales', restaurant_places: 'lugares de comida', accessible_places: 'lugares accesibles',
  reviews_count: 'reseñas',
};
const SINGULAR_UNITS = {
  places: 'lugar', cantons: 'cantón', provinces: 'provincia', nature_places: 'lugar de naturaleza',
  culture_places: 'lugar cultural', restaurant_places: 'lugar de comida', accessible_places: 'lugar accesible',
  reviews_count: 'reseña',
};

/** Biodiversidad: especies registradas (iNaturalist) cerca de la última visita de naturaleza. */
async function biodiversidad(ctx, { biodiversity }) {
  const place = ctx.lastNaturePlace;
  if (!place || !biodiversity) return [];
  const data = await biodiversity.explore({ lat: place.latitude, lon: place.longitude }).catch(() => null);
  const names = [...new Set((data?.inaturalist ?? []).map((r) => r.commonName).filter((n) => n && n !== 'Especie registrada'))].slice(0, 3);
  if (!names.length) return [];
  return [insight({
    id: `bio-${place.slug}`, agenteId: 'biodiversidad', tipo: 'especies', prioridad: 62,
    titulo: `Registros recientes cerca de ${place.name}`,
    mensaje: `iNaturalist registra ${names.join(', ')}.`,
    porqueTeLoDigo: `Tu última visita de naturaleza fue a ${place.name}; estamos en temporada ${ctx.season} (${monthName(ctx.clock.month)}).`,
    accion: { tipo: 'abrir-biodiversidad', etiqueta: 'Explorar biodiversidad' },
  })];
}

/** Resumen anual: datos del año en curso tomados del pasaporte. */
async function resumen(ctx) {
  const visits = ctx.visitsThisYear;
  if (!visits.length) return [];
  const places = new Set(visits.map((v) => v.place_slug).filter(Boolean)).size;
  const provinces = new Set(visits.map((v) => v.province_slug).filter(Boolean)).size;
  const byMonth = {};
  for (const v of visits) {
    const m = Number(String(v.visited_on).slice(5, 7));
    if (m) byMonth[m] = (byMonth[m] ?? 0) + 1;
  }
  const [topMonth] = Object.entries(byMonth).sort((a, b) => b[1] - a[1])[0] ?? [];
  return [insight({
    id: `resumen-${ctx.clock.year}`, agenteId: 'recuerdos', tipo: 'resumen', prioridad: 50,
    titulo: `Tu ${ctx.clock.year} en RUTEA`,
    mensaje: `Llevas ${places} ${places === 1 ? 'lugar' : 'lugares'} en ${provinces} ${provinces === 1 ? 'provincia' : 'provincias'} este año.`,
    porqueTeLoDigo: topMonth
      ? `Tu mes más activo fue ${monthName(Number(topMonth))}, según tus visitas registradas.`
      : 'Calculado con tus visitas registradas en el pasaporte.',
    accion: { tipo: 'abrir-resumen', etiqueta: 'Ver resumen anual' },
  })];
}

/** Cultura: una expresión del glosario de la provincia más reciente, con su fuente. */
async function cultura(ctx, { database }) {
  if (!ctx.lastProvince) return [];
  const { rows: [term] } = await database.query(`
    select slug, expression, usage_notes from rutea.glossary
    where province_slug = $1 order by reviewed_on desc, slug limit 1
  `, [ctx.lastProvince]);
  if (!term) return [];
  return [insight({
    id: `glosario-${term.slug}`, agenteId: 'cultura', tipo: 'jerga', prioridad: 58,
    titulo: `Aquí se dice «${term.expression}»`,
    mensaje: String(term.usage_notes).slice(0, 200),
    porqueTeLoDigo: 'Es una expresión de la provincia donde estuviste por última vez.',
    accion: { tipo: 'abrir-glosario', etiqueta: 'Ver glosario' },
  })];
}

async function itinerario(ctx) {
  const trip = ctx.upcomingTrip;
  if (!trip || trip.stops.length < 2) return [];
  const withoutDay = trip.stops.filter((stop) => !stop.day_number).length;
  if (!withoutDay) return [];
  return [insight({
    id: `itinerario-paradas-${trip.id}`, agenteId: 'itinerario', tipo: 'itinerario', prioridad: 76,
    titulo: `${withoutDay} parada${withoutDay === 1 ? '' : 's'} sin día asignado`,
    mensaje: 'Agrúpalas por jornada para reducir traslados y dejar tiempo para disfrutar cada lugar.',
    porqueTeLoDigo: `Tu viaje «${trip.title || 'próximo viaje'}» ya tiene ${trip.stops.length} paradas guardadas.`,
    accion: { tipo: 'abrir-viajes', etiqueta: 'Ordenar itinerario' },
  })];
}

async function maleta(ctx) {
  const trip = ctx.upcomingTrip;
  if (!trip) return [];
  const days = Math.ceil((Date.parse(trip.startDate) - ctx.now) / 86400000);
  if (days < 0 || days > 7) return [];
  const total = Number(trip.packing?.total) || 0;
  const packed = Number(trip.packing?.packed) || 0;
  const missing = Math.max(0, total - packed);
  if (total && !missing) return [];
  return [insight({
    id: `maleta-lista-${trip.id}`, agenteId: 'maleta', tipo: 'equipaje', prioridad: 82,
    titulo: days === 0 ? 'Tu viaje es hoy' : `Tu viaje empieza en ${days} día${days === 1 ? '' : 's'}`,
    mensaje: total ? `Te faltan ${missing} artículos por marcar como empacados.` : 'Aún no has creado la lista de equipaje; prepárala según el clima de tu destino.',
    porqueTeLoDigo: `Detecté la fecha de salida de «${trip.title || 'tu viaje'}» en tus viajes guardados.`,
    accion: { tipo: 'abrir-viajes', etiqueta: 'Revisar equipaje' },
  })];
}

async function accesibilidad(ctx, { database }) {
  const trip = ctx.upcomingTrip;
  const needs = ctx.preferences?.accessibilityNeeds ?? [];
  if (!trip || !needs.length) return [];
  const { rows: [place] } = await database.query(`
    select p.slug, p.name
    from rutea.trip_stops s join rutea.places p on p.slug = s.place_slug
    where s.trip_id = $1 and coalesce(cardinality(p.accessibility_features), 0) = 0
    order by s.stop_order limit 1
  `, [trip.id]).catch(() => ({ rows: [] }));
  if (!place) return [];
  return [insight({
    id: `accesibilidad-confirmar-${place.slug}`, agenteId: 'accesibilidad', tipo: 'accesibilidad', prioridad: 88,
    titulo: `Confirma el acceso a ${place.name}`,
    mensaje: 'La ficha no tiene datos de accesibilidad documentados. Contacta el lugar antes de salir para confirmar las condiciones que necesitas.',
    porqueTeLoDigo: 'Guardaste necesidades de accesibilidad y este lugar aparece en tu próximo viaje.',
    accion: { tipo: 'abrir-viajes', etiqueta: 'Revisar parada' },
  })];
}

async function moderacion(_ctx, { database, role }) {
  if (!['admin', 'moderator'].includes(role)) return [];
  const tables = ['reviews', 'shared_routes', 'community_photos', 'place_corrections', 'business_claims'];
  const counts = await Promise.all(tables.map((table) => database.query(
    `select count(*)::int as total from rutea.${table} where status = 'pendiente'`,
  ).then((result) => Number(result.rows[0]?.total) || 0).catch(() => 0)));
  const pending = counts.reduce((sum, count) => sum + count, 0);
  if (!pending) return [];
  return [insight({
    id: 'moderacion-pendiente', agenteId: 'moderacion', tipo: 'revision', prioridad: 90,
    titulo: `${pending} contenido${pending === 1 ? '' : 's'} espera${pending === 1 ? '' : 'n'} revisión`,
    mensaje: 'Revisa las publicaciones pendientes para que la información de la comunidad siga siendo útil y confiable.',
    porqueTeLoDigo: 'Conteo actual de reseñas, rutas, fotos, correcciones y solicitudes de negocio pendientes.',
    accion: { tipo: 'abrir-moderacion', etiqueta: 'Revisar contenido' },
  })];
}

async function privacidad(ctx, { role }) {
  if (!['admin', 'auditor'].includes(role) || !ctx.memoryEnabled) return [];
  return [insight({
    id: 'privacidad-memoria-activa', agenteId: 'privacidad', tipo: 'privacidad', prioridad: 45,
    titulo: 'Tus recuerdos de viaje están activos',
    mensaje: 'Revisa qué preferencias y gustos se guardaron; puedes corregirlos o borrarlos desde Ajustes.',
    porqueTeLoDigo: 'La memoria personal está activada en tus preferencias.',
    accion: { tipo: 'abrir-ajustes', etiqueta: 'Revisar privacidad' },
  })];
}

const AGENT_INSIGHT_AGENTS = {
  preguntale: [explorador, cultura],
  itinerario: [itinerario, planificador],
  accesibilidad: [accesibilidad],
  maleta: [maleta],
  presupuesto: [planificador],
  recuerdos: [resumen],
  explorador: [explorador],
  eventos: [eventos],
  planificador: [planificador],
  cultura: [cultura],
  biodiversidad: [biodiversidad],
  sellos: [sellos],
  moderacion: [moderacion],
  privacidad: [privacidad],
};

const SERVER_SURFACE_AGENTS = {
  explorar: [explorador],
  sellos: [sellos],
  viaje: [planificador],
  comunidad: [eventos, cultura],
  notificaciones: [eventos],
  biodiversidad: [biodiversidad],
  resumen: [resumen],
  glosario: [cultura],
  agente: [],
};

const SERVER_SURFACES = Object.keys(SERVER_SURFACE_AGENTS);

/**
 * Corre los agentes de servidor de una superficie y devuelve sus candidatos.
 * Caché corta por usuario y superficie. Cualquier fallo de un agente se aísla.
 */
async function serverSurfaceInsights(surface, { database, userId, agentId = null, role = null, biodiversity = null, now = Date.now() }) {
  const key = `${userId}|${surface}|${agentId ?? ''}|${role ?? ''}`;
  const hit = cacheGet(key, now);
  if (hit) return hit;

  const ctx = await buildUserContext(database, userId, { now });
  const agents = surface === 'agente'
    ? AGENT_INSIGHT_AGENTS[agentId] ?? []
    : SERVER_SURFACE_AGENTS[surface] ?? [];
  const results = await Promise.all(agents.map((agent) => agent(ctx, { database, biodiversity, role }).catch(() => [])));
  const candidates = results.flat();

  rememberFindings(userId, candidates, now);
  cacheSet(key, candidates, now);
  return candidates;
}

/** Quita agentes que la persona ha rechazado repetidamente y luego el orquestador decide. */
function decide(candidates, { dismissed = [], suppressedAgents = [], limit = 1 }) {
  const muted = new Set(suppressedAgents);
  return orquestar(candidates.filter((c) => !muted.has(c.agenteId)), { dismissed, limit });
}

module.exports = {
  AGENTS,
  SERVER_SURFACES,
  serverSurfaceInsights,
  agentStatus,
  loadFeedback,
  recordDismissal,
  decide,
  // Para pruebas unitarias de cada agente.
  agents: { explorador, eventos, planificador, itinerario, maleta, accesibilidad, moderacion, privacidad, biodiversidad, sellos, resumen, cultura },
  haversineKm,
  _clearCaches() {
    cache.clear();
    lastFindings.clear();
  },
};
