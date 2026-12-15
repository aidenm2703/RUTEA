const { readFile } = require('node:fs/promises');
const { join, resolve } = require('node:path');

const SCRIPTS_DIR = resolve(__dirname, '../../../database');

const MIGRATIONS = [
  ['catalogo-schema.sql', "to_regclass('rutea.places') is not null"],
  ['catalogo-seed.sql', 'exists (select 1 from rutea.provinces)'],
  ['cantones.sql', "to_regclass('rutea.cantons') is not null"],
  ['catalogo-ampliacion.sql', "exists (select 1 from rutea.places where slug = 'monumento-guayabo')"],
  ['pasaporte.sql', "to_regclass('rutea.passport_visits') is not null"],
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
  ['insight-feedback.sql', "to_regclass('rutea.insight_feedback') is not null"],
  ['push-subscriptions.sql', "to_regclass('rutea.push_subscriptions') is not null"],
  ['sellos-pasaporte.sql', "to_regclass('rutea.user_activity_logs') is not null"],
  ['admin-action-logs.sql', "to_regclass('rutea.admin_action_logs') is not null"],
  ['admin-search-analytics.sql', "to_regclass('rutea.admin_search_analytics') is not null"],
  ['agent-memory.sql', "to_regclass('rutea.agent_memories') is not null and to_regclass('rutea.agent_conversations') is not null and exists (select 1 from information_schema.columns where table_schema = 'rutea' and table_name = 'user_preferences' and column_name = 'agent_memory_consent_at') and exists (select 1 from information_schema.columns where table_schema = 'rutea' and table_name = 'user_preferences' and column_name = 'agent_history_retention_days')"],
  ['business-profiles.sql', "to_regclass('rutea.business_profiles') is not null"],
  ['user-profile-media.sql', "exists (select 1 from information_schema.columns where table_schema = 'rutea' and table_name = 'users' and column_name = 'avatar_url')"],
  ['social-likes-notifications.sql', "to_regclass('rutea.community_likes') is not null and to_regclass('rutea.user_notifications') is not null and exists (select 1 from information_schema.columns where table_schema = 'rutea' and table_name = 'shared_routes' and column_name = 'visibility')"],
  ['trip-reminders.sql', "to_regclass('rutea.trip_reminder_deliveries') is not null"],
  ['google-calendar.sql', "to_regclass('rutea.google_calendar_connections') is not null"],
];

async function runMigrations(pool) {
  const client = await pool.connect();
  let appliedCount = 0;
  try {
    await client.query('SET statement_timeout = 0');
    for (const [file, checkExpr] of MIGRATIONS) {
      const { rows: [state] } = await client.query(`select (${checkExpr}) as applied`);
      if (state?.applied) continue;
      const sql = await readFile(join(SCRIPTS_DIR, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('COMMIT');
        appliedCount += 1;
        console.log(`[migrate] Aplicada ${file}`);
      } catch (error) {
        await client.query('ROLLBACK');
        console.error(`[migrate] Error aplicando ${file}:`, error.message);
        throw error;
      }
    }
    if (appliedCount === 0) {
      console.log('[migrate] Base de datos ya está al día.');
    } else {
      console.log(`[migrate] ${appliedCount} migraciones aplicadas correctamente.`);
    }
  } finally {
    client.release();
  }
}

module.exports = { runMigrations, MIGRATIONS };
