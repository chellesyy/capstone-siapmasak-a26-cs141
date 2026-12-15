const router = require('express').Router();
const Joi = require('joi');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { pemilik, authenticated } = require('../middleware/auth');

function session(user) {
  const name = user.nama || user.name || 'Pemilik';
  const profile = {
    id: user.id,
    email: user.email,
    name,
    nama: name,
    role: user.role || 'pemilik',
    cabang_id: user.cabang_id || null,
    nama_cabang: user.nama_cabang || null,
  };
  const claims = { id: profile.id, email: profile.email, role: profile.role, cabang_id: profile.cabang_id };
  return { user: profile, nama: name, token: jwt.sign(claims, process.env.JWT_SECRET, { expiresIn: '7d' }) };
}

const reject = (res, status, message) => res.status(status).json({ error: message, message });

const skemaLogin = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(4).required(),
});

router.post('/login', async (req, res, next) => {
  const { error, value } = skemaLogin.validate(req.body);
  if (error) return reject(res, 400, error.message);

  try {
    const { rows } = await db.query(
      `SELECT u.*, c.nama AS nama_cabang
       FROM pengguna u LEFT JOIN cabang c ON c.id = u.cabang_id
       WHERE LOWER(u.email) = $1`,
      [value.email.toLowerCase()]
    );
    const user = rows[0];
    if (!user || !user.aktif || !(await bcrypt.compare(value.password, user.password_hash))) {
      return reject(res, 401, 'Email atau kata sandi salah.');
    }
    res.json(session(user));
  } catch (e) {
    next(e);
  }
});

const changeEmail = Joi.object({ email: Joi.string().trim().lowercase().email().required(), password: Joi.string().required() });
const changePassword = Joi.object({
  oldPassword: Joi.string().required(),
  newPassword: Joi.string().min(8).custom((value, helpers) => Buffer.byteLength(value) <= 72 ? value : helpers.error('string.max', { limit: 72 })).required(),
  confirm: Joi.string().valid(Joi.ref('newPassword')).required(),
});

router.put('/email', pemilik, async (req, res, next) => {
  const { value, error } = changeEmail.validate(req.body);
  if (error) return reject(res, 400, error.message);
  try {
    const { rows: [user] } = await db.query('SELECT * FROM pengguna WHERE id = $1', [req.user.id]);
    if (!user || !(await bcrypt.compare(value.password, user.password_hash))) return reject(res, 400, 'Kata sandi saat ini salah.');
    const { rows: [updated] } = await db.query(
      'UPDATE pengguna SET email = $1 WHERE id = $2 AND password_hash = $3 AND NOT EXISTS ' +
      '(SELECT 1 FROM pengguna WHERE LOWER(email) = $1 AND id <> $2) RETURNING *',
      [value.email, user.id, user.password_hash]
    );
    if (!updated) return reject(res, 409, 'Email sudah dipakai atau akun berubah. Silakan coba lagi.');
    res.json(session(updated));
  } catch (err) {
    if (err.code === '23505') return reject(res, 409, 'Email sudah dipakai.');
    next(err);
  }
});

router.put('/password', pemilik, async (req, res, next) => {
  const { value, error } = changePassword.validate(req.body);
  if (error) return reject(res, 400, 'Pastikan kata sandi baru minimal 8 karakter, maksimal 72 byte, dan konfirmasinya sama.');
  try {
    const { rows: [user] } = await db.query('SELECT password_hash FROM pengguna WHERE id = $1', [req.user.id]);
    if (!user || !(await bcrypt.compare(value.oldPassword, user.password_hash))) return reject(res, 400, 'Kata sandi saat ini salah.');
    const hash = await bcrypt.hash(value.newPassword, 12);
    const result = await db.query('UPDATE pengguna SET password_hash = $1 WHERE id = $2 AND password_hash = $3', [hash, req.user.id, user.password_hash]);
    if (!result.rowCount) return reject(res, 409, 'Kata sandi sudah berubah. Silakan masuk kembali.');
    res.json({ message: 'Kata sandi diperbarui.' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticated, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT u.id, u.nama, u.email, u.role, u.cabang_id, u.aktif, u.dibuat_pada,
              c.nama AS nama_cabang
       FROM pengguna u LEFT JOIN cabang c ON c.id = u.cabang_id
       WHERE u.id = $1`,
      [req.user.id]
    );
    if (!rows[0] || !rows[0].aktif) return reject(res, 401, 'Akun tidak aktif.');
    res.json({ ...rows[0], name: rows[0].nama });
  } catch (e) { next(e); }
});

router.put('/profile', authenticated, async (req, res, next) => {
  const skema = Joi.object({
    nama: Joi.string().trim().min(2).max(100).optional(),
    email: Joi.string().email().trim().optional(),
    current_password: Joi.string().min(4).required(),
  }).or('nama', 'email');
  const { error, value } = skema.validate(req.body);
  if (error) return reject(res, 400, error.message);
  try {
    const { rows } = await db.query('SELECT * FROM pengguna WHERE id = $1', [req.user.id]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(value.current_password, user.password_hash))) {
      return reject(res, 401, 'Kata sandi saat ini salah.');
    }
    const email = value.email ? value.email.toLowerCase() : user.email;
    const nama = value.nama || user.nama;
    const updated = await db.query(
      'UPDATE pengguna SET nama = $1, email = $2 WHERE id = $3 RETURNING id, nama, email, role, cabang_id, aktif, dibuat_pada',
      [nama, email, req.user.id]
    );
    res.json({ user: { ...updated.rows[0], name: updated.rows[0].nama } });
  } catch (e) {
    if (e.code === '23505') return reject(res, 409, 'Email sudah digunakan.');
    next(e);
  }
});

module.exports = router;