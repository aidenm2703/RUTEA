const { mkdir, readFile, writeFile } = require('node:fs/promises');
const { randomBytes } = require('node:crypto');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const { createApp } = require('./app');
const { provisionConfiguredAccounts } = require('../scripts/provision-accounts');
const { createPushService } = require('./services/pushService');
const { createTripReminderScheduler } = require('./services/tripReminderScheduler');
const { startAgentMemoryRetention } = require('./services/agentMemoryRetention');

require('./config/loadEnv').loadEnv();

process.env.NODE_ENV ??= 'development';

const directory = process.env.RUTEA_DEMO_DATA_DIR
  ? resolve(process.env.RUTEA_DEMO_DATA_DIR)
  : join(tmpdir(), 'rutea-local-demo');
const dataDirectory = join(directory, 'data');
const scripts = resolve(__dirname, '../../database');

// Footprints allow the demo to adopt a database created by earlier versions.
const migrations = [
  ['catalogo-schema.sql', "to_regclass('rutea.places') is not null"],
  ['catalogo-seed.sql', 'exists (select 1 from rutea.provinces)'],
  ['cantones.sql', "to_regclass('rutea.cantons') is not null"],
  ['catalogo-ampliacion.sql', "exists (select 1 from rutea.places where slug = 'monumento-guayabo')"],
  ['pasaporte.sql', "to_regclass('rutea.passport_visits') is not null"],
  ['agent-memory.sql', "to_regclass('rutea.agent_memories') is not null and to_regclass('rutea.agent_conversations') is not null"],
  ['catalogo-filtros-agentes.sql', "to_regclass('rutea.ai_agent_runs') is not null"],
  ['catalogo-atributos.sql', "exists (select 1 from information_schema.columns where table_schema = 'rutea' and table_name = 'places' and column_name = 'cuisine_codes')"],
  ['catalogo-osm.sql', "exists (select 1 from rutea.places where evidence_kind = 'openstreetmap')"],
  ['catalogo-detalles.sql', "exists (select 1 from information_schema.columns where table_schema = 'rutea' and table_name = 'places' and column_name = 'latitude')"],
  ['catalogo-osm-detalles.sql', "exists (select 1 from rutea.places where evidence_kind = 'openstreetmap' and latitude is not null)"],
  ['catalogo-entradas.sql', "exists (select 1 from rutea.places where slug = 'museo-de-arte-costarricense')"],
  ['catalogo-mascotas-menu.sql', "exists (select 1 from information_schema.columns where table_schema = 'rutea' and table_name = 'places' and column_name = 'menu_url')"],
  ['catalogo-google-id.sql', "exists (select 1 from information_schema.columns where table_schema = 'rutea' and table_name = 'places' and column_name = 'google_place_id')"],
  ['gobernanza.sql', "to_regclass('rutea.auth_challenges') is not null"],
  ['tipo-cambio.sql', "to_regclass('rutea.exchange_rates') is not null"],
  ['integraciones.sql', "to_regclass('rutea.integration_logs') is not null"],
  ['catalogo-el-avion.sql', "exists (select 1 from rutea.places where slug = 'el-avion-manuel-antonio')"],
  ['catalogo-platillos.sql', "exists (select 1 from rutea.places where slug = 'casona-laly-escazu')"],
  ['glosario-viaje.sql', "exists (select 1 from rutea.glossary where slug = 'chorreada')"],
  ['glosario-ampliado.sql', "exists (select 1 from rutea.glossary where slug = 'al-chile')"],
  ['catalogo-jardines.sql', "exists (select 1 from rutea.places where slug = 'jardin-botanico-lankester')"],
  ['resenas.sql', "to_regclass('rutea.reviews') is not null"],
  ['catalogo-actualizacion.sql', "to_regclass('rutea.visits_user_date_idx') is not null"],
  ['expansion-v2.sql', "to_regclass('rutea.trips') is not null"],
  ['social-year-review.sql', "to_regclass('rutea.friendships') is not null and to_regclass('rutea.catalog_embeddings') is not null and exists (select 1 from information_schema.columns where table_schema = 'rutea' and table_name = 'community_photos' and column_name = 'visited_on')"],
  ['google-oauth.sql', "exists (select 1 from information_schema.columns where table_schema = 'rutea' and table_name = 'users' and column_name = 'google_sub')"],
  ['push-subscriptions.sql', "to_regclass('rutea.push_subscriptions') is not null"],
  ['sellos-pasaporte.sql', "to_regclass('rutea.user_activity_logs') is not null"],
  ['sellos-seed.sql', 'exists (select 1 from rutea.stamp_definitions)'],
  ['admin-action-logs.sql', "to_regclass('rutea.admin_action_logs') is not null"],
  ['admin-search-analytics.sql', "to_regclass('rutea.admin_search_analytics') is not null"],
  ['business-profiles.sql', "to_regclass('rutea.business_profiles') is not null"],
  ['user-profile-media.sql', "exists (select 1 from information_schema.columns where table_schema = 'rutea' and table_name = 'users' and column_name = 'avatar_url')"],
  ['social-likes-notifications.sql', "to_regclass('rutea.community_likes') is not null and to_regclass('rutea.user_notifications') is not null and exists (select 1 from information_schema.columns where table_schema = 'rutea' and table_name = 'shared_routes' and column_name = 'visibility')"],
  ['trip-reminders.sql', "to_regclass('rutea.trip_reminder_deliveries') is not null"],
  ['google-calendar.sql', "to_regclass('rutea.google_calendar_connections') is not null"],
];

async function openDatabase() {
  const exists = await readFile(join(dataDirectory, 'PG_VERSION')).then(() => true, (error) => {
    if (error.code === 'ENOENT') return false;
    throw error;
  });
  if (exists) {
    // Windows can remove empty directories in TEMP between runs.
    const directories = ['pg_notify', 'pg_tblspc', 'pg_replslot', 'pg_stat', 'pg_stat_tmp',
      'pg_twophase', 'pg_dynshmem', 'pg_serial', 'pg_snapshots', 'pg_commit_ts',
      'pg_logical/snapshots', 'pg_logical/mappings', 'pg_multixact/members', 'pg_multixact/offsets'];
    await Promise.all(directories.map((name) => mkdir(join(dataDirectory, name), { recursive: true })));
  } else {
    await mkdir(directory, { recursive: true });
  }
  const db = new PGlite(dataDirectory);
  await db.waitReady;
  for (const [file, applied] of migrations) {
    const { rows: [state] } = await db.query(`select ${applied} as applied`);
    if (state.applied) continue;
    const sql = await readFile(join(scripts, file), 'utf8');
    await db.transaction((transaction) => transaction.exec(sql));
    console.log(`Aplicada ${file}`);
  }
  return db;
}

async function getSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const path = join(directory, 'jwt-secret');
  try {
    await writeFile(path, randomBytes(48).toString('hex'), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  return readFile(path, 'utf8');
}

async function start() {
  const db = await openDatabase();
  const database = { async query(sql, params) {
    const result = await db.query(sql, params);
    return { ...result, rowCount: result.affectedRows ?? result.rows.length };
  } };
  await provisionConfiguredAccounts(database, { apply: true, silentIfEmpty: true }).catch((error) => {
    console.error('[accounts] Error en aprovisionamiento inicial:', error.message);
  });
  if (process.argv.includes('--accounts-only')) {
    try { await require('../scripts/seed-demo-accounts').seedDemoAccounts(database); }
    finally { await db.close(); }
    return;
  }
  const match = process.argv.indexOf('--match-place');
  if (match !== -1) {
    try {
      const slug = process.argv[match + 1];
      const { matchPlace } = require('../scripts/match-place');
      console.log(slug, await matchPlace(database, slug, process.env.GOOGLE_PLACES_API_KEY, process.argv.includes('--apply')));
    } finally { await db.close(); }
    return;
  }
  const port = Number(process.env.PORT || 3000);
  const app = createApp(database, {
    jwtSecret: await getSecret(),
    allowRegistration: process.env.ALLOW_DEMO_REGISTRATION === 'true',
    googlePlacesKey: process.env.GOOGLE_PLACES_API_KEY,
    gemini: { key: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL },
  });
  const reminders = createTripReminderScheduler(database, createPushService(database));
  reminders.start();
  const stopAgentMemoryRetention = startAgentMemoryRetention(database);
  const server = app.listen(port, '127.0.0.1', (error) => {
    if (error) {
      console.error(error.code ?? error.name);
      process.exitCode = 1;
      reminders.stop();
      stopAgentMemoryRetention();
      void db.close();
      return;
    }
    console.log(`Backend de RUTEA en http://127.0.0.1:${port}`);
  });
  const stop = () => server.close(() => { reminders.stop(); stopAgentMemoryRetention(); void db.close(); });
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

if (require.main === module) start().catch((error) => {
  console.error('No se pudo iniciar la demo', error.code ?? error.name, error.message);
  process.exitCode = 1;
});

module.exports = { openDatabase };
