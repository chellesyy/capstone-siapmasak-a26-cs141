const jwt = require('jsonwebtoken');

exports.pemilik = (req, res, next) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Silakan login dulu' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Token tidak valid atau kedaluwarsa' });
  }
};

exports.pemilikAtauBot = (req, res, next) =>
  req.headers['x-bot-key'] && req.headers['x-bot-key'] === process.env.BOT_KEY
    ? next()
    : exports.pemilik(req, res, next);