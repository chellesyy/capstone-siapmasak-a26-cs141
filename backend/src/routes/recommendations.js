const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');
const { recommend } = require('../services/logic');

router.get('/', auth, async (req, res, next) => {
  try {
    const { branchId, date } = req.query;
    if (!branchId || !date) {
      return res.status(400).json({ message: 'branchId dan date wajib diisi.' });
    }

    const { rows: activeMenus } = await db.query(
      'SELECT id, name, category FROM menu WHERE active = TRUE ORDER BY id ASC'
    );

    const { rows: pastReports } = await db.query(
      `SELECT id, date
       FROM laporan
       WHERE branch_id = $1 AND date < $2
       ORDER BY date DESC
       LIMIT 7`,
      [branchId, date]
    );

    const reportIds = pastReports.map((r) => r.id);
    let pastItems = [];
    if (reportIds.length > 0) {
      const { rows } = await db.query(
        'SELECT menu_id, sold FROM laporan_item WHERE laporan_id = ANY($1::int[])',
        [reportIds]
      );
      pastItems = rows;
    }

    const payload = activeMenus.map((m) => {
      const history = pastItems.filter((i) => i.menu_id === m.id);
      return {
        menuId: m.id,
        name: m.name,
        category: m.category,
        result: recommend(history),
      };
    });

    res.json(payload);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
