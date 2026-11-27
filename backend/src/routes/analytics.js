const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');
const { addDays, isoDate, summarize } = require('../services/logic');

router.get('/', auth, async (req, res, next) => {
  try {
    const days = Math.max(1, Number(req.query.days) || 7);
    const branchId = req.query.branchId || null;

    const today = isoDate();
    const dates = Array.from({ length: days }, (_, i) => addDays(today, i - days + 1));
    const startDate = dates[0];
    const endDate = dates[dates.length - 1];

    const params = [startDate, endDate];
    let branchFilter = '';
    if (branchId) {
      params.push(branchId);
      branchFilter = `AND l.branch_id = $${params.length}`;
    }

    const { rows: laporanRows } = await db.query(
      `SELECT l.id, l.branch_id, l.date, l.revenue, l.waste, l.cooked, l.sold, l.leftover
       FROM laporan l
       WHERE l.date >= $1 AND l.date <= $2 ${branchFilter}`,
      params
    );

    const { rows: itemRows } = await db.query(
      `SELECT li.laporan_id, li.menu_id, li.cooked, li.sold, li.leftover, li.price, li.cost, l.date
       FROM laporan_item li
       JOIN laporan l ON l.id = li.laporan_id
       WHERE l.date >= $1 AND l.date <= $2 ${branchFilter}`,
      params
    );

    const { rows: allMenus } = await db.query('SELECT id, name FROM menu ORDER BY id ASC');

    const series = dates.map((date) => {
      const rs = laporanRows.filter((r) => r.date === date);
      if (rs.length === 0) {
        return { date, reports: 0, revenue: null, waste: null, leftover: null };
      }
      const agg = rs.reduce(
        (a, r) => ({
          revenue: a.revenue + Number(r.revenue),
          waste: a.waste + Number(r.waste),
          leftover: a.leftover + Number(r.leftover),
          cooked: a.cooked + Number(r.cooked),
          sold: a.sold + Number(r.sold),
        }),
        { revenue: 0, waste: 0, leftover: 0, cooked: 0, sold: 0 }
      );
      return { date, reports: rs.length, ...agg };
    });

    const total = summarize(itemRows);

    const byMenu = allMenus
      .map((m) => {
        const mItems = itemRows.filter((i) => i.menu_id === m.id);
        return {
          name: m.name,
          ...summarize(mItems),
        };
      })
      .filter((m) => m.cooked > 0)
      .sort((a, b) => b.waste - a.waste);

    res.json({
      series,
      byMenu,
      total,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
