const { resolve } = require('node:path');
const dotenv = require('dotenv');

function loadEnv() {
  // Keep local secrets in either conventional backend/.env or backend/env/claves.env.
  // Load the standard file first, then use the private file only to fill missing keys.
  dotenv.config({ path: resolve(__dirname, '../../.env'), quiet: true });
  dotenv.config({ path: resolve(__dirname, '../../env/claves.env'), quiet: true });
}

module.exports = { loadEnv };
