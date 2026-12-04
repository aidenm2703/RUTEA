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
async function catalogQuality(database) {
  const [summary, places] = await Promise.all([
    database.query(`select count(*)::int as total,
      count(*) filter (where p.latitude is null or p.longitude is null)::int as missing_coordinates,
      count(*) filter (where p.reviewed_on is null or p.reviewed_on < current_date - interval '365 days')::int as pending_review,
      count(*) filter (where not exists (select 1 from rutea.place_links l where l.place_slug=p.slug and l.kind in ('official_site','source')))::int as missing_sources
      from rutea.places p`),
    database.query(`select p.slug,p.name,p.province_slug,p.latitude,p.longitude,p.reviewed_on,
      not exists(select 1 from rutea.place_links l where l.place_slug=p.slug and l.kind in ('official_site','source')) as missing_source
      from rutea.places p where p.latitude is null or p.longitude is null or p.reviewed_on is null or p.reviewed_on < current_date - interval '365 days'
      or not exists(select 1 from rutea.place_links l where l.place_slug=p.slug and l.kind in ('official_site','source'))
      order by p.reviewed_on nulls first,p.name limit 200`),
  ]);
  return { summary: summary.rows[0], places: places.rows };
}
async function listTrips(database, search = '') {
  const q = cleanSearch(search);
  const { rows } = await database.query(`select t.id,t.title,t.start_date,t.end_date,t.created_at,
    u.display_name,u.email,count(distinct s.id)::int as stops
    from rutea.trips t join rutea.users u on u.id=t.user_id
    left join rutea.trip_stops s on s.trip_id=t.id
    where $1='' or t.title ilike '%' || $1 || '%' or u.email ilike '%' || $1 || '%'
    group by t.id,u.display_name,u.email order by t.created_at desc limit 200`, [q]);
  return rows;
}
async function updateTrip(database, id, { title, startDate, endDate }) {
  const { rows } = await database.query(`update rutea.trips set title=$2,start_date=$3,end_date=$4
    where id=$1 returning id,title,start_date,end_date`, [id,title,startDate,endDate]);
  return rows[0] ?? null;
}
async function deleteTrip(database, id) {
  const { rows } = await database.query('delete from rutea.trips where id=$1 returning id,title', [id]);
  return rows[0] ?? null;
}
async function exportCollection(database, name) {
  const queries = {
    places: 'select slug,name,province_slug,canton_code,category,subtype,address,latitude,longitude,reviewed_on,evidence_kind from rutea.places order by province_slug,name',
    glossary: 'select slug,expression,language,province_slug,usage_notes,source_url,reviewed_on from rutea.glossary order by expression',
    badges: 'select slug,name,metric,threshold from rutea.badges order by name',
    stamps: 'select slug,title,description,collection,rarity,condition_type,condition_key,threshold,is_secret from rutea.stamp_definitions order by collection,title',
    events: 'select slug,title,category,province_slug,venue,address,start_date,end_date,is_free,source_name,source_url from rutea.events order by start_date,title',
  };
  if (!queries[name]) throw new Error('Exportación no permitida');
  const { rows } = await database.query(queries[name]);
  return rows;
}
async function listIntegrationLogs(database) {
  const { rows } = await database.query('select id, api, endpoint, status, ms, fecha from rutea.integration_logs order by fecha desc limit 100');
  return rows;
}
async function listCommunityQueue(database) {
  const [routes, photos, corrections, claims] = await Promise.all([
    database.query(`select r.id,r.title,r.summary,r.theme,r.province_slug,r.duration_days,r.created_at,u.display_name as author_name
      from rutea.shared_routes r join rutea.users u on u.id=r.user_id where r.status='pendiente' order by r.created_at desc limit 100`),
    database.query(`select ph.id,ph.place_slug,p.name as place_name,ph.caption,ph.image_url,ph.created_at,u.display_name as author_name
      from rutea.community_photos ph join rutea.places p on p.slug=ph.place_slug join rutea.users u on u.id=ph.user_id
      where ph.status='pendiente' and ph.visibility='public' order by ph.created_at desc limit 100`),
    database.query(`select c.id,c.place_slug,p.name as place_name,c.field_area,c.details,c.source_url,c.created_at,u.display_name as author_name
      from rutea.place_corrections c join rutea.places p on p.slug=c.place_slug join rutea.users u on u.id=c.user_id
      where c.status='pendiente' order by c.created_at desc limit 100`),
    database.query(`select b.id,b.place_slug,p.name as place_name,b.contact_note,right(b.business_legal_id,4) as legal_id_last4,
      b.proposed_hours,b.proposed_website,b.created_at,u.display_name as requester_name
      from rutea.business_claims b join rutea.places p on p.slug=b.place_slug join rutea.users u on u.id=b.user_id
      where b.status='pendiente' order by b.created_at desc limit 100`),
  ]);
  return { routes: routes.rows, photos: photos.rows, corrections: corrections.rows, claims: claims.rows };
}
async function moderateCommunityItem(database, kind, id, status, reviewerId) {
  const tables = {
    route: { table: 'rutea.shared_routes', statuses: ['aprobada','oculta'] },
    photo: { table: 'rutea.community_photos', statuses: ['aprobada','oculta'] },
    correction: { table: 'rutea.place_corrections', statuses: ['aprobada','rechazada'] },
    claim: { table: 'rutea.business_claims', statuses: ['aprobada','rechazada'] },
  };
  const target = tables[kind];
  if (!target || !target.statuses.includes(status)) return null;
  const sql = kind === 'claim'
    ? `update ${target.table} set status=$1,reviewed_by=$2,reviewed_at=now() where id=$3 and status='pendiente' returning id,status`
    : `update ${target.table} set status=$1 where id=$2 and status='pendiente' returning id,status`;
  const params = kind === 'claim' ? [status,reviewerId,id] : [status,id];
  const { rows } = await database.query(sql, params);
  return rows[0] ?? null;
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
  deleteReview, logAdminAction, listAdminActions, analytics, catalogQuality, listTrips, updateTrip, deleteTrip,
  exportCollection, listCommunityQueue, moderateCommunityItem };
