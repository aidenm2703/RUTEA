const { Pool } = require('pg');
const { requestGoogle, placeIdPattern } = require('../src/routes/google-places.routes');
require('dotenv').config({ quiet: true });

const normalize = (text = '') => text.normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

async function matchPlace(db, slug, key, apply) {
  if (!/^[a-z0-9-]{1,130}$/.test(slug ?? '') || !key) throw new Error('Indica un slug y configura GOOGLE_PLACES_API_KEY.');
  const { rows: [place] } = await db.query(`
    select p.name, p.latitude, p.longitude, c.name as canton, v.name as province
    from rutea.places p join rutea.provinces v on v.slug = p.province_slug
    left join rutea.cantons c on c.code = p.canton_code where p.slug = $1
  `, [slug]);
  if (!place) throw new Error('Lugar inexistente');
  let id = null;
  if (place.latitude != null && place.longitude != null && place.canton) {
    const latitude = Number(place.latitude);
    const longitude = Number(place.longitude);
    const { places = [] } = await requestGoogle(key, 'places:searchText', {
      fields: 'places.id,places.displayName,places.formattedAddress,places.location', database: db,
      body: {
        textQuery: [place.name, place.canton, place.province, 'Costa Rica'].join(', '),
        languageCode: 'es', regionCode: 'CR', pageSize: 10,
        locationBias: { circle: { center: { latitude, longitude }, radius: 600 } },
      },
    });
    const candidates = places.filter((candidate) => {
      const address = ' ' + normalize(candidate.formattedAddress) + ' ';
      const location = candidate.location;
      if (!location || !Number.isFinite(location.latitude) || !Number.isFinite(location.longitude)) return false;
      const distance = 111195 * Math.hypot(location.latitude - latitude,
        (location.longitude - longitude) * Math.cos(latitude * Math.PI / 180));
      return distance <= 250 && placeIdPattern.test(candidate.id ?? '')
        && normalize(candidate.displayName?.text) === normalize(place.name)
        && address.includes(' ' + normalize(place.canton) + ' ') && address.includes(' costa rica ');
    });
    if (candidates.length === 1) id = candidates[0].id;
  }
  const status = id ? 'verificado' : 'revisar';
  if (apply) {
    await db.query('update rutea.places set google_place_id = $1, match_status = $2 where slug = $3', [id, status, slug]);
  }
  return status;
}

async function main() {
  require('dotenv').config({ quiet: true });
  if (!process.env.DATABASE_URL) throw new Error('Configura DATABASE_URL. Uso: node scripts/match-place.js <slug> [--apply]');
  const slug = process.argv[2];
  const db = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  try {
    console.log(slug, await matchPlace(db, slug, process.env.GOOGLE_PLACES_API_KEY, process.argv.includes('--apply')));
  } finally {
    await db.end();
  }
}
if (require.main === module) main().catch((error) => {
  console.error(error.upstreamStatus ?? error.code ?? error.message);
  process.exitCode = 1;
});

module.exports = { matchPlace };
