const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('csv-parse/sync');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const db = require('../src/db');
const branchIds = require('../src/services/branchIds');

async function importCsv() {
  const dirData = path.resolve(__dirname, '../../data/seed');
  const fileLaporan = path.join(dirData, 'laporan.csv');
  const fileItem = path.join(dirData, 'laporan_item.csv');

  if (!fs.existsSync(fileLaporan) || !fs.existsSync(fileItem)) {
    throw new Error('File CSV belum tersedia di data/seed/.');
  }

  const daftarLaporan = parse(fs.readFileSync(fileLaporan), { columns: true, skip_empty_lines: true });
  const daftarItem = parse(fs.readFileSync(fileItem), { columns: true, skip_empty_lines: true });
  const klien = await db.connect();
  try {
    await klien.query('BEGIN');
    const petaId = new Map();

    for (const row of daftarLaporan) {
      const cabangId = await branchIds.resolveBranchId(row.cabang_id);
      if (!cabangId) throw new Error(`Cabang ${row.cabang_id} pada laporan ${row.id} tidak ditemukan.`);
      const { rows } = await klien.query(
        `INSERT INTO laporan (cabang_id, tanggal, omzet, belanja, sumber, status, is_sintetis)
         VALUES ($1, $2, $3, $4, 'web', 'final', TRUE)
         ON CONFLICT (cabang_id, tanggal)
         DO UPDATE SET omzet=$3, belanja=$4, status='final', is_sintetis=TRUE
         WHERE laporan.is_sintetis IS TRUE
         RETURNING id`,
        [cabangId, row.tanggal, Number(row.omzet), Number(row.belanja)]
      );
      if (!rows[0]) {
        throw new Error(`Laporan ${row.id} pada ${row.tanggal} sudah berisi data non-sintetis; impor dibatalkan.`);
      }
      petaId.set(String(row.id), rows[0].id);
      await klien.query('DELETE FROM laporan_item WHERE laporan_id = $1', [rows[0].id]);
    }

    for (const item of daftarItem) {
      const laporanIdBaru = petaId.get(String(item.laporan_id));
      if (!laporanIdBaru) continue;
      await klien.query(
        `INSERT INTO laporan_item (laporan_id, menu_id, dimasak, sisa, jam_habis)
         VALUES ($1, $2, $3, $4, $5)`,
        [laporanIdBaru, item.menu_id, Number(item.dimasak), Number(item.sisa), item.jam_habis || null]
      );
    }

    await klien.query('COMMIT');
    console.log(`Berhasil mengimpor ${daftarLaporan.length} laporan sintetis.`);
  } catch (err) {
    await klien.query('ROLLBACK');
    throw err;
  } finally {
    klien.release();
    await db.end();
  }
}

importCsv().catch((err) => {
  console.error('Gagal impor CSV:', err.message);
  process.exitCode = 1;
});
