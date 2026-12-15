const router = require('express').Router();
const { pemilikAtauBot, pemilik } = require('../middleware/auth');
const { hitungRekapHarian, hitungRekapTerbuang } = require('../services/rekap');
const branchIds = require('../services/branchIds');

router.get('/harian', pemilikAtauBot, async (req, res, next) => {
  if (req.user?.role === 'kepala_cabang') {
    return res.status(403).json({ error: 'Ringkasan seluruh cabang hanya dapat diakses pemilik.' });
  }
  const tanggal = req.query.tanggal || new Date().toISOString().slice(0, 10);
  try { res.json(await hitungRekapHarian(tanggal)); } catch (e) { next(e); }
});

router.get('/terbuang', pemilik, async (req, res, next) => {
  const { dari, sampai, cabang_id } = req.query;
  if (!dari || !sampai) return res.status(400).json({ error: 'Parameter dari dan sampai wajib diisi (YYYY-MM-DD)' });
  if (req.user.role === 'kepala_cabang') {
    if (!req.user.cabang_id) return res.status(403).json({ error: 'Akun belum terhubung dengan cabang' });
  }
  let scopedBranch;
  if (req.user.role === 'kepala_cabang') {
    scopedBranch = String(req.user.cabang_id);
    if (cabang_id) {
      const requestedBranch = await branchIds.resolveBranchId(cabang_id);
      if (!requestedBranch) return res.status(404).json({ error: 'Cabang tidak ditemukan' });
      if (requestedBranch !== scopedBranch) return res.status(403).json({ error: 'Tidak dapat mengakses data cabang lain' });
    }
  } else if (cabang_id) {
    scopedBranch = await branchIds.resolveBranchId(cabang_id);
    if (!scopedBranch) return res.status(404).json({ error: 'Cabang tidak ditemukan' });
  }
  try { res.json(await hitungRekapTerbuang({ dari, sampai, cabang_id: scopedBranch })); } catch (e) { next(e); }
});

module.exports = router;
