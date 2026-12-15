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
  if (process.env.MOCK_ML === 'true') return mockReply(jalur, body);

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