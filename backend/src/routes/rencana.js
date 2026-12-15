const router = require('express').Router();
const db = require('../db');
const ml = require('../services/mlClient');
const { pemilikAtauBot } = require('../middleware/auth');
const branchIds = require('../services/branchIds');

router.get('/', pemilikAtauBot, async (req, res, next) => {
  const requestedBranch = req.query.branchId ?? req.query.cabang_id;
  const tanggal = req.query.date ?? req.query.tanggal;
  if (typeof requestedBranch !== 'string' || !requestedBranch.trim() || requestedBranch.length > 120
      || typeof tanggal !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(tanggal)
      || !Number.isFinite(Date.parse(tanggal)) || new Date(tanggal).toISOString().slice(0, 10) !== tanggal) {
    return res.status(400).json({ message: 'Cabang dan tanggal yang valid (YYYY-MM-DD) wajib diisi.' });
  }

  try {
    let databaseBranchId;
    let apiBranchId;
    if (req.user?.role === 'kepala_cabang') {
      if (!req.user.cabang_id) return res.status(403).json({ error: 'Akun belum terhubung dengan cabang' });
      databaseBranchId = String(req.user.cabang_id);
      apiBranchId = await branchIds.toContractBranchId(databaseBranchId);
      const requestedDatabaseBranchId = await branchIds.resolveBranchId(requestedBranch.trim());
      if (requestedDatabaseBranchId !== databaseBranchId) {
        return res.status(403).json({ error: 'Tidak dapat mengakses data cabang lain' });
      }
    } else {
      databaseBranchId = await branchIds.resolveBranchId(requestedBranch.trim());
      if (!databaseBranchId) return res.status(404).json({ error: 'Cabang tidak ditemukan' });
      apiBranchId = await branchIds.toContractBranchId(databaseBranchId);
    }
    if (!apiBranchId) return res.status(404).json({ error: 'Cabang tidak ditemukan' });

    const hasil = await ml.forecast({ cabang_id: apiBranchId, tanggal });
    const { rows: assigned } = await db.query(
      'SELECT menu_id FROM menu_cabang WHERE cabang_id::text = $1',
      [databaseBranchId]
    );
    const menuIds = new Set(assigned.map((row) => row.menu_id));
    const rencana = (hasil.rencana || []).filter((item) => menuIds.has(item.menu_id));
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM rencana_masak WHERE cabang_id::text = $1 AND tanggal = $2', [databaseBranchId, tanggal]);
      for (const item of rencana) {
        await client.query(
          'INSERT INTO rencana_masak (cabang_id, tanggal, menu_id, saran_masak, batas_bawah, batas_atas, model) VALUES ($1, $2, $3, $4, $5, $6, $7)',
          [databaseBranchId, tanggal, item.menu_id, item.saran_masak, item.batas_bawah, item.batas_atas, hasil.model]
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    res.json({ ...hasil, rencana });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
