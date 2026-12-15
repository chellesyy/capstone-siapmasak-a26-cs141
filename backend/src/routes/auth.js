const router = require('express').Router();
const Joi = require('joi');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');

const skemaLogin = Joi.object({
  email: Joi.string().required(),
  password: Joi.string().min(4).required(),
});

router.post('/login', async (req, res, next) => {
  const { error, value } = skemaLogin.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });

  try {
    const { rows } = await db.query(
      `SELECT u.*, c.nama AS nama_cabang
       FROM pengguna u LEFT JOIN cabang c ON c.id = u.cabang_id
       WHERE LOWER(u.email) = LOWER($1) OR LOWER(u.username) = LOWER($1)`,
      [value.email]
    );
    const user = rows[0];
    if (!user || !user.aktif || !(await bcrypt.compare(value.password, user.password_hash))) {
      return res.status(401).json({ error: 'Email atau password salah' });
    }
    const profile = { id: user.id, nama: user.nama, name: user.nama, email: user.email, role: user.role, cabang_id: user.cabang_id, nama_cabang: user.nama_cabang };
    const token = jwt.sign(profile, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: profile });
  } catch (e) {
    next(e);
  }
});

router.get('/me', require('../middleware/auth').authenticated, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT u.id, u.nama, u.email, u.role, u.cabang_id, u.aktif, u.dibuat_pada,
              c.nama AS nama_cabang
       FROM pengguna u LEFT JOIN cabang c ON c.id = u.cabang_id
       WHERE u.id = $1`,
      [req.user.id]
    );
    if (!rows[0] || !rows[0].aktif) return res.status(401).json({ error: 'Akun tidak aktif' });
    res.json(rows[0]);
  } catch (e) { next(e); }
});

router.put('/profile', require('../middleware/auth').authenticated, async (req, res, next) => {
  const skema = Joi.object({
    nama: Joi.string().trim().min(2).max(100).optional(),
    email: Joi.string().email().trim().optional(),
    current_password: Joi.string().min(4).required(),
  }).or('nama', 'email');
  const { error, value } = skema.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });
  try {
    const { rows } = await db.query('SELECT * FROM pengguna WHERE id = $1', [req.user.id]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(value.current_password, user.password_hash))) {
      return res.status(401).json({ error: 'Kata sandi saat ini salah' });
    }
    const email = value.email ? value.email.toLowerCase() : user.email;
    const nama = value.nama || user.nama;
    const updated = await db.query(
      'UPDATE pengguna SET nama = $1, email = $2 WHERE id = $3 RETURNING id, nama, email, role, cabang_id, aktif, dibuat_pada',
      [nama, email, req.user.id]
    );
    res.json({ user: updated.rows[0] });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Email sudah digunakan' });
    next(e);
  }
});

router.put('/password', require('../middleware/auth').authenticated, async (req, res, next) => {
  const skema = Joi.object({
    oldPassword: Joi.string().min(4).required(),
    newPassword: Joi.string().min(8).required(),
    confirm: Joi.string().valid(Joi.ref('newPassword')).required(),
  });
  const { error, value } = skema.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });
  try {
    const { rows } = await db.query('SELECT password_hash FROM pengguna WHERE id = $1', [req.user.id]);
    if (!rows[0] || !(await bcrypt.compare(value.oldPassword, rows[0].password_hash))) {
      return res.status(401).json({ error: 'Kata sandi lama salah' });
    }
    const hash = await bcrypt.hash(value.newPassword, 10);
    await db.query('UPDATE pengguna SET password_hash = $1 WHERE id = $2', [hash, req.user.id]);
    res.json({ message: 'Kata sandi berhasil diperbarui' });
  } catch (e) { next(e); }
});

module.exports = router;