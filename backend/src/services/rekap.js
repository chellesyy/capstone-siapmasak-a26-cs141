const db = require('../db');
const branchIds = require('./branchIds');

async function hitungRekapHarian(tanggal) {
  const { rows } = await db.query(
    `SELECT c.id AS cabang_id, c.nama,
            (l.id IS NOT NULL) AS sudah_lapor,
            l.omzet,
            COALESCE(l.is_sintetis, false) AS is_sintetis,
            SUM(i.sisa)::INTEGER AS total_sisa,
            SUM(CASE WHEN m.boleh_dijual_besok THEN 0 ELSE i.sisa * m.modal_per_porsi END)::INTEGER AS rupiah_terbuang
     FROM cabang c
     LEFT JOIN laporan l ON l.cabang_id = c.id AND l.tanggal = $1 AND l.status = 'final' AND l.is_sintetis IS FALSE
     LEFT JOIN laporan_item i ON i.laporan_id = l.id
     LEFT JOIN menu m ON m.id = i.menu_id
     GROUP BY c.id, c.nama, l.id, l.omzet, l.is_sintetis
     ORDER BY c.id`,
    [tanggal]
  );

  const cabang = await Promise.all(rows.map(async (r) => ({
    cabang_id: await branchIds.toContractBranchId(r.cabang_id),
    nama: r.nama,
    sudah_lapor: r.sudah_lapor,
    omzet: r.sudah_lapor ? Number(r.omzet || 0) : null,
    total_sisa: r.sudah_lapor ? Number(r.total_sisa || 0) : null,
    rupiah_terbuang: r.sudah_lapor ? Number(r.rupiah_terbuang || 0) : null,
  })));

  const total_rupiah_terbuang = cabang.reduce((acc, c) => acc + (c.rupiah_terbuang || 0), 0);
  const is_sintetis = rows.some((r) => r.is_sintetis);

  return { tanggal, is_sintetis, cabang, total_rupiah_terbuang };
}

async function hitungRekapTerbuang({ dari, sampai, cabang_id }) {
  const params = [dari, sampai];
  let filterCabang = '';
  if (cabang_id) {
    params.push(String(cabang_id));
    filterCabang = `AND l.cabang_id = $3`;
  }

  const { rows: perMenu } = await db.query(
    `SELECT m.id AS menu_id, m.nama,
            SUM(i.sisa)::INTEGER AS total_sisa,
            SUM(CASE WHEN m.boleh_dijual_besok THEN 0 ELSE i.sisa * m.modal_per_porsi END)::INTEGER AS rupiah_terbuang
     FROM laporan l
     JOIN laporan_item i ON i.laporan_id = l.id
     JOIN menu m ON m.id = i.menu_id
     WHERE l.status = 'final' AND l.is_sintetis IS FALSE AND l.tanggal BETWEEN $1 AND $2 ${filterCabang}
     GROUP BY m.id, m.nama
     HAVING SUM(i.sisa) > 0
     ORDER BY rupiah_terbuang DESC`,
    params
  );

  const { rows: perHari } = await db.query(
    `SELECT TO_CHAR(l.tanggal, 'YYYY-MM-DD') AS tanggal,
            SUM(CASE WHEN m.boleh_dijual_besok THEN 0 ELSE i.sisa * m.modal_per_porsi END)::INTEGER AS rupiah_terbuang
     FROM laporan l
     JOIN laporan_item i ON i.laporan_id = l.id
     JOIN menu m ON m.id = i.menu_id
     WHERE l.status = 'final' AND l.is_sintetis IS FALSE AND l.tanggal BETWEEN $1 AND $2 ${filterCabang}
     GROUP BY l.tanggal
     ORDER BY l.tanggal ASC`,
    params
  );

  return {
    dari,
    sampai,
    per_menu: perMenu.map((r) => ({
      menu_id: r.menu_id,
      nama: r.nama,
      total_sisa: Number(r.total_sisa || 0),
      rupiah_terbuang: Number(r.rupiah_terbuang || 0),
    })),
    per_hari: perHari.map((r) => ({
      tanggal: r.tanggal,
      rupiah_terbuang: Number(r.rupiah_terbuang || 0),
    })),
  };
}

module.exports = { hitungRekapHarian, hitungRekapTerbuang };