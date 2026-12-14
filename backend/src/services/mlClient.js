const axios = require('axios');
const mock = (nama) => require(`../mocks/${nama}.json`);

const panggil = async (jalur, body, nama) => {
  if (process.env.MOCK_ML === 'true') {
    return { ...mock(nama), ...('tanggal' in body ? { tanggal: body.tanggal } : {}) };
  }
  const { data } = await axios.post(`${process.env.ML_API_URL}/v1/${jalur}`, body, { timeout: 20000 });
  return data;
};

exports.parse = (b) => panggil('parse', b, 'parse');
exports.intent = (b) => panggil('intent', b, 'intent');
exports.tanya = (b) => panggil('tanya', b, 'tanya');
exports.forecast = (b) => panggil('forecast', b, 'forecast');