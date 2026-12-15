const router = require('express').Router();
const cookingPlan = require('../services/webPlan');
const { pemilikAtauBot } = require('../middleware/auth');

router.get('/', pemilikAtauBot, async (req, res, next) => {
  const branchId = req.query.branchId ?? req.query.cabang_id;
  const date = req.query.date ?? req.query.tanggal;
  if (typeof branchId !== 'string' || !branchId.trim() || branchId.length > 120
      || typeof date !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)
      || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
    return res.status(400).json({ message: 'Cabang dan tanggal yang valid (YYYY-MM-DD) wajib diisi.' });
  }
  try {
    res.json(await cookingPlan(branchId.trim(), date));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
