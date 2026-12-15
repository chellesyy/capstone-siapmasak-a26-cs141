const { Pool } = require('pg');
require('dotenv').config();

const isTest = process.env.NODE_ENV === 'test';
const connectionString = isTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;
if (isTest && !connectionString) {
  throw new Error('TEST_DATABASE_URL wajib diisi untuk tes integrasi database.');
}

const synthetic = process.env.SIAPMASAK_DATASET === 'synthetic';
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
  options: synthetic ? '-c search_path=siapmasak_demo' : undefined,
});

module.exports = pool;
module.exports.synthetic = synthetic;