const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');
const db = require('../src/db');

async function importCsv() {
  const dirData = path.resolve(__dirname, '../../data/seed');
  const fileLaporan = path.join(dirData, 'laporan.csv');
  const fileItem = path.join(dirData, 'laporan_item.csv');

  if (!fs.existsSync(fileLaporan) || !fs.existsSync(fileItem)) {
    console.error('File CSV belum tersedia di data/seed/');
    process.exit(1);
  }

  const daftarLaporan = parse(fs.readFileSync(fileLaporan), { columns: true, skip_empty_lines: true });
  const daftarItem = parse(fs.readFileSync(fileItem), { columns: true, skip_empty_lines: true });

  const klien = await db.connect();
  try {
    await klien.query('BEGIN');
    const petaId = new Map();

    for (const row of daftarLaporan) {
      const { rows } = await klien.query(
        `INSERT INTO laporan (cabang_id, tanggal, omzet, belanja, sumber, status, is_sintetis)
         VALUES ($1, $2, $3, $4, 'web', 'final', TRUE)
         ON CONFLICT (cabang_id, tanggal)
         DO UPDATE SET omzet=$3, belanja=$4, status='final', is_sintetis=TRUE
         RETURNING id`,
        [Number(row.cabang_id), row.tanggal, Number(row.omzet), Number(row.belanja)]
      );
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
  } catch (e) {
    await klien.query('ROLLBACK');
    console.error('Gagal impor CSV:', e);
  } finally {
    klien.release();
    await db.end();
  }
}

importCsv();