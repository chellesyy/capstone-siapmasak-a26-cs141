const router = require('express').Router();
const store = require('../services/webStore');

router.get('/menus', async (_req, res, next) => {
  try {
    const menus = await store.menus();
    res.json(
      menus
        .filter((menu) => menu.active)
        .map(({ id, name, price, category }) => ({ id, name, price, category }))
    );
  } catch (error) {
    next(error);
  }
});

module.exports = router;
