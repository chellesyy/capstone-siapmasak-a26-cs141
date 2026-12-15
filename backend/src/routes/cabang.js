const router = require('express').Router();
const Joi = require('joi');
const db = require('../db');
const { pemilik, pemilikSaja } = require('../middleware/auth');
const branchIds = require('../services/branchIds');

router.get('/', pemilik, async (req, res, next) => {
  try {
    const params = [];
    let where = '';
    if (req.user.role === 'kepala_cabang') {
      params.push(req.user.cabang_id);
      where = 'WHERE id = $1';
    }
    const { rows } = await db.query(`SELECT * FROM cabang ${where} ORDER BY id`, params);
    const branches = await Promise.all(rows.map(async (row) => ({
      id: await branchIds.toContractBranchId(row.id),
      name: row.nama || row.name,
      nama: row.nama || row.name,
      jenis: row.jenis || null,
      no_wa_pelapor: row.no_wa_pelapor || null,
      address: row.address || '',
      manager: row.manager || '',
      closing: row.closing || '21:00',
      active: row.aktif !== false && row.active !== false,
      aktif: row.aktif !== false && row.active !== false,
    })));
    res.json(branches);
  } catch (e) {
    next(e);
  }
});

router.get('/:id/monitoring', pemilik, async (req, res, next) => {
  const databaseBranchId = await branchIds.resolveBranchId(req.params.id);
  if (!databaseBranchId) return res.status(404).json({ error: 'Cabang tidak ditemukan' });
  if (req.user.role === 'kepala_cabang' && String(req.user.cabang_id) !== databaseBranchId) {
    return res.status(403).json({ error: 'Tidak dapat mengakses rincian cabang lain' });
  }
  const from = req.query.from || new Date().toISOString().slice(0, 10);
  const to = req.query.to || from;
  try {
    const branchResult = await db.query('SELECT * FROM cabang WHERE id::text = $1', [databaseBranchId]);
    if (!branchResult.rows[0]) return res.status(404).json({ error: 'Cabang tidak ditemukan' });
    const reportResult = await db.query(
      `SELECT l.*, c.nama AS nama_cabang,
              COALESCE(SUM(li.dimasak),0)::INTEGER AS cooked,
              COALESCE(SUM(li.dimasak - li.sisa),0)::INTEGER AS sold,
              COALESCE(SUM(li.sisa),0)::INTEGER AS leftover
       FROM laporan l
       JOIN cabang c ON c.id = l.cabang_id
       LEFT JOIN laporan_item li ON li.laporan_id = l.id
       WHERE l.cabang_id = $1 AND l.tanggal BETWEEN $2 AND $3 AND l.status = 'final' AND l.is_sintetis IS FALSE
       GROUP BY l.id, c.nama
       ORDER BY l.tanggal`,
      [databaseBranchId, from, to]
    );
    const reports = reportResult.rows;
    const summary = reports.reduce((acc, r) => {
      acc.revenue += Number(r.omzet || 0);
      acc.cooked += Number(r.cooked || 0);
      acc.sold += Number(r.sold || 0);
      acc.leftover += Number(r.leftover || 0);
      return acc;
    }, { revenue: 0, cooked: 0, sold: 0, leftover: 0, waste: 0 });
    const wasteResult = await db.query(
      `SELECT COALESCE(SUM(li.sisa * m.modal_per_porsi),0)::INTEGER AS waste
       FROM laporan l JOIN laporan_item li ON li.laporan_id = l.id JOIN menu m ON m.id = li.menu_id
       WHERE l.cabang_id = $1 AND l.tanggal BETWEEN $2 AND $3 AND l.status = 'final' AND l.is_sintetis IS FALSE
         AND NOT m.boleh_dijual_besok`,
      [databaseBranchId, from, to]
    );
    summary.waste = Number(wasteResult.rows[0]?.waste || 0);
    const totalDays = Math.floor((new Date(to) - new Date(from)) / 86400000) + 1;
    res.json({
      branch: {
        ...branchResult.rows[0],
        id: await branchIds.toContractBranchId(branchResult.rows[0].id),
        name: branchResult.rows[0].nama || branchResult.rows[0].name,
      },
      range: { from, to, days: totalDays },
      status: { hasReports: reports.length > 0, reportedDays: reports.length, totalDays, missingDates: [] },
      summary,
      menus: [],
      waste: [],
    });
  } catch (e) { next(e); }
});

const skemaUpdateCabang = Joi.object({
  nama: Joi.string().min(2).required(),
  jenis: Joi.string().valid('kota', 'kampung').required(),
  no_wa_pelapor: Joi.string().allow(null, ''),
});

router.put('/:id', pemilikSaja, async (req, res, next) => {
  const { error, value } = skemaUpdateCabang.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });

  try {
    const databaseBranchId = await branchIds.resolveBranchId(req.params.id);
    if (!databaseBranchId) return res.status(404).json({ error: 'Cabang tidak ditemukan' });
    const { rows } = await db.query(
      'UPDATE cabang SET nama=$1, jenis=$2, no_wa_pelapor=$3 WHERE id::text=$4 RETURNING *',
      [value.nama, value.jenis, value.no_wa_pelapor || null, databaseBranchId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Cabang tidak ditemukan' });
    res.json({ ...rows[0], id: await branchIds.toContractBranchId(rows[0].id) });
  } catch (e) {
    next(e);
  }
});

module.exports = router;