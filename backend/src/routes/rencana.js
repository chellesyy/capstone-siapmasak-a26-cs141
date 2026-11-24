const router = require('express').Router();
const db = require('../db');
const ml = require('../services/mlClient');
const { pemilikAtauBot } = require('../middleware/auth');

router.get('/', pemilikAtauBot, async (req, res, next) => {
  const cabang_id = Number(req.query.cabang_id), tanggal = req.query.tanggal;
  if (!cabang_id || !tanggal) return res.status(400).json({ error: 'Parameter cabang_id dan tanggal wajib diisi' });
  try {
    const hasil = await ml.forecast({ cabang_id, tanggal });
    await db.query('DELETE FROM rencana_masak WHERE cabang_id = $1 AND tanggal = $2', [cabang_id, tanggal]);
    for (const item of hasil.rencana || []) {
      await db.query('INSERT INTO rencana_masak (cabang_id, tanggal, menu_id, saran_masak, batas_bawah, batas_atas, model) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [cabang_id, tanggal, item.menu_id, item.saran_masak, item.batas_bawah, item.batas_atas, hasil.model]);
    }
    res.json(hasil);
  } catch (e) { next(e); }
});

module.exports = router;
