const { purgeExpiredMessages } = require('./agents/memoryService');

const DEFAULT_INTERVAL_MS = 6 * 60 * 60 * 1000;

function startAgentMemoryRetention(database, { intervalMs = DEFAULT_INTERVAL_MS, logger = console } = {}) {
  let running = false;
  const purge = async () => {
    if (running) return;
    running = true;
    try {
      await purgeExpiredMessages(database);
    } catch (error) {
      logger.warn('[agent-memory] No se pudo completar la limpieza de retención:', error.code ?? error.name);
    } finally {
      running = false;
    }
  };
  void purge();
  const timer = setInterval(() => void purge(), intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
}

module.exports = { startAgentMemoryRetention, DEFAULT_INTERVAL_MS };
