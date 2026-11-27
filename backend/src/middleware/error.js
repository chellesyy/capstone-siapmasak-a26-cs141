function errorHandler(err, req, res, next) {
  console.error(err);
  const status = err.status || 500;
  const msg = err.message || 'Terjadi kesalahan pada server.';
  res.status(status).json({
    message: msg,
    error: msg,
  });
}

module.exports = errorHandler;
