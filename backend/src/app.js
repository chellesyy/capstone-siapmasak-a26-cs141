const express = require('express');
const cors = require('cors');
const errorHandler = require('./middleware/error');

const authRoutes = require('./routes/auth');
const branchesRoutes = require('./routes/branches');
const menusRoutes = require('./routes/menus');
const dashboardRoutes = require('./routes/dashboard');
const analyticsRoutes = require('./routes/analytics');
const recommendationsRoutes = require('./routes/recommendations');
const reportsRoutes = require('./routes/reports');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

for (const prefix of ['/api', '/api/v1']) {
  app.use(`${prefix}/auth`, authRoutes);
  app.use(`${prefix}/branches`, branchesRoutes);
  app.use(`${prefix}/menus`, menusRoutes);
  app.use(`${prefix}/dashboard`, dashboardRoutes);
  app.use(`${prefix}/analytics`, analyticsRoutes);
  app.use(`${prefix}/recommendations`, recommendationsRoutes);
  app.use(`${prefix}/reports`, reportsRoutes);
}

app.use(errorHandler);

module.exports = app;
