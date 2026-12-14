module.exports = (err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error('API error:', err.code || err.name);
  const message = err.type === 'entity.too.large' ? 'Ukuran unggahan melebihi batas.'
    : err.status ? err.message : 'Terjadi kesalahan di server.';
  res.status(status).json({ message, error: message });
};