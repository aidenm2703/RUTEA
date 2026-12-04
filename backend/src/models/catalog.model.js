async function listProvinces(database) {
  const { rows } = await database.query('select * from rutea.provinces order by name');
  return rows;
}

async function recordSearch(database, query) {
  const term = String(query ?? '').trim().replace(/\s+/g, ' ').slice(0, 100);
  if (term.length < 3 || term.includes('@') || (term.match(/\d/g) || []).length >= 7) return;
  await database.query(`insert into rutea.admin_search_analytics (event_type, search_term)
    values ('search', $1)`, [term]);
  await database.query(`insert into rutea.admin_search_analytics (event_type, search_term, place_slug)
    select 'search_match', $1, p.slug from rutea.places p
    where p.name ilike '%' || $1 || '%' order by p.name limit 5`, [term]);
}

async function recordPlaceView(database, slug) {
  await database.query(`insert into rutea.admin_search_analytics (event_type, search_term, place_slug)
    select 'place_view', '', slug from rutea.places where slug=$1`, [slug]);
}

async function listGlossary(database) {
  const { rows } = await database.query('select * from rutea.glossary order by expression');
  return rows;
}

async function listCantons(database) {
  const { rows } = await database.query('select * from rutea.cantons order by province_slug, name');
  return rows;
}

async function findProvince(database, slug) {
  const { rows } = await database.query(`
    select province.*,
      coalesce((select jsonb_agg(to_jsonb(place) || jsonb_build_object('links', coalesce((
        select jsonb_agg(jsonb_build_object('kind', link.kind, 'label', link.label, 'url', link.url)
          order by link.kind, link.label, link.url)
        from rutea.place_links link where link.place_slug = place.slug
      ), '[]'::jsonb)) order by place.name)
      from rutea.places place where place.province_slug = province.slug
        and place.name ~ '[[:alpha:]]{3}'), '[]'::jsonb) as places,
      coalesce((select jsonb_agg(to_jsonb(term) order by term.expression)
        from rutea.glossary term where term.province_slug = province.slug or term.province_slug is null), '[]'::jsonb) as glossary
    from rutea.provinces province where province.slug = $1
  `, [slug]);
  return rows[0] ?? null;
}

module.exports = { listProvinces, listGlossary, listCantons, findProvince, recordSearch, recordPlaceView };
