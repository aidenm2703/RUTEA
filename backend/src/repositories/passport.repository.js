async function getPassport(database, userId) {
  const { rows: [passport] } = await database.query(`
    with visits as (
      select id, visited_on, place_slug, canton_code, province_slug
      from rutea.passport_visits where user_id = $1
    ), progress as (
      select count(distinct place_slug)::integer as places,
        count(distinct canton_code)::integer as cantons,
        count(distinct province_slug)::integer as provinces
      from visits
    )
    select to_jsonb(progress) as progress,
      coalesce((select jsonb_agg(visits order by visited_on desc, id) from visits), '[]') as visits,
      coalesce((select jsonb_agg(stamp order by stamped_on desc, place_slug) from (
        select place_slug, min(visited_on) as stamped_on
        from visits where place_slug is not null group by place_slug
      ) stamp), '[]') as stamps,
      coalesce((select jsonb_agg(badge order by metric, threshold)
        from rutea.badges badge where threshold <= case metric
          when 'places' then progress.places
          when 'cantons' then progress.cantons
          when 'provinces' then progress.provinces end), '[]') as badges
    from progress
  `, [userId]);

  let challenges = [];
  try {
    const { rows } = await database.query(`
      with visits as (
        select distinct v.place_slug, p.category, p.accessibility_features
        from rutea.visits v
        left join rutea.places p on p.slug = v.place_slug
        where v.user_id = $1 and v.place_slug is not null
      ),
      metrics as (
        select
          (select count(distinct place_slug)::int from rutea.passport_visits where user_id = $1) as places,
          (select count(distinct canton_code)::int from rutea.passport_visits where user_id = $1) as cantons,
          (select count(distinct province_slug)::int from rutea.passport_visits where user_id = $1) as provinces,
          count(*) filter (where category = 'nature')::int as nature_places,
          count(*) filter (where category = 'culture')::int as culture_places,
          count(*) filter (where category = 'restaurant')::int as restaurant_places,
          count(*) filter (where cardinality(accessibility_features) > 0)::int as accessible_places,
          (select count(*)::int from rutea.reviews where user_id = $1 and status = 'aprobada') as reviews_count
        from visits
      )
      select c.slug, c.title, c.collection, c.metric, c.threshold, c.description,
        case c.metric
          when 'places' then m.places
          when 'cantons' then m.cantons
          when 'provinces' then m.provinces
          when 'nature_places' then m.nature_places
          when 'culture_places' then m.culture_places
          when 'restaurant_places' then m.restaurant_places
          when 'accessible_places' then m.accessible_places
          when 'reviews_count' then m.reviews_count
        end as current_value
      from rutea.passport_challenges c cross join metrics m
      order by c.collection, c.threshold
    `, [userId]);
    challenges = rows.map((row) => ({
      ...row,
      completed: Number(row.current_value) >= Number(row.threshold),
    }));
  } catch {
    challenges = [];
  }

  return { ...passport, challenges };
}

async function addVisit(database, userId, visit) {
  const { rowCount } = await database.query(`
    insert into rutea.visits (user_id, place_slug, canton_code, province_slug, visited_on)
    values ($1, $2, $3, $4, $5)
    on conflict (user_id, place_slug, canton_code, province_slug, visited_on) do nothing
  `, [userId, visit.placeSlug, visit.cantonCode, visit.provinceSlug, visit.visitedOn]);
  return rowCount === 1;
}

module.exports = { getPassport, addVisit };
