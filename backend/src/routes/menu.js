const router = require('express').Router();
const Joi = require('joi');
const db = require('../db');
const { pemilik, pemilikSaja } = require('../middleware/auth');

const skemaMenu = Joi.object({
  id: Joi.string().pattern(/^[a-z0-9_]+$/).required(),
  nama: Joi.string().min(2).required(),
  harga_jual: Joi.number().integer().min(0).required(),
  modal_per_porsi: Joi.number().integer().min(0).required(),
  boleh_dijual_besok: Joi.boolean().default(false),
  aktif: Joi.boolean().default(true),
});

const skemaUpdateMenu = Joi.object({
  nama: Joi.string().min(2).required(),
  harga_jual: Joi.number().integer().min(0).required(),
  modal_per_porsi: Joi.number().integer().min(0).required(),
  boleh_dijual_besok: Joi.boolean().required(),
  aktif: Joi.boolean().required(),
});

router.get('/', pemilik, async (req, res, next) => {
  try {
    if (req.user.role === 'kepala_cabang') {
      if (!req.user.cabang_id) return res.status(403).json({ error: 'Akun belum terhubung dengan cabang' });
      const { rows } = await db.query(
        `SELECT m.id, m.nama
         FROM menu m JOIN menu_cabang mc ON mc.menu_id = m.id
         WHERE mc.cabang_id = $1 AND m.aktif = TRUE AND NOT m.deleted
         ORDER BY m.nama`,
        [req.user.cabang_id]
      );
      return res.json(rows);
    }
    const { rows } = await db.query('SELECT * FROM menu ORDER BY nama');
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.post('/', pemilikSaja, async (req, res, next) => {
  const { error, value } = skemaMenu.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });

  try {
    const { rows } = await db.query(
      `INSERT INTO menu (id, nama, harga_jual, modal_per_porsi, boleh_dijual_besok, aktif)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [value.id, value.nama, value.harga_jual, value.modal_per_porsi, value.boleh_dijual_besok, value.aktif]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    if (e.code === '23505') return res.status(400).json({ error: 'ID menu sudah digunakan' });
    next(e);
  }
});

router.put('/:id', pemilikSaja, async (req, res, next) => {
  const { error, value } = skemaUpdateMenu.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });

  try {
    const { rows } = await db.query(
      `UPDATE menu SET nama=$1, harga_jual=$2, modal_per_porsi=$3, boleh_dijual_besok=$4, aktif=$5
       WHERE id=$6 RETURNING *`,
      [value.nama, value.harga_jual, value.modal_per_porsi, value.boleh_dijual_besok, value.aktif, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Menu tidak ditemukan' });
    res.json(rows[0]);
  } catch (e) {
    next(e);
  }
});

module.exports = router;