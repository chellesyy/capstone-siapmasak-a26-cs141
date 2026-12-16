const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('csv-parse/sync');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const db = require('../src/db');
const { today, addDays } = require('../src/services/webStats');

const seedDir = path.resolve(__dirname, '../../ml/data/seed');
const dbDir = path.resolve(__dirname, '../db');
const readCsv = (name) => parse(fs.readFileSync(path.join(seedDir, name + '.csv')), {
  columns: true, skip_empty_lines: true, bom: true,
});

const categories = {
  rendang: 'daging', gulai_tunjang: 'daging', dendeng_balado: 'daging',
  gulai_ayam: 'ayam', ayam_bakar: 'ayam', ayam_goreng: 'ayam',
  gulai_ikan: 'ikan', ikan_bakar: 'ikan', ikan_goreng: 'ikan',
  telur_balado: 'telur', gulai_nangka: 'sayuran', perkedel: 'sayuran',
};

async function importCsv() {
  const branches = readCsv('cabang');
  const menus = readCsv('menu').map((row) => ({ ...row, category: categories[row.id] || 'daging' }));
  const reports = readCsv('laporan').filter((row) => row.is_sintetis.toLowerCase() === 'true');
  const items = readCsv('laporan_item');
  if (!reports.length || !items.length) throw new Error('CSV tidak memiliki laporan sintetis dan detail menu.');

  const last = reports.map((row) => row.tanggal).sort().at(-1);
  const now = today();
  const dayOffset = Math.floor((Date.parse(now) - Date.parse(last)) / (7 * 86400000)) * 7;
  const shifted = reports.map((row) => ({ ...row, tanggal: addDays(row.tanggal, dayOffset) }));
  // Keep weekday alignment while filling the current demo period through today's date.
  const shiftedLast = addDays(last, dayOffset);
  const untilToday = Date.parse(now) - Date.parse(shiftedLast);
  if (untilToday > 0) {
    const extra = reports.filter((r) => r.tanggal > addDays(last, -7)
      && Date.parse(r.tanggal) - Date.parse(addDays(last, -7)) <= untilToday);
    const extraIds = new Set(extra.map((row) => row.id));
    shifted.push(...extra.map((row) => ({ ...row, id: 'extra-' + row.id, tanggal: addDays(row.tanggal, dayOffset + 7) })));
    items.push(...items.filter((row) => extraIds.has(row.laporan_id))
      .map((row) => ({ ...row, laporan_id: 'extra-' + row.laporan_id })));
  }

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('siapmasak_demo_seed'))");
    await client.query('CREATE SCHEMA IF NOT EXISTS siapmasak_demo');
    await client.query('SET LOCAL search_path TO siapmasak_demo');
    const { rows: [schema] } = await client.query(
      "SELECT to_regclass('menu_cabang') IS NOT NULL AS has_menu_cabang"
    );
    for (const name of ['schema.sql', 'web-integration.sql', 'migration-roles-accounts-email.sql']) {
      await client.query(fs.readFileSync(path.join(dbDir, name), 'utf8'));
    }
    await client.query('ALTER TABLE laporan ALTER COLUMN is_sintetis SET DEFAULT TRUE');
    await client.query(`
      INSERT INTO cabang (id, nama, jenis, code)
      SELECT id, nama, jenis, (ARRAY['CTA','CTB','CTC','CTD'])[id]
      FROM jsonb_to_recordset($1::jsonb) AS x(id integer, nama text, jenis text)
      ON CONFLICT (id) DO NOTHING`, [JSON.stringify(branches)]);
    await client.query("SELECT setval('cabang_id_seq', GREATEST((SELECT last_value FROM cabang_id_seq), (SELECT max(id) FROM cabang)))");
    await client.query(`
      INSERT INTO menu (id, nama, harga_jual, modal_per_porsi, boleh_dijual_besok, category)
      SELECT id, nama, harga_jual, modal_per_porsi, boleh_dijual_besok, category
      FROM jsonb_to_recordset($1::jsonb) AS x(id text, nama text, harga_jual integer,
        modal_per_porsi integer, boleh_dijual_besok boolean, category text)
      ON CONFLICT (id) DO UPDATE SET category = EXCLUDED.category
      WHERE menu.category IN ('sapi', 'sayur', 'lainnya')`, [JSON.stringify(menus)]);
    const result = await client.query(`
      WITH sumber AS (
        SELECT * FROM jsonb_to_recordset($1::jsonb)
          AS x(id text, cabang_id integer, tanggal date, omzet integer, belanja integer)
      ), baru AS (
        INSERT INTO laporan (cabang_id, tanggal, omzet, belanja, sumber, status, is_sintetis)
        SELECT cabang_id, tanggal, omzet, belanja, 'web', 'final', TRUE FROM sumber
        ON CONFLICT (cabang_id, tanggal) DO NOTHING
        RETURNING id, cabang_id, tanggal
      )
      INSERT INTO laporan_item (laporan_id, menu_id, dimasak, sisa, jam_habis)
      SELECT baru.id, i.menu_id, i.dimasak, i.sisa, NULLIF(i.jam_habis, '')::time
      FROM baru JOIN sumber USING (cabang_id, tanggal)
      JOIN jsonb_to_recordset($2::jsonb) AS i(laporan_id text, menu_id text, dimasak integer, sisa integer, jam_habis text)
        ON i.laporan_id = sumber.id`, [JSON.stringify(shifted), JSON.stringify(items)]);
    if (!schema.has_menu_cabang) {
      await client.query(`
        INSERT INTO menu_cabang (menu_id, cabang_id)
        SELECT DISTINCT i.menu_id, l.cabang_id
        FROM laporan_item i JOIN laporan l ON l.id = i.laporan_id
        WHERE l.is_sintetis IS TRUE AND i.menu_id IS NOT NULL AND l.cabang_id IS NOT NULL
        ON CONFLICT (menu_id, cabang_id) DO NOTHING`);
    }
    const { rows: [counts] } = await client.query(`
      SELECT (SELECT count(*)::int FROM cabang) AS cabang,
             (SELECT count(*)::int FROM menu) AS menu,
             (SELECT count(*)::int FROM laporan WHERE is_sintetis IS TRUE) AS laporan,
             (SELECT max(tanggal)::text FROM laporan WHERE is_sintetis IS TRUE) AS "laporanTerakhir"`);
    await client.query('COMMIT');
    console.log('Dataset sintetis siap di siapmasak_demo.', counts, 'Rincian baru:', result.rowCount);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

importCsv().catch((err) => {
  console.error('Gagal mengimpor dataset demo:', err.message);
  process.exitCode = 1;
}).finally(() => db.end());
