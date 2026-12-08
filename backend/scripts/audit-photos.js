#!/usr/bin/env node
const { loadEnv } = require('../src/config/loadEnv');
const { createPool } = require('../src/config/database');

loadEnv();

async function main() {
  const database = createPool();
  const [{ rows: withoutPhoto }, { rows: dupGoogle }, { rows: dupUrl }, { rows: missingSource }] = await Promise.all([
    database.query(`
      select slug, name, province_slug from rutea.places
      where (google_place_id is null and photo_url is null) or photo_verified = false
      order by province_slug, name
    `),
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
  ]);

  console.log(JSON.stringify({
    withoutPhotoCount: withoutPhoto.length,
    withoutPhotoSample: withoutPhoto.slice(0, 20),
    duplicateGooglePlaceIds: dupGoogle,
    duplicatePhotoUrls: dupUrl,
    missingPhotoSource: missingSource,
  }, null, 2));
  await database.end?.();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
