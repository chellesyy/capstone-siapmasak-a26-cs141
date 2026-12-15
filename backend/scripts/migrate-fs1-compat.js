const fs = require('node:fs');
const path = require('node:path');
const db = require('../src/db');

async function main() {
  const client = await db.connect();
  try {
    const { rows: [shape] } = await client.query(
      "SELECT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = to_regclass('laporan') AND attname = 'branch_id' AND NOT attisdropped) AS legacy"
    );
    if (!shape.legacy) {
      console.log('Database sudah memakai skema kontrak; migrasi kompatibilitas legacy dilewati.');
      return;
    }

    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query(fs.readFileSync(path.join(__dirname, '../db/migration-fs1-compat.sql'), 'utf8'));
    await client.query('COMMIT');
    console.log('Kompatibilitas kontrak FS1 diterapkan tanpa menghapus baris laporan legacy.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migrasi kompatibilitas FS1 gagal:', err.code || err.name);
    process.exitCode = 1;
  } finally {
    client.release();
  }
}

main().catch((err) => {
  console.error('Koneksi database gagal:', err.code || err.name);
  process.exitCode = 1;
}).finally(() => db.end());
