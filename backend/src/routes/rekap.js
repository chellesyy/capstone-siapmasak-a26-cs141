const router = require('express').Router();
const { pemilikAtauBot, pemilik } = require('../middleware/auth');
const { hitungRekapHarian, hitungRekapTerbuang } = require('../services/rekap');

router.get('/harian', pemilikAtauBot, async (req, res, next) => {
  const tanggal = req.query.tanggal || new Date().toISOString().slice(0, 10);
  try { res.json(await hitungRekapHarian(tanggal)); } catch (e) { next(e); }
});

router.get('/terbuang', pemilik, async (req, res, next) => {
  const { dari, sampai, cabang_id } = req.query;
  if (!dari || !sampai) return res.status(400).json({ error: 'Parameter dari dan sampai wajib diisi (YYYY-MM-DD)' });
  try { res.json(await hitungRekapTerbuang({ dari, sampai, cabang_id })); } catch (e) { next(e); }
});

module.exports = router;
