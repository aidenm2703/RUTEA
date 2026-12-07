require('../src/config/loadEnv').loadEnv();
const { createDatabase } = require('../src/config/database');
const { isVerifiableSource } = require('../src/services/photoIntegrity');

async function main() {
  const db = createDatabase();
  try {
    const { rows } = await db.query(`
      select slug, name, photo_url, photo_source, photo_credit, photo_verified
      from rutea.places order by name
    `);
    const withoutPhoto = rows.filter((place) => !place.photo_url);
    const unregistered = rows.filter((place) => place.photo_url && !isVerifiableSource(place.photo_source));
    const byUrl = new Map();
    rows.filter((place) => place.photo_url).forEach((place) => {
      const group = byUrl.get(place.photo_url) ?? [];
      group.push(place.slug);
      byUrl.set(place.photo_url, group);
    });
    const duplicates = [...byUrl].filter(([, slugs]) => slugs.length > 1)
      .map(([url, slugs]) => ({ url, slugs }));
    const unverified = rows.filter((place) => place.photo_url && place.photo_verified !== true);
    const result = {
      totalPlaces: rows.length,
      verifiedPhotos: rows.filter((place) => place.photo_url && place.photo_verified && isVerifiableSource(place.photo_source)).length,
      withoutPhoto: withoutPhoto.length,
      duplicateUrls: duplicates.length,
      photosWithUnregisteredSource: unregistered.length,
      photosMarkedUnverified: unverified.length,
      examples: {
        withoutPhoto: withoutPhoto.slice(0, 20).map(({ slug, name }) => ({ slug, name })),
        duplicateUrls: duplicates.slice(0, 20),
        photosWithUnregisteredSource: unregistered.slice(0, 20).map(({ slug, name, photo_source }) => ({ slug, name, photo_source })),
      },
    };
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } finally { await db.end(); }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
