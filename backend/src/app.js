require('dotenv').config();
const express = require('express');
const path = require('node:path');
const cors = require('cors');
const db = require('./db');

const app = express();
const defaultDevOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
];
const configuredOrigin = process.env.FRONTEND_URL?.trim();
const allowedOrigins = new Set(
  (configuredOrigin ? [configuredOrigin] : process.env.NODE_ENV === 'production' ? [] : defaultDevOrigins)
    .map((origin) => new URL(origin).origin)
);

app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || allowedOrigins.has(origin));
  },
}));
app.use(express.json({ limit: '5mb' }));

const webDirectory = process.env.WEB_DIST_DIR ? path.resolve(process.env.WEB_DIST_DIR) : null;
const status = (_req, res) => res.json({ status: 'ok', service: 'SiapMasak API v1', dataset: db.synthetic ? 'synthetic' : 'operational' });
app.get('/health', status);
if (!webDirectory) app.get('/', status);

app.use('/api/v1/public', require('./routes/public'));
app.use('/api/v1/auth', require('./routes/auth'));
app.use('/api/v1/akun', require('./routes/akun'));
app.use('/api/v1/notifikasi', require('./routes/notifikasi'));
app.use('/api/v1/cabang', require('./routes/cabang'));
app.use('/api/v1/menu', require('./routes/menu'));
app.use('/api/v1/laporan', require('./routes/laporan'));
app.use('/api/v1/rekap', require('./routes/rekap'));
app.use('/api/v1/rencana', require('./routes/rencana'));
app.use('/api/v1/tanya', require('./routes/tanya'));
app.use('/api/v1', require('./routes/web'));

if (webDirectory) {
  app.use(express.static(webDirectory, { index: false }));
  app.get('*', (req, res, next) => {
    if (/^\/api(?:\/|$)/i.test(req.path) || path.extname(req.path) || !req.accepts('html')) return next();
    res.sendFile(path.join(webDirectory, 'index.html'));
  });
}

app.use(require('./middleware/error'));

module.exports = app;