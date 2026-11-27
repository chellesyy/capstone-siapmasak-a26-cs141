const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');

router.get('/', auth, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'SELECT id, name, code, address, manager, closing, active FROM cabang ORDER BY id ASC'
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', auth, async (req, res, next) => {
  try {
    const { id, name, code, address = '', manager = '', closing = '21:00', active = true } = req.body || {};
    if (!name || !code) {
      return res.status(400).json({ message: 'Nama dan kode cabang wajib diisi.' });
    }
    const branchId = id || `c-${Date.now()}`;
    const cleanCode = String(code).trim().toUpperCase();

    const { rows } = await db.query(
      `INSERT INTO cabang (id, name, code, address, manager, closing, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name, code, address, manager, closing, active`,
      [branchId, String(name).trim(), cleanCode, String(address).trim(), String(manager).trim(), closing, Boolean(active)]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'Kode cabang sudah dipakai.' });
    }
    next(err);
  }
});

router.put('/:id', auth, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, code, address, manager, closing, active } = req.body || {};

    const { rows: existing } = await db.query('SELECT * FROM cabang WHERE id = $1', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Data tidak ditemukan.' });
    }

    const cur = existing[0];
    const { rows } = await db.query(
      `UPDATE cabang
       SET name = $1,
           code = $2,
           address = $3,
           manager = $4,
           closing = $5,
           active = $6
       WHERE id = $7
       RETURNING id, name, code, address, manager, closing, active`,
      [
        name !== undefined ? String(name).trim() : cur.name,
        code !== undefined ? String(code).trim().toUpperCase() : cur.code,
        address !== undefined ? String(address).trim() : cur.address,
        manager !== undefined ? String(manager).trim() : cur.manager,
        closing !== undefined ? closing : cur.closing,
        active !== undefined ? Boolean(active) : cur.active,
        id,
      ]
    );
    res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'Kode cabang sudah dipakai.' });
    }
    next(err);
  }
});

module.exports = router;
