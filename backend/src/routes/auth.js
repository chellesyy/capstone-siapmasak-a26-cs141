const router = require('express').Router();
const Joi = require('joi');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { pemilik, authenticated, sessionSecret } = require('../middleware/auth');

const selectAccount = (publicOwner) => `SELECT u.*, COALESCE(to_jsonb(c)->>'nama', to_jsonb(c)->>'name') AS nama_cabang
  FROM ${publicOwner ? 'public.pengguna' : 'pengguna'} u LEFT JOIN ${publicOwner ? 'public.cabang' : 'cabang'} c
  ON c.id::text = NULLIF(COALESCE(NULLIF(to_jsonb(u)->>'cabang_id', ''), NULLIF(to_jsonb(u)->>'branch_id', '')), '')`;

async function findByLogin(login, publicOwner = false) {
  const ownerFilter = publicOwner ? " AND COALESCE(to_jsonb(u)->>'role', 'pemilik') = 'pemilik'" : '';
  const { rows: [user] } = await db.query(
    selectAccount(publicOwner) +
    " WHERE (LOWER(u.email) = LOWER($1) OR LOWER(COALESCE(to_jsonb(u)->>'username', '')) = LOWER($1))" +
    ownerFilter + " ORDER BY (LOWER(u.email) = LOWER($1)) DESC, u.id LIMIT 1",
    [login]
  );
  return user;
}

function session(user, publicOwner = false) {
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
  if (publicOwner) claims.publicOwner = true;
  return { user: profile, nama: name, token: jwt.sign(claims, sessionSecret(), { expiresIn: '7d' }) };
}

const reject = (res, status, message) => res.status(status).json({ error: message, message });

const skemaLogin = Joi.object({
  email: Joi.string().trim().required(),
  password: Joi.string().min(4).required(),
});

router.post('/login', async (req, res, next) => {
  const { error, value } = skemaLogin.validate(req.body);
  if (error) return reject(res, 400, error.message);

  try {
    let user = await findByLogin(value.email);
    const publicOwner = db.synthetic === true && !user;
    if (publicOwner) user = await findByLogin(value.email, true);
    if (!user || user.aktif === false || !(await bcrypt.compare(value.password, user.password_hash))) {
      return reject(res, 401, 'Email atau kata sandi salah.');
    }
    res.json(session(user, publicOwner));
  } catch (e) {
    next(e);
  }
});

router.get('/me', authenticated, async (req, res, next) => {
  try {
    const publicOwner = db.synthetic === true && req.user.publicOwner === true;
    const { rows: [user] } = await db.query(selectAccount(publicOwner) + ' WHERE u.id = $1', [req.user.id]);
    if (!user || user.aktif === false) return reject(res, 401, 'Akun tidak aktif.');
    res.json({
      id: user.id, nama: user.nama || user.name || 'Pemilik', email: user.email,
      role: user.role || 'pemilik', cabang_id: user.cabang_id || null, nama_cabang: user.nama_cabang || null,
      aktif: user.aktif !== false, dibuat_pada: user.dibuat_pada ?? null,
    });
  } catch (e) {
    next(e);
  }
});

router.put('/profile', authenticated, async (req, res, next) => {
  if (db.synthetic) return reject(res, 403, 'Ubah profil dari aplikasi operasional.');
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
    res.json({ user: updated.rows[0] });
  } catch (e) {
    if (e.code === '23505') return reject(res, 409, 'Email sudah digunakan.');
    next(e);
  }
});

const changeEmail = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().required(),
});
router.put('/email', pemilik, async (req, res, next) => {
  if (db.synthetic) return reject(res, 403, 'Ubah email dari aplikasi operasional.');
  const { value, error } = changeEmail.validate(req.body);
  if (error) return reject(res, 400, error.message);
  try {
    const { rows: [user] } = await db.query('SELECT * FROM pengguna WHERE id = $1', [req.user.id]);
    if (!user || !(await bcrypt.compare(value.password, user.password_hash))) {
      return reject(res, 400, 'Kata sandi saat ini salah.');
    }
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

const changePassword = Joi.object({
  oldPassword: Joi.string().required(),
  newPassword: Joi.string().min(8).custom((value, helpers) =>
    Buffer.byteLength(value) <= 72 ? value : helpers.error('string.max', { limit: 72 })
  ).required(),
  confirm: Joi.string().valid(Joi.ref('newPassword')).required(),
});
router.put('/password', authenticated, async (req, res, next) => {
  if (db.synthetic) return reject(res, 403, 'Ubah kata sandi dari aplikasi operasional.');
  const { value, error } = changePassword.validate(req.body);
  if (error) return reject(res, 400, 'Pastikan kata sandi baru minimal 8 karakter, maksimal 72 byte, dan konfirmasinya sama.');
  try {
    const { rows: [user] } = await db.query('SELECT password_hash FROM pengguna WHERE id = $1', [req.user.id]);
    if (!user || !(await bcrypt.compare(value.oldPassword, user.password_hash))) {
      return reject(res, 400, 'Kata sandi saat ini salah.');
    }
    const hash = await bcrypt.hash(value.newPassword, 12);
    const result = await db.query(
      'UPDATE pengguna SET password_hash = $1 WHERE id = $2 AND password_hash = $3',
      [hash, req.user.id, user.password_hash]
    );
    if (!result.rowCount) return reject(res, 409, 'Kata sandi sudah berubah. Silakan masuk kembali.');
    res.json({ message: 'Kata sandi diperbarui.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
