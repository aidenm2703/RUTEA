// Insights que el servidor calcula con los datos de la persona: Explorador (Adónde ir) y Sellos.
// Son consultas simples y deterministas. Si algo falla o no hay datos, devuelve [] sin error,
// para que la tarjeta se oculte en vez de mostrar un mensaje molesto.

const { getPassport } = require('../../repositories/passport.repository');
const { CATEGORY_HINTS, METRIC_UNITS, insight } = require('./proactive');

const SINGULAR_UNITS = {
  places: 'lugar', cantons: 'cantón', provinces: 'provincia', nature_places: 'lugar de naturaleza',
  culture_places: 'lugar cultural', restaurant_places: 'lugar de comida', accessible_places: 'lugar accesible',
  reviews_count: 'reseña',
};

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
const cache = new Map();

function cacheKey(userId, surface) {
  return `${userId}|${surface}`;
}

function cacheGet(userId, surface, now = Date.now()) {
  const entry = cache.get(cacheKey(userId, surface));
  if (!entry) return null;
  if (now - entry.at > CACHE_TTL_MS) {
    cache.delete(cacheKey(userId, surface));
    return null;
  }
  return entry.value;
}

function cacheSet(userId, surface, value, now = Date.now()) {
  if (cache.size >= CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value);
  cache.set(cacheKey(userId, surface), { at: now, value });
}

/** Solo para pruebas. */
function clearInsightCache() {
  cache.clear();
}

function categoryLabel(category) {
  return CATEGORY_HINTS[category]?.label?.toLowerCase() ?? 'este tipo de lugar';
}

/**
 * Explorador: a partir de la categoría que más visita la persona, propone un lugar editorial
 * que todavía no tiene en el pasaporte. Prefiere provincias donde aún no tiene sellos.
 * Respeta la preferencia de personalización (si la desactivó, no usa su historial).
 */
async function explorerInsights(database, userId, allowPersonalization) {
  if (allowPersonalization === false) return [];
  const { rows: [top] } = await database.query(`
    select p.category, count(*)::int as visits
    from rutea.passport_visits v
    join rutea.places p on p.slug = v.place_slug
    where v.user_id = $1 and v.place_slug is not null and p.category is not null
    group by p.category
    order by visits desc, p.category
    limit 1
  `, [userId]);

  if (!top) return [];

  const { rows: [place] } = await database.query(`
    select p.slug, p.name, p.province_slug, p.category
    from rutea.places p
    where p.evidence_kind = 'editorial'
      and p.category = $2
      and not exists (
        select 1 from rutea.passport_visits v
        where v.user_id = $1 and v.place_slug = p.slug
      )
    order by (p.province_slug in (
        select province_slug from rutea.passport_visits where user_id = $1 and province_slug is not null
      )) asc,
      p.reviewed_on desc nulls last,
      p.slug
    limit 1
  `, [userId, top.category]);

  if (!place) return [];

  return [insight({
    id: `explorar-${place.slug}`,
    agenteId: 'explorador',
    tipo: 'destino',
    prioridad: 75,
    titulo: place.name,
    mensaje: `Tus visitas se inclinan por ${categoryLabel(top.category)}, y este lugar aún no está en tu pasaporte.`,
    porqueTeLoDigo: `Has visitado ${top.visits} lugar${top.visits === 1 ? '' : 'es'} de ${categoryLabel(top.category)}.`,
    accion: { tipo: 'ver-lugar', etiqueta: 'Ver en el mapa', slug: place.slug },
  })];
}

/**
 * Sellos: detecta el reto de la colección que está más cerca de completarse (a partir del 50 %).
 * Usa el mismo cálculo que la pantalla de pasaporte, así que el número siempre coincide.
 */
async function sellosInsights(database, userId) {
  const passport = await getPassport(database, userId);
  const challenges = Array.isArray(passport?.challenges) ? passport.challenges : [];

  const pending = challenges
    .filter((c) => !c.completed && Number(c.threshold) > 0)
    .map((c) => ({ ...c, current: Number(c.current_value) || 0, ratio: (Number(c.current_value) || 0) / Number(c.threshold) }))
    .filter((c) => c.ratio >= 0.5)
    .sort((a, b) => b.ratio - a.ratio || a.threshold - b.threshold);

  const [next] = pending;
  if (!next) return [];

  const left = Number(next.threshold) - next.current;
  const unit = left === 1 ? (SINGULAR_UNITS[next.metric] ?? 'paso') : (METRIC_UNITS[next.metric] ?? 'pasos');
  return [insight({
    id: `sellos-${next.slug}`,
    agenteId: 'sellos',
    tipo: 'coleccion',
    prioridad: 60 + Math.round(next.ratio * 30),
    titulo: `Estás cerca de «${next.title}»`,
    mensaje: `Te faltan ${left} ${unit} para completar esta colección.`,
    porqueTeLoDigo: `Llevas ${next.current} de ${next.threshold} en el reto «${next.title}».`,
    accion: { tipo: 'ver-sellos', etiqueta: 'Ver mi colección' },
  })];
}

/**
 * Devuelve los insights candidatos del servidor para una superficie.
 * Usa caché corta por usuario. Cualquier error produce [] (fallback silencioso).
 */
async function serverSurfaceInsights(surface, { database, userId, allowPersonalization, now = Date.now() }) {
  const cached = cacheGet(userId, surface, now);
  if (cached) return cached;
  let candidates = [];
  try {
    if (surface === 'explorar') candidates = await explorerInsights(database, userId, allowPersonalization);
    else if (surface === 'sellos') candidates = await sellosInsights(database, userId);
  } catch {
    return [];
  }
  cacheSet(userId, surface, candidates, now);
  return candidates;
}

const SERVER_SURFACES = ['explorar', 'sellos'];

module.exports = {
  SERVER_SURFACES,
  serverSurfaceInsights,
  explorerInsights,
  sellosInsights,
  clearInsightCache,
};
