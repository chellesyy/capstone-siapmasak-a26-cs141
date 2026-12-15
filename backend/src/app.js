require('dotenv').config();
const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(express.json({ limit: '5mb' }));

app.get('/', (req, res) => res.json({ status: 'ok', service: 'SiapMasak API v1', dataset: db.synthetic ? 'synthetic' : 'operational' }));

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

app.use(require('./middleware/error'));

module.exports = app;