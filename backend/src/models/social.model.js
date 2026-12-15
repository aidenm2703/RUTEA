async function findTravelers(database, userId, query) {
  const { rows } = await database.query(`
    select u.id, u.display_name, right('0000000000' || ((('x' || substr(md5(u.id::text), 1, 12))::bit(48)::bigint % 10000000000)::text), 10) as friend_code
    from rutea.users u
    where u.id <> $1 and u.role = 'traveler' and (u.display_name ilike $2 or right('0000000000' || ((('x' || substr(md5(u.id::text), 1, 12))::bit(48)::bigint % 10000000000)::text), 10) = $3)
      and not exists (
        select 1 from rutea.friendships f
        where (f.user_id = $1 and f.friend_id = u.id) or (f.user_id = u.id and f.friend_id = $1)
      )
    order by u.display_name limit 20
  `, [userId, `%${query}%`, query]);
  return rows;
}

async function getFriendCode(database, userId) {
  const { rows: [user] } = await database.query(`
    select right('0000000000' || ((('x' || substr(md5(id::text), 1, 12))::bit(48)::bigint % 10000000000)::text), 10) as friend_code
    from rutea.users where id = $1
  `, [userId]);
  return user?.friend_code ?? null;
}

async function listFriendships(database, userId) {
  const { rows } = await database.query(`
    select f.user_id, f.friend_id, f.status, f.created_at, f.accepted_at,
      case when f.user_id = $1 then target.id else requester.id end as other_id,
      case when f.user_id = $1 then target.display_name else requester.display_name end as other_name,
      (f.friend_id = $1 and f.status = 'pending') as incoming
    from rutea.friendships f
    join rutea.users requester on requester.id = f.user_id
    join rutea.users target on target.id = f.friend_id
    where f.user_id = $1 or f.friend_id = $1
    order by f.status, f.created_at desc
  `, [userId]);
  return {
    friends: rows.filter((row) => row.status === 'accepted'),
    incoming: rows.filter((row) => row.incoming),
    outgoing: rows.filter((row) => row.status === 'pending' && !row.incoming),
  };
}

async function requestFriendship(database, userId, friendId) {
  const reverse = await database.query(`
    update rutea.friendships set status = 'accepted', accepted_at = now()
    where user_id = $2 and friend_id = $1 and status = 'pending'
    returning user_id, friend_id, status
  `, [userId, friendId]);
  if (reverse.rows[0]) return reverse.rows[0];
  const { rows } = await database.query(`
    insert into rutea.friendships (user_id, friend_id)
    select $1::uuid, $2::uuid where $1::uuid <> $2::uuid and exists (
      select 1 from rutea.users where id = $2::uuid and role = 'traveler'
    ) on conflict (user_id, friend_id) do nothing returning user_id, friend_id, status
  `, [userId, friendId]);
  return rows[0] ?? null;
}

async function acceptFriendship(database, userId, friendId) {
  const { rows } = await database.query(`
    update rutea.friendships set status = 'accepted', accepted_at = now()
    where user_id = $2 and friend_id = $1 and status = 'pending'
    returning user_id, friend_id, status
  `, [userId, friendId]);
  return rows[0] ?? null;
}

async function areFriends(database, firstUserId, secondUserId) {
  const { rows } = await database.query(`
    select 1 from rutea.friendships where status = 'accepted'
      and ((user_id = $1 and friend_id = $2) or (user_id = $2 and friend_id = $1)) limit 1
  `, [firstUserId, secondUserId]);
  return rows.length > 0;
}

async function setYearReviewShare(database, userId, year, visibility) {
  const { rows } = await database.query(`
    insert into rutea.year_review_shares (user_id, review_year, visibility, updated_at)
    values ($1, $2, $3, now()) on conflict (user_id, review_year)
    do update set visibility = excluded.visibility, updated_at = now()
    returning user_id, review_year, visibility, updated_at
  `, [userId, year, visibility]);
  return rows[0];
}

async function getYearReviewShare(database, userId, year) {
  const { rows } = await database.query(`
    select visibility from rutea.year_review_shares where user_id = $1 and review_year = $2
  `, [userId, year]);
  return rows[0]?.visibility ?? 'private';
}

async function getYearVisits(database, userId, year) {
  const { rows } = await database.query(`
    select v.id, v.place_slug, v.visited_on::text as visited_on,
      coalesce(p.name, c.name, pr.name, 'Destino registrado') as place_name,
      coalesce(v.province_slug, c.province_slug, p.province_slug) as province_slug,
      coalesce(v.canton_code, p.canton_code) as canton_code,
      p.latitude::float8 as lat, p.longitude::float8 as lon, p.category
    from rutea.passport_visits v
    left join rutea.places p on p.slug = v.place_slug
    left join rutea.cantons c on c.code = v.canton_code
    left join rutea.provinces pr on pr.slug = v.province_slug
    where v.user_id = $1 and v.visited_on >= make_date($2, 1, 1) and v.visited_on < make_date($2 + 1, 1, 1)
    order by v.visited_on, v.id
  `, [userId, year]);
  return rows;
}

async function getYearPhotos(database, userId, year, viewerId = userId) {
  const own = userId === viewerId;
  const { rows } = await database.query(`
    select ph.id, ph.place_slug, p.name as place_name, ph.caption, ph.image_url,
      ph.visibility, ph.status,
      coalesce(ph.visited_on, ph.created_at::date)::text as visited_on,
      p.province_slug, p.canton_code, p.category,
      p.latitude::float8 as lat, p.longitude::float8 as lon
    from rutea.community_photos ph join rutea.places p on p.slug = ph.place_slug
    where ph.user_id = $1
      and coalesce(ph.visited_on, ph.created_at::date) >= make_date($2, 1, 1)
      and coalesce(ph.visited_on, ph.created_at::date) < make_date($2 + 1, 1, 1)
      and (($3::boolean and ph.user_id = $4)
        or (not $3::boolean and ph.visibility in ('friends', 'public') and ph.status = 'aprobada'))
    order by coalesce(ph.visited_on, ph.created_at::date), ph.created_at
  `, [userId, year, own, viewerId]);
  return rows;
}

async function getYearReviews(database, userId, year) {
  try {
    const { rows } = await database.query(`
      select r.id, r.place_slug,
        coalesce(p.name, 'Destino reseñado') as place_name,
        r.created_at::date::text as visited_on,
        p.province_slug, p.canton_code, p.category,
        p.latitude::float8 as lat, p.longitude::float8 as lon
      from rutea.reviews r
      join rutea.places p on p.slug = r.place_slug
      where r.user_id = $1
        and r.created_at::date >= make_date($2, 1, 1)
        and r.created_at::date < make_date($2 + 1, 1, 1)
      order by r.created_at
    `, [userId, year]);
    return rows;
  } catch {
    return [];
  }
}

async function isYearReviewSharedWithFriends(database, ownerId, viewerId, year) {
  const { rows } = await database.query(`
    select 1 from rutea.year_review_shares s where s.user_id = $1 and s.review_year = $3
      and s.visibility = 'friends' and exists (
        select 1 from rutea.friendships f where f.status = 'accepted'
          and ((f.user_id = $1 and f.friend_id = $2) or (f.user_id = $2 and f.friend_id = $1))
      ) limit 1
  `, [ownerId, viewerId, year]);
  return rows.length > 0;
}

async function updatePhotoVisibility(database, userId, photoId, visibility) {
  const { rows } = await database.query(`
    update rutea.community_photos set visibility = $1,
      status = case when $1 = 'public' and visibility <> 'public' then 'pendiente'
        when $1 <> 'public' then 'aprobada' else status end
    where id = $2 and user_id = $3
    returning id, visibility, status
  `, [visibility, photoId, userId]);
  return rows[0] ?? null;
}

module.exports = {
  findTravelers, getFriendCode, listFriendships, requestFriendship, acceptFriendship, areFriends,
  setYearReviewShare, getYearReviewShare, getYearVisits, getYearPhotos, getYearReviews,
  isYearReviewSharedWithFriends, updatePhotoVisibility,
};
