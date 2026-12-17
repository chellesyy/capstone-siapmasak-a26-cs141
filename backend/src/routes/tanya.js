const router = require('express').Router();
const Joi = require('joi');
const ml = require('../services/mlClient');
const store = require('../services/webStore');
const stats = require('../services/webStats');
const { pemilikAtauBot } = require('../middleware/auth');
const branchIds = require('../services/branchIds');
const db = require('../db');

const skemaTanya = Joi.object({
  kanal: Joi.string().valid('web'),
  teks: Joi.string().trim().min(2).max(1500).required(),
  cabang_id: Joi.alternatives().try(Joi.number().integer().min(1), Joi.string().trim().max(120)),
  messageId: Joi.string().uuid({ version: 'uuidv4' }),
});
const metrics = [
  { pattern: /\b(omzet|pendapatan)\b/i, key: 'revenue', label: 'Omzet', currency: true },
  { pattern: /\b(rupiah terbuang|food waste|terbuang|kerugian)\b/i, key: 'waste', label: 'Estimasi biaya terbuang', currency: true },
  { pattern: /\b(sisa|tersisa)\b/i, key: 'leftover', label: 'Sisa' },
  { pattern: /\b(laku|terjual|penjualan)\b/i, key: 'sold', label: 'Terjual' },
  { pattern: /\b(dimasak|produksi)\b/i, key: 'cooked', label: 'Dimasak' },
];
const number = new Intl.NumberFormat('id-ID');
const money = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const normalize = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const bantuan = 'Saya bisa membantu cek omzet, sisa porsi, biaya terbuang, dan SOP. Contoh: Berapa sisa rendang kemarin?';

function findMenu(text, menus) {
  const phrase = ' ' + normalize(text) + ' ';
  return menus.filter((menu) => [menu.name, menu.id].some((name) => phrase.includes(' ' + normalize(name) + ' ')))
    .sort((a, b) => b.name.length - a.name.length)[0];
}

function classifyWebQuestion(text) {
  const terms = normalize(text);
  const leftover = /\b(sisa|tersisa|tidak habis|tidak terjual|tidak laku|belum laku|nggak laku|gak laku)\b/.test(terms);
  if (/^(?:sop(?: itu apa)?|apa (?:itu |arti |kepanjangan )?sop)$/.test(terms)) return 'arti_sop';
  if ((leftover && /\b(?:di ?sebut apa|apa sebutan|istilahnya apa)\b/.test(terms)) || /^(?:apa itu|apa arti) sisa/.test(terms)) return 'arti_sisa';
  const asksToSell = /\b(?:di ?jual|jual ulang|jualan)\b/.test(terms);
  if (asksToSell && /\b(?:boleh|bisa|aman|besok|kemarin|hari ini)\b/.test(terms) && !/\b(?:berapa|brp|total|jumlah)\b/.test(terms)) return 'jual_besok';
  if (leftover && /\b(?:gimana|bagaimana|jadi apa|diapakan|harus apa|buang|dibuang|simpan|disimpan|penyimpanan)\b/.test(terms)
      && !/\b(?:berapa|brp|total|jumlah)\b/.test(terms)) return 'penanganan_sisa';
  return /\bsop\b/.test(terms) ? 'tanya_sop' : null;
}

async function jawabSop(teks, topik, menu) {
  const sop = await ml.tanya({ teks, jawab_gemini: true, ...(topik ? { topik } : {}), ...(menu ? { menu } : {}) });
  return { jawaban: sop.jawaban, sumber: sop.sumber, sopDraf: sop.status_sop === 'draf' };
}

async function angka(req, value, slot, metric) {
  const head = req.user?.role === 'kepala_cabang';
  if (head && !req.user.cabang_id) {
    throw Object.assign(new Error('Akun belum terhubung dengan cabang.'), { status: 403 });
  }
  const specified = value.teks.match(/\bcab(?:ang)?\.?\s*(\d+)\b/i)?.[1];
  const databaseId = head ? String(req.user.cabang_id)
    : await branchIds.resolveBranchId(specified || slot.cabang_id || value.cabang_id || 1);
  const [branch] = databaseId ? await store.branches(databaseId) : [];
  if (!branch) throw Object.assign(new Error('Cabang tidak ditemukan.'), { status: 404 });

  const today = stats.today();
  const explicitDate = value.teks.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  if (explicitDate && (!Number.isFinite(Date.parse(explicitDate)) ||
      new Date(explicitDate).toISOString().slice(0, 10) !== explicitDate || explicitDate > today)) {
    throw Object.assign(new Error('Gunakan tanggal YYYY-MM-DD sampai hari ini.'), { status: 400 });
  }
  const when = slot.waktu || value.teks;
  const date = explicitDate || (/kemarin|kmrn/i.test(when) ? stats.addDays(today, -1)
    : /hari ini|hariini/i.test(when) ? today : null);
  const currentWeek = !date && /minggu ini|pekan ini/i.test(value.teks);
  const lastWeek = !date && /minggu lalu|pekan lalu/i.test(value.teks);
  const weekday = (new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7;
  const monday = stats.addDays(today, -weekday);
  const from = date || (lastWeek ? stats.addDays(monday, -7) : currentWeek ? monday : stats.addDays(today, -29));
  const to = date || (lastWeek ? stats.addDays(monday, -1) : today);
  const [menus, reports] = await Promise.all([
    store.menus(undefined, branch.id), store.reports(from, to, branch.id),
  ]);
  const menu = findMenu(value.teks, menus) || menus.find((item) => item.id === slot.menu_id);
  const matching = reports.filter((entry) => !menu || entry.items.some((item) => item.menuId === menu.id));
  const context = branch.name + (date ? ' (' + date + ')' : '');
  const period = currentWeek || lastWeek;
  if (!matching.length) return { jawaban: 'Belum ada laporan ' + (menu ? menu.name + ' ' : '') + 'untuk ' + context + (period ? ` pada ${from} sampai ${to}.` : date ? '.' : ' dalam 30 hari terakhir.') };

  const selected = period ? matching : matching.slice(-1);
  const items = selected.flatMap((entry) => entry.items).filter((item) => !menu || item.menuId === menu.id);
  const amount = metric.key === 'revenue' && !menu ? selected.reduce((sum, entry) => sum + entry.revenue, 0) : stats.summarize(items)[metric.key];
  const formatted = metric.currency ? money.format(amount) : number.format(amount) + ' porsi';
  const whenLabel = period ? `${from} sampai ${to}` : selected[0].date;
  return { jawaban: metric.label + (menu ? ' ' + menu.name : '') + ' di ' + branch.name + ' (' + whenLabel + '): ' + formatted + '.' };
}

async function laporkan(req, res, value, message) {
  if (req.user?.role !== 'kepala_cabang' || !req.user.cabang_id || !req.user.id) {
    return res.status(403).json({ error: 'Keluhan hanya dapat dikirim dari akun kepala cabang.' });
  }
  if (message.trim().length < 3) return res.status(400).json({ error: 'Jelaskan dulu masalah yang ingin dilaporkan.' });
  await db.query(`INSERT INTO keluhan_web (pengguna_id,cabang_id,kunci,pesan)
    VALUES ($1,$2,COALESCE($3::uuid,gen_random_uuid()),$4) ON CONFLICT (pengguna_id,kunci) DO NOTHING`,
  [String(req.user.id), String(req.user.cabang_id), value.messageId || null, message.trim()]);
  return res.json({ jawaban: 'Keluhan tersimpan di halaman Operasional pemilik.' });
}

router.post('/', pemilikAtauBot, async (req, res, next) => {
  const { error, value } = skemaTanya.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });
  try {
    if (value.kanal === 'web' && /^lapor masalah\s*:/i.test(value.teks)) {
      return await laporkan(req, res, value, value.teks.replace(/^lapor masalah\s*:/i, ''));
    }
    const webIntent = value.kanal === 'web' ? classifyWebQuestion(value.teks) : null;
    if (webIntent === 'arti_sop') {
      return res.json({ jawaban: 'SOP adalah Standar Operasional Prosedur, yaitu panduan untuk menjalankan pekerjaan dengan cara yang konsisten. Mau cek cara kirim laporan, penanganan sisa, atau menu yang boleh dijual besok?' });
    }
    if (webIntent === 'arti_sisa' || webIntent === 'penanganan_sisa') {
      return res.json(await jawabSop('Lauk yang tidak habis terjual disebut sisa dan dicatat di laporan harian sebelum disimpan atau dibuang.', 'penyimpanan'));
    }
    if (webIntent === 'jual_besok') {
      const branch = req.user?.role === 'kepala_cabang' ? String(req.user.cabang_id || '') : undefined;
      const menu = findMenu(value.teks, await store.menus(undefined, branch));
      if (!menu) return res.json({ jawaban: 'Menu yang mana? Sebutkan nama lauknya, misalnya rendang atau gulai ikan. Aturan jual ulang berbeda untuk tiap menu.' });
      return res.json(await jawabSop(menu.name + ' boleh dijual besok?', 'jual_besok', menu.name));
    }
    const metric = metrics.find(({ pattern }) => pattern.test(value.teks));
    if (webIntent === 'tanya_sop') return res.json(await jawabSop(value.teks));
    const result = metric && value.kanal === 'web' ? { intent: 'tanya_angka' } : await ml.intent({ teks: value.teks });
    if (result.intent === 'laporan') return res.json({ aksi: 'laporan' });
    if (result.intent === 'tanya_angka') {
      if (value.kanal === 'web' && !metric && !result.slot?.menu_id) return res.json({ jawaban: bantuan });
      const answer = await angka(req, value, result.slot || {}, metric || metrics[2]);
      return res.json(answer);
    }
    if (result.intent === 'tanya_sop') {
      if (value.kanal === 'web' && !/\b(?:sop|lauk|lapor\w*|masak\w*|panas\w*|simpan\w*|penyimpanan|stok|dapur|cabang|kiriman|kompor|kulkas|makanan|menu|jual)\b/i.test(value.teks)) {
        return res.json({ jawaban: bantuan });
      }
      return res.json(await jawabSop(value.teks));
    }
    if (result.intent === 'lapor_masalah') {
      if (!value.kanal) {
        const cabangId = req.user?.role === 'kepala_cabang' ? req.user.cabang_id : value.cabang_id;
        console.log(`[MASALAH CABANG ${cabangId || '?'}]: ${value.teks}`);
        return res.json({ jawaban: 'Sudah dicatat, akan diteruskan ke pemilik.' });
      }
      return res.json({ jawaban: 'Untuk mengirim keluhan ke pemilik, awali pesan dengan “Lapor masalah:” lalu jelaskan kendalanya.' });
    }
    return res.json({ jawaban: 'Saya bisa membantu cek omzet, sisa porsi, biaya terbuang, dan SOP. Contoh: ?Berapa sisa rendang kemarin??' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
