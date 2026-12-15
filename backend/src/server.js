require('./config/loadEnv').loadEnv();
const { createApp } = require('./app');
const { createDatabase } = require('./config/database');
const { runMigrations } = require('./db/migrate');
const { provisionConfiguredAccounts } = require('../scripts/provision-accounts');
const { createPushService } = require('./services/pushService');
const { createTripReminderScheduler } = require('./services/tripReminderScheduler');
const { startAgentMemoryRetention } = require('./services/agentMemoryRetention');

async function start() {
  if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET?.trim()) {
    throw new Error('JWT_SECRET es obligatorio en producción.');
  }

  const database = createDatabase();

  if (process.env.RUTEA_AUTO_MIGRATE !== 'false') {
    await runMigrations(database);
  }

  // Aprovisiona cuentas configuradas por variables de entorno (útil en plan Free de Render sin Shell)
  await provisionConfiguredAccounts(database, { apply: true, silentIfEmpty: true }).catch((error) => {
    console.error('[accounts] Error en aprovisionamiento inicial:', error.message);
  });

  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  const app = createApp(database, {
    jwtSecret: process.env.JWT_SECRET,
    allowRegistration: process.env.ALLOW_DEMO_REGISTRATION === 'true',
    googlePlacesKey: process.env.GOOGLE_PLACES_API_KEY,
    gemini: { key: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL },
  });

  const reminders = createTripReminderScheduler(database, createPushService(database));
  reminders.start();
  const stopAgentMemoryRetention = startAgentMemoryRetention(database);

  const server = app.listen(port, host, () => {
    console.log(`RUTEA en producción escuchando en http://${host}:${port}`);
  });

  const shutdown = (signal) => {
    console.log(`Recibida señal ${signal}, cerrando servidor…`);
    server.close(async () => {
      reminders.stop();
      stopAgentMemoryRetention();
      await database.end().catch(() => {});
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((error) => {
  console.error('Error al iniciar RUTEA:', error);
  process.exit(1);
});
