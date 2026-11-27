const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');

router.get('/', auth, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'SELECT id, name, price, cost, category, active FROM menu ORDER BY id ASC'
    );
    res.json(rows.map((r) => ({
      ...r,
      price: Number(r.price),
      cost: Number(r.cost),
      active: Boolean(r.active),
    })));
  } catch (err) {
    next(err);
  }
});

router.post('/', auth, async (req, res, next) => {
  try {
    const { id, name, price, cost, category = 'daging', active = true } = req.body || {};
    if (!name || price == null || cost == null) {
      return res.status(400).json({ message: 'Nama, harga jual, dan modal wajib diisi.' });
    }
    const menuId = id || `m-${Date.now()}`;
    const { rows } = await db.query(
      `INSERT INTO menu (id, name, price, cost, category, active)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, price, cost, category, active`,
      [menuId, String(name).trim(), Number(price), Number(cost), category, Boolean(active)]
    );
    const row = rows[0];
    res.status(201).json({ ...row, price: Number(row.price), cost: Number(row.cost) });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', auth, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, price, cost, category, active } = req.body || {};

    const { rows: existing } = await db.query('SELECT * FROM menu WHERE id = $1', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Data tidak ditemukan.' });
    }

    const cur = existing[0];
    const { rows } = await db.query(
      `UPDATE menu
       SET name = $1,
           price = $2,
           cost = $3,
           category = $4,
           active = $5
       WHERE id = $6
       RETURNING id, name, price, cost, category, active`,
      [
        name !== undefined ? String(name).trim() : cur.name,
        price !== undefined ? Number(price) : Number(cur.price),
        cost !== undefined ? Number(cost) : Number(cur.cost),
        category !== undefined ? category : cur.category,
        active !== undefined ? Boolean(active) : Boolean(cur.active),
        id,
      ]
    );
    const row = rows[0];
    res.json({ ...row, price: Number(row.price), cost: Number(row.cost) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
