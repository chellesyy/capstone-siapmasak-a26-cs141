const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');
const { summarize } = require('../services/logic');
const { bacaLaporan, hasilKeBaris } = require('../services/ml');

// Teks laporan WA -> baris siap diperiksa di halaman Tempel Laporan (dibaca model ml-api).
router.post('/parse', auth, async (req, res, next) => {
  try {
    const { branchId, date, text } = req.body || {};
    if (!branchId || !date || !String(text || '').trim()) {
      return res.status(400).json({ message: 'branchId, date, dan text wajib diisi.' });
    }
    const hasil = await bacaLaporan({ text, branchId, date });
    const { rows: menus } = await db.query('SELECT id, name FROM menu WHERE active = TRUE');
    res.json(hasilKeBaris(hasil, menus));
  } catch (err) {
    next(err);
  }
});

router.get('/', auth, async (req, res, next) => {
  try {
    const { branchId, date } = req.query;
    if (!branchId || !date) {
      return res.status(400).json({ message: 'branchId dan date wajib diisi.' });
    }
    const { rows } = await db.query(
      'SELECT id FROM laporan WHERE branch_id = $1 AND date = $2 LIMIT 1',
      [branchId, date]
    );
    res.json({ exists: rows.length > 0 });
  } catch (err) {
    next(err);
  }
});

router.post('/', auth, async (req, res, next) => {
  const client = await db.connect();
  try {
    const { branchId, date, items } = req.body || {};
    if (!branchId || !date || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'branchId, date, dan items wajib diisi.' });
    }

    const { rows: menuRows } = await client.query('SELECT id, price, cost FROM menu');
    const menuMap = new Map(menuRows.map((m) => [m.id, { price: Number(m.price), cost: Number(m.cost) }]));

    const enrichedItems = items.map((i) => {
      const m = menuMap.get(i.menuId);
      if (!m) {
        const err = new Error(`Menu ${i.menuId} tidak ditemukan.`);
        err.status = 400;
        throw err;
      }
      const cooked = Number(i.cooked);
      const sold = Number(i.sold);
      const leftover = Number(i.leftover);
      if (
        !Number.isInteger(cooked) || cooked < 0 ||
        !Number.isInteger(sold) || sold < 0 ||
        !Number.isInteger(leftover) || leftover < 0 ||
        sold + leftover !== cooked
      ) {
        const err = new Error('Data porsi tidak valid: laku + sisa harus sama dengan masak.');
        err.status = 400;
        throw err;
      }
      return {
        menuId: i.menuId,
        cooked,
        sold,
        leftover,
        price: m.price,
        cost: m.cost,
      };
    });

    const totals = summarize(enrichedItems);

    await client.query('BEGIN');

    const { rows: lapRows } = await client.query(
      `INSERT INTO laporan (branch_id, date, revenue, waste, cooked, sold, leftover)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (branch_id, date) DO UPDATE SET
         revenue = EXCLUDED.revenue,
         waste = EXCLUDED.waste,
         cooked = EXCLUDED.cooked,
         sold = EXCLUDED.sold,
         leftover = EXCLUDED.leftover
       RETURNING id`,
      [branchId, date, totals.revenue, totals.waste, totals.cooked, totals.sold, totals.leftover]
    );

    const laporanId = lapRows[0].id;
    await client.query('DELETE FROM laporan_item WHERE laporan_id = $1', [laporanId]);

    for (const it of enrichedItems) {
      await client.query(
        `INSERT INTO laporan_item (laporan_id, menu_id, cooked, sold, leftover, price, cost)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [laporanId, it.menuId, it.cooked, it.sold, it.leftover, it.price, it.cost]
      );
    }

    await client.query('COMMIT');
    res.json(totals);
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
