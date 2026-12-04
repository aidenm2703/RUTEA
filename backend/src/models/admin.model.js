const roles = new Set(['traveler', 'business', 'moderator', 'auditor', 'admin']);
const collections = {
  places: { table: 'rutea.places', key: 'slug', fields: ['slug', 'province_slug', 'canton_code', 'name', 'visit_notes', 'reviewed_on', 'category', 'subtype', 'latitude', 'longitude', 'address', 'hours', 'services', 'cuisine_codes', 'accessibility_features', 'evidence_kind', 'google_place_id', 'match_status', 'menu_url', 'menu_preview', 'vegetarian_options', 'meat_options', 'vegan_menu'] },
  glossary: { table: 'rutea.glossary', key: 'slug', fields: ['slug', 'province_slug', 'expression', 'language', 'usage_notes', 'source_url', 'reviewed_on'] },
  badges: { table: 'rutea.badges', key: 'slug', fields: ['slug', 'name', 'metric', 'threshold'] },
  stamps: { table: 'rutea.stamp_definitions', key: 'slug', fields: ['slug', 'title', 'description', 'collection', 'rarity', 'shape', 'tone', 'is_secret', 'country_code', 'condition_type', 'condition_key', 'threshold'] },
  events: { table: 'rutea.events', key: 'slug', fields: ['slug', 'title', 'category', 'province_slug', 'canton_code', 'venue', 'address', 'latitude', 'longitude', 'start_date', 'end_date', 'is_free', 'price_notes', 'family_friendly', 'description', 'source_name', 'source_url', 'reviewed_on'] },
};

function cleanSearch(value) { return String(value ?? '').trim().slice(0, 100); }
async function listUsers(database, search = '') {
  const q = cleanSearch(search);
  const { rows } = await database.query(`select id, email, display_name, role, email_verified_at, auth_provider
    from rutea.users where $1 = '' or email ilike '%' || $1 || '%' or display_name ilike '%' || $1 || '%'
    order by email limit 200`, [q]);
  return rows;
}
async function updateUser(database, id, { role, displayName }) {
  const { rows } = await database.query(`update rutea.users set role=$2, display_name=$3
    where id=$1 returning id, email, display_name, role, email_verified_at, auth_provider`, [id, role, displayName]);
  return rows[0] ?? null;
}
async function deleteUser(database, id) {
  const { rows } = await database.query('delete from rutea.users where id=$1 returning id, email', [id]);
  return rows[0] ?? null;
}
async function listCollection(database, name, search = '') {
  const collection = collections[name];
  if (!collection) throw new Error('Colección administrativa inválida');
  const q = cleanSearch(search);
  const { rows } = await database.query(`select t.* from ${collection.table} t
    where $1 = '' or t.${collection.key} ilike '%' || $1 || '%' or to_jsonb(t)::text ilike '%' || $1 || '%'
    order by t.${collection.key} limit 300`, [q]);
  return rows;
}
function normalizeValue(key, value) {
  if (value === '' && key === 'reviewed_on') return new Date().toISOString().slice(0, 10);
  if (value === '') return null;
  if (['services', 'cuisine_codes', 'accessibility_features'].includes(key)) {
    return Array.isArray(value) ? value : String(value).split(',').map((item) => item.trim()).filter(Boolean);
  }
  if (key === 'menu_preview') return typeof value === 'string' ? JSON.parse(value || '[]') : value;
  if (['canton_code', 'threshold', 'latitude', 'longitude'].includes(key)) return value == null ? null : Number(value);
  if (['is_secret', 'vegetarian_options', 'meat_options', 'is_free', 'family_friendly'].includes(key)) {
    return value == null ? null : value === true || value === 'true';
  }
  return value;
}
function valuesFor(collection, input, { partial = false } = {}) {
  const definition = collections[collection];
  if (!definition) throw new Error('Colección administrativa inválida');
  const fields = definition.fields.filter((field) => Object.hasOwn(input ?? {}, field) && (!partial || field !== definition.key));
  return { fields, values: fields.map((field) => normalizeValue(field, input[field])) };
}
async function createCollectionItem(database, name, input) {
  const definition = collections[name];
  const { fields, values } = valuesFor(name, input);
  if (!fields.includes(definition.key)) throw new Error(`El campo ${definition.key} es obligatorio`);
  const placeholders = fields.map((_, i) => `$${i + 1}`);
  const { rows } = await database.query(`insert into ${definition.table} (${fields.join(',')}) values (${placeholders.join(',')}) returning *`, values);
  return rows[0];
}
async function updateCollectionItem(database, name, id, input) {
  const definition = collections[name];
  const { fields, values } = valuesFor(name, input, { partial: true });
  if (!fields.length) throw new Error('No hay campos editables en la solicitud');
  const assignments = fields.map((field, index) => `${field}=$${index + 2}`);
  const { rows } = await database.query(`update ${definition.table} set ${assignments.join(',')} where ${definition.key}=$1 returning *`, [id, ...values]);
  return rows[0] ?? null;
}
async function deleteCollectionItem(database, name, id) {
  const definition = collections[name];
  const { rows } = await database.query(`delete from ${definition.table} where ${definition.key}=$1 returning ${definition.key}`, [id]);
  return rows[0] ?? null;
}
async function overview(database) {
  const count = async (table) => {
    const { rows } = await database.query(`select count(*)::int as total from ${table}`);
    return rows[0].total;
  };
  const [users, places, glossary, events, badges, stamps, trips, reports] = await Promise.all([
    count('rutea.users'), count('rutea.places'), count('rutea.glossary'), count('rutea.events'),
    count('rutea.badges'), count('rutea.stamp_definitions'), count('rutea.trips'), count('rutea.review_reports'),
  ]);
  return { users, places, glossary, events, badges, stamps, trips, reports };
}
async function analytics(database) {
  const [searches, popularPlaces, visitsByMonth, usersByRole] = await Promise.all([
    database.query(`select search_term, count(*)::int as searches
      from rutea.admin_search_analytics where event_type='search' and search_term <> ''
      group by search_term order by searches desc, search_term limit 8`),
    database.query(`select p.slug, p.name, p.province_slug,
      count(*) filter (where a.event_type='place_view')::int as views,
      count(*) filter (where a.event_type='search_match')::int as search_hits,
      count(*)::int as activity
      from rutea.admin_search_analytics a join rutea.places p on p.slug=a.place_slug
      group by p.slug,p.name,p.province_slug order by activity desc,p.name limit 10`),
    database.query(`select to_char(months.month, 'YYYY-MM') as month, count(v.id)::int as visits
      from generate_series(date_trunc('month', current_date) - interval '5 months', date_trunc('month', current_date), interval '1 month') months(month)
      left join rutea.visits v on date_trunc('month', v.visited_on)::date=months.month::date
      group by months.month order by months.month`),
    database.query(`select role, count(*)::int as total from rutea.users group by role order by role`),
  ]);
  return { searches: searches.rows, popularPlaces: popularPlaces.rows, visitsByMonth: visitsByMonth.rows, usersByRole: usersByRole.rows };
}
async function listIntegrationLogs(database) {
  const { rows } = await database.query('select id, api, endpoint, status, ms, fecha from rutea.integration_logs order by fecha desc limit 100');
  return rows;
}
async function listReviews(database, status = '') {
  const { rows } = await database.query(`select r.id, r.user_id, u.display_name, u.email, r.place_slug, p.name as place_name,
    r.rating, r.comment, r.status, r.moderation_note, r.created_at,
    count(rr.review_id)::int as reports
    from rutea.reviews r join rutea.users u on u.id=r.user_id join rutea.places p on p.slug=r.place_slug
    left join rutea.review_reports rr on rr.review_id=r.id
    where $1='' or r.status=$1 group by r.id,u.display_name,u.email,p.name order by reports desc,r.created_at desc limit 200`, [status]);
  return rows;
}
async function moderateReview(database, id, status, note) {
  const { rows } = await database.query(`update rutea.reviews set status=$2, moderation_note=$3
    where id=$1 returning id, place_slug, rating, status, moderation_note`, [id, status, note || null]);
  return rows[0] ?? null;
}
async function deleteReview(database, id) {
  const { rows } = await database.query('delete from rutea.reviews where id=$1 returning id', [id]);
  return rows[0] ?? null;
}
async function logAdminAction(database, actor, action, entity, entityId, metadata = {}) {
  await database.query(`insert into rutea.admin_action_logs (actor_user_id, action, entity, entity_id, metadata)
    values ($1,$2,$3,$4,$5::jsonb)`, [actor, action, entity, String(entityId ?? ''), JSON.stringify(metadata)]);
}
async function listAdminActions(database) {
  const { rows } = await database.query(`select l.id, l.action, l.entity, l.entity_id, l.metadata, l.created_at,
    u.display_name as actor_name, u.email as actor_email from rutea.admin_action_logs l
    left join rutea.users u on u.id=l.actor_user_id order by l.created_at desc limit 100`);
  return rows;
}

module.exports = { roles, collections, listUsers, updateUser, deleteUser, listCollection, createCollectionItem,
  updateCollectionItem, deleteCollectionItem, overview, listIntegrationLogs, listReviews, moderateReview,
  deleteReview, logAdminAction, listAdminActions, analytics };
