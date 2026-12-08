#!/usr/bin/env node
const { openDatabase } = require('../src/demo');
const { Pool } = require('pg');

async function main() {
  const database = process.env.DATABASE_URL
    ? new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000, max: 2 })
    : await openDatabase();
  const [{ rows: withoutPhoto }, { rows: unverified }, { rows: dupGoogle }, { rows: dupUrl }, { rows: missingSource }, { rows: googleErrors }] = await Promise.all([
    database.query(`
      select slug, name, province_slug from rutea.places
      where photo_url is null
      order by province_slug, name
    `),
    database.query(`select slug, name, photo_url from rutea.places where photo_url is not null and photo_verified = false order by name`),
    database.query(`
      select google_place_id, count(*)::int as total, array_agg(slug) as slugs
      from rutea.places where google_place_id is not null
      group by google_place_id having count(*) > 1
    `),
    database.query(`
      select photo_url, count(*)::int as total, array_agg(slug) as slugs
      from rutea.places where photo_url is not null
      group by photo_url having count(*) > 1
    `),
    database.query(`
      select slug, name, google_place_id, photo_url from rutea.places
      where (google_place_id is not null or photo_url is not null) and photo_source is null
    `),
    database.query(`
      select api, endpoint, status, fecha from rutea.integration_logs
      where api ilike '%google%' and (
        status::text in ('429', '403') or status::text ilike '%OVER_QUERY_LIMIT%'
        or status::text ilike '%RESOURCE_EXHAUSTED%'
      ) and fecha >= now() - interval '30 days'
      order by fecha desc limit 100
    `).catch(() => ({ rows: [] })),
  ]);

  console.log(JSON.stringify({
    withoutPhotoCount: withoutPhoto.length,
    withoutPhotoSample: withoutPhoto.slice(0, 20),
    unverifiedPhotoCount: unverified.length,
    unverifiedPhotoSample: unverified.slice(0, 20),
    duplicateGooglePlaceIds: dupGoogle,
    duplicatePhotoUrls: dupUrl,
    missingPhotoSource: missingSource,
    recentGoogleQuotaErrors: googleErrors,
  }, null, 2));
  await database.close?.();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
