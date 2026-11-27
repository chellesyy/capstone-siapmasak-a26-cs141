const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');
const { addDays, isoDate, summarize } = require('../services/logic');

router.get('/', auth, async (req, res, next) => {
  try {
    const date = req.query.date || isoDate();
    const start7 = addDays(date, -6);

    const { rows: activeBranches } = await db.query(
      'SELECT id, name, code, address, manager, closing, active FROM cabang WHERE active = TRUE ORDER BY id ASC'
    );

    const { rows: laporanRows } = await db.query(
      `SELECT id, branch_id, date, revenue, waste, cooked, sold, leftover
       FROM laporan
       WHERE date >= $1 AND date <= $2`,
      [start7, date]
    );

    const mapByBranchDate = new Map();
    for (const r of laporanRows) {
      mapByBranchDate.set(`${r.branch_id}::${r.date}`, {
        ...r,
        revenue: Number(r.revenue),
        waste: Number(r.waste),
        cooked: Number(r.cooked),
        sold: Number(r.sold),
        leftover: Number(r.leftover),
      });
    }

    const branches = activeBranches.map((b) => {
      const repToday = mapByBranchDate.get(`${b.id}::${date}`);
      const trend = Array.from({ length: 7 }, (_, i) => {
        const dStr = addDays(date, i - 6);
        const x = mapByBranchDate.get(`${b.id}::${dStr}`);
        return x ? Number(x.revenue) : null;
      });
      const stats = repToday
        ? {
            revenue: repToday.revenue,
            waste: repToday.waste,
            leftover: repToday.leftover,
            cooked: repToday.cooked,
            sold: repToday.sold,
          }
        : { revenue: 0, waste: 0, leftover: 0, cooked: 0, sold: 0 };

      return {
        ...b,
        reported: Boolean(repToday),
        trend,
        ...stats,
      };
    });

    const reported = branches.filter((b) => b.reported);
    const total = reported.reduce(
      (a, b) => ({
        revenue: a.revenue + b.revenue,
        waste: a.waste + b.waste,
        leftover: a.leftover + b.leftover,
        cooked: a.cooked + b.cooked,
        sold: a.sold + b.sold,
      }),
      { revenue: 0, waste: 0, leftover: 0, cooked: 0, sold: 0 }
    );

    const yesterday = addDays(date, -1);
    const prevReports = reported.map((b) => mapByBranchDate.get(`${b.id}::${yesterday}`));
    const previousWaste =
      reported.length > 0 && prevReports.every(Boolean)
        ? prevReports.reduce((acc, r) => acc + r.waste, 0)
        : null;

    res.json({
      date,
      ...total,
      previousWaste,
      reportedCount: reported.length,
      branchCount: branches.length,
      branches,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
