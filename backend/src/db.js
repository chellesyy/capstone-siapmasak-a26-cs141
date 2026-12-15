const { Pool } = require('pg');
require('dotenv').config();

const synthetic = process.env.SIAPMASAK_DATASET === 'synthetic';
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  options: synthetic ? '-c search_path=siapmasak_demo' : undefined,
});

module.exports = pool;
module.exports.synthetic = synthetic;