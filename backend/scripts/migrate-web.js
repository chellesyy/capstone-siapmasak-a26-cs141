const fs = require('node:fs');
const path = require('node:path');
const db = require('../src/db');

async function main() {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query(fs.readFileSync(path.join(__dirname, '../db/web-integration.sql'), 'utf8'));
    await client.query('COMMIT');
    console.log('Migrasi metadata web selesai. Data laporan tidak diubah.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migrasi metadata web gagal:', err.code || err.name);
    process.exitCode = 1;
  } finally {
    client.release();
  }
}

main().catch((err) => {
  console.error('Koneksi database gagal:', err.code || err.name);
  process.exitCode = 1;
}).finally(() => db.end());
