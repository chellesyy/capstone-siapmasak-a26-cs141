const router = require('express').Router();
const Joi = require('joi');
const bcrypt = require('bcrypt');
const db = require('../db');
const { pemilikSaja } = require('../middleware/auth');

const cabangId = Joi.alternatives().try(
  Joi.number().integer().min(1),
  Joi.string().trim().min(1).max(120)
);

router.get('/', pemilikSaja, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT u.id, u.nama, u.email, u.username, u.role, u.cabang_id, u.aktif, u.dibuat_pada,
              COALESCE(to_jsonb(c)->>'nama', to_jsonb(c)->>'name') AS nama_cabang
       FROM pengguna u LEFT JOIN cabang c ON c.id::text = u.cabang_id::text
       WHERE u.role = 'kepala_cabang'
       ORDER BY u.dibuat_pada DESC, u.id DESC`
    );
    res.json(rows);
  } catch (e) { next(e); }
});

router.post('/', pemilikSaja, async (req, res, next) => {
  const skema = Joi.object({
    nama: Joi.string().trim().min(2).max(100).required(),
    email: Joi.string().email().trim().required(),
    username: Joi.string().trim().alphanum().min(3).max(50).optional().allow(''),
    password: Joi.string().min(8).required(),
    cabang_id: cabangId.required(),
  });
  const { error, value } = skema.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });
  try {
    const branch = await db.query('SELECT id FROM cabang WHERE id::text = $1', [String(value.cabang_id)]);
    if (!branch.rows[0]) return res.status(404).json({ error: 'Cabang tidak ditemukan' });
    const taken = await db.query(
      'SELECT id FROM pengguna WHERE cabang_id::text = $1 AND role = $2 AND aktif = TRUE',
      [String(value.cabang_id), 'kepala_cabang']
    );
    if (taken.rows[0]) return res.status(409).json({ error: 'Cabang sudah memiliki kepala cabang aktif' });
    const hash = await bcrypt.hash(value.password, 10);
    const { rows } = await db.query(
      `      INSERT INTO pengguna (nama, email, username, password_hash, role, cabang_id, aktif)
      VALUES ($1, LOWER($2), NULLIF(LOWER($3), ''), $4, 'kepala_cabang', $5, TRUE)
      RETURNING id, nama, email, username, role, cabang_id, aktif, dibuat_pada`,
      [value.nama, value.email, value.username || '', hash, value.cabang_id]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Email sudah digunakan' });
    next(e);
  }
});

router.put('/:id', pemilikSaja, async (req, res, next) => {
  const skema = Joi.object({
    nama: Joi.string().trim().min(2).max(100).optional(),
    email: Joi.string().email().trim().optional(),
    username: Joi.string().trim().alphanum().min(3).max(50).optional().allow(''),
    cabang_id: cabangId.optional(),
  }).min(1);
  const { error, value } = skema.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });
  try {
    const current = await db.query("SELECT id, role FROM pengguna WHERE id = $1 AND role = 'kepala_cabang'", [req.params.id]);
    if (!current.rows[0]) return res.status(404).json({ error: 'Akun kepala cabang tidak ditemukan' });
    if (value.cabang_id) {
      const branch = await db.query('SELECT id FROM cabang WHERE id::text = $1', [String(value.cabang_id)]);
      if (!branch.rows[0]) return res.status(404).json({ error: 'Cabang tidak ditemukan' });
      const occupied = await db.query(
        "SELECT id FROM pengguna WHERE cabang_id::text=$1 AND role='kepala_cabang' AND aktif=TRUE AND id<>$2",
        [String(value.cabang_id), req.params.id]
      );
      if (occupied.rows[0]) return res.status(409).json({ error: 'Cabang sudah memiliki kepala cabang aktif' });
    }
    const fields = [], params = [];
    if (value.nama) { params.push(value.nama); fields.push(`nama = $${params.length}`); }
    if (value.email) { params.push(value.email.toLowerCase()); fields.push(`email = $${params.length}`); }
    if (value.username !== undefined) { params.push(value.username ? value.username.toLowerCase() : null); fields.push(`username = $${params.length}`); }
    if (value.cabang_id) { params.push(String(value.cabang_id)); fields.push(`cabang_id = $${params.length}`); }
    params.push(req.params.id);
    const { rows } = await db.query(
      `UPDATE pengguna SET ${fields.join(', ')} WHERE id = $${params.length}
       RETURNING id, nama, email, role, cabang_id, aktif, dibuat_pada`,
      params
    );
    res.json(rows[0]);
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Email sudah digunakan' });
    next(e);
  }
});

router.patch('/:id/status', pemilikSaja, async (req, res, next) => {
  const skema = Joi.object({ aktif: Joi.boolean().required() });
  const { error, value } = skema.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });
  try {
    const { rows } = await db.query(
      `UPDATE pengguna SET aktif = $1 WHERE id = $2 AND role = 'kepala_cabang'
       RETURNING id, nama, email, role, cabang_id, aktif, dibuat_pada`,
      [value.aktif, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Akun kepala cabang tidak ditemukan' });
    res.json(rows[0]);
  } catch (e) { next(e); }
});

router.post('/:id/reset-password', pemilikSaja, async (req, res, next) => {
  const skema = Joi.object({ password: Joi.string().min(8).required() });
  const { error, value } = skema.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });
  try {
    const hash = await bcrypt.hash(value.password, 10);
    const { rows } = await db.query(
      `UPDATE pengguna SET password_hash = $1 WHERE id = $2 AND role = 'kepala_cabang'
       RETURNING id`,
      [hash, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Akun kepala cabang tidak ditemukan' });
    res.json({ message: 'Password berhasil direset' });
  } catch (e) { next(e); }
});

module.exports = router;
