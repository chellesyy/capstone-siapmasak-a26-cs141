const router = require('express').Router();
const Joi = require('joi');
const db = require('../db');
const { pemilik } = require('../middleware/auth');

router.get('/', pemilik, async (req, res, next) => {
  try {
    const { rows } = await db.query('SELECT * FROM cabang ORDER BY id');
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

const skemaUpdateCabang = Joi.object({
  nama: Joi.string().min(2).required(),
  jenis: Joi.string().valid('kota', 'kampung').required(),
  no_wa_pelapor: Joi.string().allow(null, ''),
});

router.put('/:id', pemilik, async (req, res, next) => {
  const { error, value } = skemaUpdateCabang.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });

  try {
    const { rows } = await db.query(
      'UPDATE cabang SET nama=$1, jenis=$2, no_wa_pelapor=$3 WHERE id=$4 RETURNING *',
      [value.nama, value.jenis, value.no_wa_pelapor || null, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Cabang tidak ditemukan' });
    res.json(rows[0]);
  } catch (e) {
    next(e);
  }
});

module.exports = router;