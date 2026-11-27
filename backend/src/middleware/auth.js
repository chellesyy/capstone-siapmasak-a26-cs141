const jwt = require('jsonwebtoken');

function wajibAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Token tidak ditemukan.', error: 'Token tidak ditemukan.' });
  }

  const token = header.split(' ')[1];
  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET || 'rahasia_jwt_siapmasak_a26_cs141_2026'
    );
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ message: 'Token tidak valid atau kedaluwarsa.', error: 'Token tidak valid atau kedaluwarsa.' });
  }
}

wajibAuth.wajibAuth = wajibAuth;
wajibAuth.auth = wajibAuth;

module.exports = wajibAuth;
