// Capa de contexto compartida: una sola lectura de la base por persona y ventana de tiempo.
// Todos los agentes de servidor reciben este objeto en lugar de consultar por su cuenta.
// Solo lee datos que la propia persona generó en RUTEA (pasaporte, viajes, preferencias).

const { getPassport } = require('../../repositories/passport.repository');

const CR_TZ = 'America/Costa_Rica';
const CONTEXT_TTL_MS = 5 * 60 * 1000;
const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const contextCache = new Map();

/** Fecha y hora civil de Costa Rica (sin horario de verano). */
function crClock(now) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: CR_TZ }).format(new Date(now));
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: CR_TZ, hour: '2-digit', hourCycle: 'h23' }).format(new Date(now)));
  const month = Number(today.slice(5, 7));
  const year = Number(today.slice(0, 4));
  return { today, hour, month, year, weekday: new Intl.DateTimeFormat('es-CR', { timeZone: CR_TZ, weekday: 'long' }).format(new Date(now)) };
}

/** Temporada aproximada en el Pacífico: seca de diciembre a abril, lluviosa el resto del año. */
function seasonFor(month) {
  return [12, 1, 2, 3, 4].includes(month) ? 'seca' : 'lluviosa';
}

function monthName(month) {
  return MONTHS_ES[month - 1] ?? '';
}

function deriveVisitSignals(visits, year) {
  const categoryCounts = {};
  const provinces = new Set();
  const visitedSlugs = new Set();
  const thisYear = [];
  let lastNaturePlace = null;
  for (const visit of visits) {
    if (visit.place_slug) visitedSlugs.add(visit.place_slug);
    if (visit.category) categoryCounts[visit.category] = (categoryCounts[visit.category] ?? 0) + 1;
    if (visit.province_slug) provinces.add(visit.province_slug);
    if (String(visit.visited_on ?? '').startsWith(String(year))) thisYear.push(visit);
    if (!lastNaturePlace && visit.category === 'nature' && visit.latitude != null && visit.longitude != null) {
      lastNaturePlace = { slug: visit.place_slug, name: visit.name, latitude: Number(visit.latitude), longitude: Number(visit.longitude) };
    }
  }
  const lastVisit = visits[0] ?? null;
  return {
    categoryCounts,
    visitedSlugs: [...visitedSlugs],
    provincesVisited: [...provinces],
    visitsThisYear: thisYear,
    lastProvince: lastVisit?.province_slug ?? null,
    lastNaturePlace,
  };
}

/**
 * Construye el contexto de la persona. Los errores parciales no rompen el contexto:
 * cada bloque cae a un valor vacío para que los agentes simplemente no propongan nada.
 */
async function buildUserContext(database, userId, { now = Date.now() } = {}) {
  const cached = contextCache.get(userId);
  if (cached && now - cached.at < CONTEXT_TTL_MS) return cached.value;

  const clock = crClock(now);
  const safeQuery = (sql, params) => database.query(sql, params).then((r) => r.rows).catch(() => []);

  const [visits, prefsRows, userRows, tripRows, notifRows, passport] = await Promise.all([
    safeQuery(`
      select v.place_slug, v.province_slug, v.canton_code, v.visited_on::text as visited_on,
        p.category, p.name, p.latitude, p.longitude
      from rutea.passport_visits v
      left join rutea.places p on p.slug = v.place_slug
      where v.user_id = $1
      order by v.visited_on desc, v.id desc
      limit 500
    `, [userId]),
    safeQuery(
      'select allow_personalization, interests, travel_style, accessibility_needs, agent_memory_enabled from rutea.user_preferences where user_id = $1',
      [userId],
    ),
    safeQuery('select home_province_slug, display_name from rutea.users where id = $1', [userId]),
    safeQuery(`
      select t.id, t.title, t.start_date::text as start_date
      from rutea.trips t
      where t.user_id = $1 and t.start_date >= ($2::date - 1)
      order by t.start_date
      limit 1
    `, [userId, clock.today]),
    safeQuery('select count(*)::int as unread from rutea.user_notifications where user_id = $1 and is_read = false', [userId]),
    getPassport(database, userId).catch(() => null),
  ]);

  const prefs = prefsRows[0] ?? null;
  const memoryEnabled = prefs?.agent_memory_enabled === true;
  // Recuerdos solo con consentimiento: intereses y preferencias que la persona aceptó guardar.
  const memories = memoryEnabled
    ? await safeQuery(
      `select kind, key, value from rutea.agent_memories
       where user_id = $1 and deleted_at is null and kind in ('interest', 'preference')
       order by pinned desc, updated_at desc limit 10`,
      [userId],
    )
    : [];
  const trip = tripRows[0] ?? null;
  const stops = trip
    ? await safeQuery(
      'select day_number, place_slug, latitude, longitude from rutea.trip_stops where trip_id = $1 order by day_number, id',
      [trip.id],
    )
    : [];
  const packing = trip
    ? (await safeQuery(`
      select count(*)::int as total, count(*) filter (where packed = true)::int as packed
      from rutea.packing_items where trip_id = $1
    `, [trip.id]))[0] ?? { total: 0, packed: 0 }
    : { total: 0, packed: 0 };

  const context = {
    userId,
    now,
    clock,
    season: seasonFor(clock.month),
    allowPersonalization: prefs ? prefs.allow_personalization !== false : true,
    preferences: prefs ? {
      interests: prefs.interests ?? [],
      travelStyle: prefs.travel_style ?? null,
      accessibilityNeeds: prefs.accessibility_needs ?? [],
    } : null,
    homeProvince: userRows[0]?.home_province_slug ?? null,
    displayName: userRows[0]?.display_name ?? null,
    memoryEnabled,
    memories,
    lastVisitName: visits[0]?.name ?? null,
    visitCount: visits.length,
    ...deriveVisitSignals(visits, clock.year),
    upcomingTrip: trip ? { id: trip.id, title: trip.title, startDate: trip.start_date, stops, packing } : null,
    unreadNotifications: notifRows[0]?.unread ?? 0,
    challenges: Array.isArray(passport?.challenges) ? passport.challenges : [],
  };
  if (context.lastProvince == null) context.lastProvince = context.homeProvince;

  contextCache.set(userId, { at: now, value: context });
  if (contextCache.size > 500) contextCache.delete(contextCache.keys().next().value);
  return context;
}

function clearUserContextCache() {
  contextCache.clear();
}

module.exports = {
  CR_TZ,
  buildUserContext,
  clearUserContextCache,
  crClock,
  seasonFor,
  monthName,
};
