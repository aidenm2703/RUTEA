const { Pool } = require('pg');

function shouldUseSsl(connectionString) {
  if (process.env.DATABASE_SSL === 'false') return false;
  if (process.env.DATABASE_SSL === 'true') return true;
  if (!connectionString) return false;
  if (/sslmode=disable/i.test(connectionString)) return false;
  return !/\/\/[^/]*@(localhost|127\.0\.0\.1|::1)(:|\/)/i.test(connectionString);
}

function createDatabase(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error('Configura DATABASE_URL en el entorno del backend');
  const ssl = shouldUseSsl(connectionString) ? { rejectUnauthorized: false } : false;
  const pool = new Pool({
    connectionString,
    ssl,
    connectionTimeoutMillis: 10000,
    statement_timeout: 15000,
    max: Number(process.env.PG_POOL_MAX) || 10,
  });
  pool.on('error', (error) => console.error('Error de conexión PostgreSQL', error.code ?? error.name));
  return pool;
}

module.exports = { createDatabase };
