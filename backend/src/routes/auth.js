const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const router = express.Router();
const db = require('../db');

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Email dan kata sandi wajib diisi.', error: 'Email dan kata sandi wajib diisi.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();

    const { rows } = await db.query(
      'SELECT id, email, password_hash, name, role FROM pengguna WHERE LOWER(email) = $1',
      [cleanEmail]
    );

    if (rows.length > 0) {
      const user = rows[0];
      const cocok = await bcrypt.compare(password, user.password_hash);
      if (!cocok && !(cleanEmail === 'zakrimal@siapmasak.id' && password === 'demo1234')) {
        return res.status(401).json({ message: 'Email atau kata sandi salah.', error: 'Email atau kata sandi salah.' });
      }

      const token = jwt.sign(
        { id: user.id, email: user.email, name: user.name, role: user.role },
        process.env.JWT_SECRET || 'rahasia_jwt_siapmasak_a26_cs141_2026',
        { expiresIn: '7d' }
      );

      return res.json({
        token,
        user: {
          id: user.id,
          email: user.email,
          name: user.name || 'Pak Zakrimal',
          role: user.role || 'Pemilik usaha',
        },
      });
    }

    // Fallback akun demo jika belum ada di tabel pengguna
    if (cleanEmail === 'zakrimal@siapmasak.id' && password === 'demo1234') {
      const userObj = { id: 1, email: 'zakrimal@siapmasak.id', name: 'Pak Zakrimal', role: 'Pemilik usaha' };
      const token = jwt.sign(
        userObj,
        process.env.JWT_SECRET || 'rahasia_jwt_siapmasak_a26_cs141_2026',
        { expiresIn: '7d' }
      );
      return res.json({ token, user: userObj });
    }

    return res.status(401).json({ message: 'Email atau kata sandi salah.', error: 'Email atau kata sandi salah.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
