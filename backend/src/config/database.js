const { Pool } = require('pg');

function createDatabase(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error('Configura DATABASE_URL en el entorno del backend');
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 5000, statement_timeout: 5000, max: 5 });
  pool.on('error', (error) => console.error('Error de conexión PostgreSQL', error.code ?? error.name));
  return pool;
}

module.exports = { createDatabase };
