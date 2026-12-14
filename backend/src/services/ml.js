/**
 * Penghubung ke ml-api (FastAPI). Model pembaca laporan: POST {ML_API_URL}/v1/parse.
 * MOCK_ML=true -> pakai contoh di src/mocks/parse.json, tanpa memanggil ml-api.
 */
const axios = require('axios');
const contohParse = require('../mocks/parse.json');

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
const angka = (v) => (Number.isInteger(v) && v >= 0 ? v : '');

/** Cocokkan menu hasil model (menu_id + nama yang ditulis) ke tabel menu backend. '' kalau ragu. */
function cocokkanMenu(item, menus) {
  for (const kunci of [norm(item.nama_asli), norm(item.menu_id)]) {
    if (!kunci) continue;
    const persis = menus.filter((m) => norm(m.id) === kunci || norm(m.name) === kunci);
    if (persis.length === 1) return persis[0].id;
    const awalan = kunci.length > 3 ? menus.filter((m) => norm(m.name).startsWith(kunci)) : [];
    if (awalan.length === 1) return awalan[0].id;
  }
  return '';
}

/** JSON format 1 dari ml-api -> baris yang dipakai halaman Tempel Laporan. */
function hasilKeBaris(hasil, menus) {
  const rows = (hasil.items || []).map((i) => {
    const cooked = angka(i.dimasak);
    const leftover = angka(i.sisa);
    let sold = angka(i.laku);
    if (sold === '' && cooked !== '' && leftover !== '' && cooked >= leftover) sold = cooked - leftover;
    return { label: i.nama_asli || '', menuId: cocokkanMenu(i, menus), cooked, sold, leftover };
  });
  return { rows, skipped: hasil.tidak_terbaca || [], confidence: hasil.keyakinan ?? null };
}

/** 'c2' -> 2. ml-api meminta cabang_id angka >= 1. */
const nomorCabang = (branchId) => Number(String(branchId).replace(/\D/g, '')) || 1;

async function bacaLaporan({ text, branchId, date }) {
  if (process.env.MOCK_ML === 'true') return { ...contohParse, tanggal: date };
  const url = `${(process.env.ML_API_URL || 'http://localhost:8000').replace(/\/$/, '')}/v1/parse`;
  try {
    const { data } = await axios.post(url, { teks: text, cabang_id: nomorCabang(branchId), tanggal: date }, { timeout: 60000 });
    return data;
  } catch (e) {
    const err = new Error('Model pembaca laporan tidak bisa dihubungi. Pastikan ml-api berjalan.');
    err.status = 502;
    err.cause = e;
    throw err;
  }
}

module.exports = { bacaLaporan, hasilKeBaris, cocokkanMenu, nomorCabang };
