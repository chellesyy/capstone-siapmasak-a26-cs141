const axios = require('axios');
const mocks = {
  parse: require('../mocks/parse.json'),
  intent: require('../mocks/intent.json'),
  tanya: require('../mocks/tanya.json'),
  forecast: require('../mocks/forecast.json'),
};

function mockReply(jalur, body) {
  const result = JSON.parse(JSON.stringify(mocks[jalur]));
  if (body && Object.prototype.hasOwnProperty.call(body, 'cabang_id')) {
    result.cabang_id = body.cabang_id;
  }
  if (body && Object.prototype.hasOwnProperty.call(body, 'tanggal')) {
    result.tanggal = body.tanggal;
  }
  return result;
}

async function panggil(jalur, body, timeout = 60000) {
  if (process.env.MOCK_ML === 'true' && mocks[jalur]) return mockReply(jalur, body);

  const base = (process.env.ML_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
  try {
    const { data } = await axios.post(`${base}/v1/${jalur}`, body, { timeout });
    return data;
  } catch (err) {
    if (jalur === 'parse-audio' && [415, 422, 503].includes(err.response?.status)) {
      throw Object.assign(new Error('Rekaman belum bisa dibaca. Coba MP3, WAV, atau OGG yang jelas, atau ketik laporannya.'), { status: err.response.status });
    }
    if (jalur === 'parse-foto' && err.response?.status === 503) {
      throw Object.assign(new Error('OCR belum siap. Periksa konfigurasi Gemini dan model pembaca laporan di ML API.'), { status: 503 });
    }
    if (jalur === 'parse-foto' && err.response?.data?.detail === 'Tidak ada tulisan yang terbaca di foto') {
      throw Object.assign(new Error('Tidak ada tulisan yang terbaca. Coba foto yang lebih jelas.'), { status: 422 });
    }
    throw Object.assign(new Error('Layanan model tidak dapat memproses permintaan. Coba lagi setelah ML API siap.'), { status: 502 });
  }
}

exports.parse = (body) => panggil('parse', body);
exports.parseFoto = (body) => panggil('parse-foto', body, 75000);
exports.intent = (body) => panggil('intent', body);
exports.tanya = (body) => panggil('tanya', body);
exports.forecast = (body) => panggil('forecast', body, 10000);
exports.parseAudio = (body) => panggil('parse-audio', body, 75000);
exports.weeklySummary = (body) => panggil('weekly-summary', body, 12000);
exports.compareSop = (body) => panggil('sop-comparison', body, 44000);
