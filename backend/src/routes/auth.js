const router = require('express').Router();
const Joi = require('joi');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');

const skemaLogin = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(4).required(),
});

router.post('/login', async (req, res, next) => {
  const { error, value } = skemaLogin.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });

  try {
    const { rows } = await db.query('SELECT * FROM pengguna WHERE email = $1', [value.email]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(value.password, user.password_hash))) {
      return res.status(401).json({ error: 'Email atau password salah' });
    }
    const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, nama: 'Pemilik' });
  } catch (e) {
    next(e);
  }
});

module.exports = router;