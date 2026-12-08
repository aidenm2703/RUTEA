#!/usr/bin/env node
const { loadEnv } = require('../src/config/loadEnv');
const { createPool } = require('../src/config/database');
const { resolveGooglePlaceForCatalogItem } = require('../src/services/googlePhotoResolver');

loadEnv();

function parseArgs(argv) {
  const args = { dryRun: false, limit: 25, province: null };
  for (const token of argv) {
    if (token === '--dry-run') args.dryRun = true;
    else if (token.startsWith('--limit=')) args.limit = Math.max(1, Number(token.split('=')[1]) || 25);
    else if (token.startsWith('--province=')) args.province = token.split('=')[1] || null;
  }
  return args;
}

async function main() {
  const { dryRun, limit, province } = parseArgs(process.argv.slice(2));
  const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (!key) {
    console.error('Falta GOOGLE_PLACES_API_KEY en el entorno.');
    process.exit(1);
  }
  const database = createPool();
  const { rows: places } = await database.query(
    `select p.slug, p.name, p.category, p.latitude, p.longitude,
       pr.name as province, c.name as canton
     from rutea.places p
     left join rutea.provinces pr on pr.slug = p.province_slug
     left join rutea.cantons c on c.code = p.canton_code
     where (p.photo_verified = false or p.google_place_id is null)
       and ($1::text is null or p.province_slug = $1)
     order by p.name
     limit $2`,
    [province, limit],
  );

  let resolved = 0;
  let unmatched = 0;
  let calls = 0;

  for (const place of places) {
    if (dryRun) {
      console.log(`[dry-run] Evaluaría: ${place.name} (${place.province || 'CR'})`);
      continue;
    }
    const res = await resolveGooglePlaceForCatalogItem(database, key, place);
    calls += res.calls || 0;
    if (res.quotaExceeded) {
      console.warn('Límite diario GOOGLE_PHOTOS_DAILY_LIMIT alcanzado. Deteniendo lote.');
      break;
    }
    if (res.matched) resolved += 1;
    else unmatched += 1;
  }

  console.log(JSON.stringify({ dryRun, evaluated: places.length, resolved, unmatched, calls }, null, 2));
  await database.end?.();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
