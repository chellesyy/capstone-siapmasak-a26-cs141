const axios = require('axios');
async function panggil(jalur, body, timeout = 60000) {
  const base = (process.env.ML_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
  try {
    const { data } = await axios.post(`${base}/v1/${jalur}`, body, { timeout });
    return data;
  } catch {
    throw Object.assign(new Error('Layanan model tidak dapat memproses permintaan. Coba lagi setelah ML API siap.'), { status: 502 });
  }
}

exports.parse = (body) => panggil('parse', body);
exports.intent = (body) => panggil('intent', body);
exports.tanya = (body) => panggil('tanya', body);
exports.forecast = (body) => panggil('forecast', body, 10000);