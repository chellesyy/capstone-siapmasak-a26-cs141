const { createHmac } = require('node:crypto');
const jwt = require('jsonwebtoken');
const db = require('../db');

function sessionSecret() {
  const secret = process.env.JWT_SECRET;
  // Derive a separate signing key so accounts in the demo cannot authenticate in operations.
  return db.synthetic ? createHmac('sha256', secret).update('siapmasak-demo').digest() : secret;
}

exports.sessionSecret = sessionSecret;

exports.pemilik = (req, res, next) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Silakan login dulu' });
  try {
    req.user = jwt.verify(token, sessionSecret(), { algorithms: ['HS256'] });
    if (!req.user.role) req.user.role = 'pemilik';
    return next();
  } catch {
    res.status(401).json({ error: 'Token tidak valid atau kedaluwarsa' });
  }
};

exports.authenticated = exports.pemilik;

exports.pemilikSaja = (req, res, next) => {
  exports.pemilik(req, res, () => {
    if (req.user.role !== 'pemilik') return res.status(403).json({ error: 'Akses khusus pemilik usaha' });
    next();
  });
};

exports.kepalaCabang = (req, res, next) => {
  exports.pemilik(req, res, () => {
    if (req.user.role !== 'kepala_cabang') return res.status(403).json({ error: 'Akses khusus kepala cabang' });
    if (!req.user.cabang_id) return res.status(403).json({ error: 'Akun belum terhubung dengan cabang' });
    next();
  });
};

exports.pemilikAtauBot = (req, res, next) =>
  req.headers['x-bot-key'] && req.headers['x-bot-key'] === process.env.BOT_KEY
    ? next()
    : exports.pemilik(req, res, next);