require('../src/config/loadEnv').loadEnv();
const { createDatabase } = require('../src/config/database');
const { createGeoExploreService } = require('../src/services/geoExploreService');
const { isVerifiableSource, uniquePhotoAssignments } = require('../src/services/photoIntegrity');

const dryRun = process.argv.includes('--dry-run');
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const db = createDatabase();
  try {
    const geo = createGeoExploreService(db);
    const { rows: initial } = await db.query(`
      select p.slug, p.name, p.latitude::float8 as latitude, p.longitude::float8 as longitude,
        p.google_place_id, p.photo_url, p.photo_source, p.photo_verified, v.name as province
      from rutea.places p join rutea.provinces v on v.slug = p.province_slug order by p.name
    `);
    const deduped = uniquePhotoAssignments(initial);
    const duplicateSlugs = new Set(deduped.filter((place) => !place.keep).map(({ slug }) => slug));
    const unsafeSlugs = new Set(initial.filter((place) => place.photo_url
      && (!place.photo_verified || !isVerifiableSource(place.photo_source))).map(({ slug }) => slug));
    if (dryRun) {
      process.stdout.write(`DRY RUN: ${initial.length} destinos; ${duplicateSlugs.size} asignaciones duplicadas se limpiarían.\n`);
    } else {
      for (const slug of new Set([...duplicateSlugs, ...unsafeSlugs])) {
        await db.query(`update rutea.places set photo_url = null, photo_source = null, photo_credit = null, photo_license = null, photo_verified = false where slug = $1`, [slug]);
      }
    }

    let attempted = 0;
    if (!dryRun) {
      for (const place of deduped) {
        if (duplicateSlugs.has(place.slug)) continue;
        const stillVerified = place.photo_url && place.photo_verified && isVerifiableSource(place.photo_source);
        if (stillVerified) continue;
        await geo.resolvePlacePhoto(place).catch(() => null);
        attempted += 1;
        if (attempted % 10 === 0) await delay(1000);
      }
    }
    const { rows: finalRows } = await db.query('select photo_url, photo_source, photo_verified from rutea.places');
    const withPhoto = finalRows.filter((place) => place.photo_url && place.photo_verified && isVerifiableSource(place.photo_source)).length;
    const summary = {
      mode: dryRun ? 'dry-run' : 'applied',
      places: finalRows.length,
      verifiedPhoto: withPhoto,
      markerSinFoto: finalRows.length - withPhoto,
      assignmentsToClear: new Set([...duplicateSlugs, ...unsafeSlugs]).size,
      duplicateAssignmentsToClear: duplicateSlugs.size,
      placesRevalidated: attempted,
    };
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  } finally { await db.end(); }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
