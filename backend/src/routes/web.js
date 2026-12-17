const express = require('express');
const Joi = require('joi');
const { pemilik } = require('../middleware/auth');
const store = require('../services/webStore');
const stats = require('../services/webStats');
const ml = require('../services/mlClient');
const cookingPlan = require('../services/webPlan');
const branchIds = require('../services/branchIds');
const db = require('../db');
const weeklySummary = require('../services/weeklySummary');

const router = express.Router();
router.use(pemilik);

const date = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).custom((value, helpers) => {
  const time = new Date(value);
  return Number.isNaN(time.getTime()) || time.toISOString().slice(0, 10) !== value ? helpers.error('date.format') : value;
}).messages({ 'string.pattern.base': 'Tanggal harus berformat YYYY-MM-DD.', 'date.format': 'Tanggal tidak valid.' });
const id = Joi.string().trim().max(120);
const rangeQuery = Joi.object({ from: date, to: date });
const reportKey = { branchId: id.required(), date: date.required() };
const branchInput = Joi.object({
  name: Joi.string().trim().min(2).max(180),
  code: Joi.string().trim().uppercase().pattern(/^[A-Z]{2,4}$/),
  address: Joi.string().trim().max(500).allow(''),
  manager: Joi.string().trim().max(180).allow(''),
  closing: Joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d$/),
  active: Joi.boolean(),
});
const menuInput = Joi.object({
  name: Joi.string().trim().min(2).max(180),
  price: Joi.number().integer().min(1).max(100000000),
  cost: Joi.number().integer().min(1).max(100000000),
  category: Joi.string().trim().max(50),
  active: Joi.boolean(),
  canResell: Joi.boolean(),
  branchIds: Joi.array().items(id).unique().min(1),
});
const reportInput = Joi.object({
  ...reportKey,
  replace: Joi.boolean().default(false),
  items: Joi.array().items(Joi.object({
    menuId: id.required(),
    cooked: Joi.number().integer().min(0).max(100000).required(),
    sold: Joi.number().integer().min(0).max(100000).required(),
    leftover: Joi.number().integer().min(0).max(100000).required(),
  }).required()).min(1).max(100).unique('menuId').required(),
});
const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];
const photo = express.raw({ type: photoTypes, limit: '3mb' });
const audioTypes = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/flac'];
const audio = express.raw({ type: audioTypes, limit: '6mb' });

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

function branchScope(req, requested) {
  if (req.user.role !== 'kepala_cabang') return requested;
  const ownBranchId = req.user.cabang_id;
  if (!ownBranchId) fail(403, 'Akun belum terhubung dengan cabang.');
  if (requested != null && String(requested) !== String(ownBranchId)) {
    fail(403, 'Tidak dapat mengakses data cabang lain.');
  }
  return String(ownBranchId);
}

function ownerOnly(req) {
  if (req.user.role !== 'pemilik') fail(403, 'Akses khusus pemilik usaha.');
}

function validate(schema, input) {
  const { error, value } = schema.validate(input);
  if (error) fail(400, error.message);
  return value;
}

function handle(fn) {
  return async (req, res, next) => {
    try {
      await fn(req, res);
    } catch (err) {
      if (err.code === '23505') return res.status(409).json({ message: 'Kode atau akun sudah digunakan.' });
      next(err);
    }
  };
}

async function requireBranch(branchId) {
  const [branch] = await store.branches(branchId);
  if (!branch) fail(404, 'Cabang tidak ditemukan.');
  return branch;
}

function validImage(buffer, mime) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  if (mime === 'image/jpeg') return buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  if (mime === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return mime === 'image/webp' && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
}

for (const resource of ['branches', 'menus']) {
  router.post('/' + resource + '/:id/image', photo, handle(async (req, res) => {
    ownerOnly(req);
    const mime = req.is(photoTypes);
    if (!validImage(req.body, mime)) fail(415, 'Pilih gambar JPG, PNG, atau WebP yang valid.');
    const entry = await store.setImage(resource, req.params.id, 'data:' + mime + ';base64,' + req.body.toString('base64'));
    if (!entry) fail(404, 'Data tidak ditemukan.');
    res.json(entry);
  }));
  router.delete('/' + resource + '/:id/image', handle(async (req, res) => {
    ownerOnly(req);
    const entry = await store.setImage(resource, req.params.id, null);
    if (!entry) fail(404, 'Data tidak ditemukan.');
    res.json(entry);
  }));
}

router.get('/branches', handle(async (req, res) => {
  const branchId = branchScope(req);
  res.json(branchId ? await store.branches(branchId) : await store.branches());
}));
router.post('/branches', handle(async (req, res) => {
  ownerOnly(req);
  const value = validate(branchInput.fork(['name', 'code'], (field) => field.required()), req.body);
  res.status(201).json(await store.saveBranch(null, { address: '', manager: '', closing: '21:00', active: true, ...value }));
}));
router.put('/branches/:id', handle(async (req, res) => {
  ownerOnly(req);
  const current = await requireBranch(req.params.id);
  const values = validate(branchInput.min(1), req.body);
  const updated = await store.saveBranch(req.params.id, { ...current, ...values });
  if (!updated) fail(404, 'Cabang tidak ditemukan.');
  res.json(updated);
}));
router.get('/branches/:id/monitoring', handle(async (req, res) => {
  if (req.user.role === 'kepala_cabang' && String(req.user.cabang_id ?? '') !== req.params.id) {
    fail(403, 'Tidak dapat mengakses rincian cabang lain.');
  }
  const { from = stats.today(), to = from } = validate(rangeQuery, req.query);
  if (from > to || to > stats.today() || Date.parse(to) - Date.parse(from) >= 366 * 86400000) {
    fail(400, 'Pilih rentang sampai hari ini, maksimal 366 hari.');
  }
  const branch = await requireBranch(branchScope(req, req.params.id));
  res.json(stats.monitoring(branch, await store.reports(from, to, branch.id), from, to));
}));

router.get('/menus', handle(async (req, res) => {
  const branchId = branchScope(req);
  const menus = await store.menus(undefined, branchId);
  if (req.user.role === 'kepala_cabang') {
    return res.json(menus.filter((menu) => menu.active).map(({ id, name, active }) => ({ id, name, active })));
  }
  res.json(menus);
}));
router.post('/menus', handle(async (req, res) => {
  ownerOnly(req);
  const value = validate(menuInput.fork(['name', 'price', 'cost', 'category', 'branchIds'], (field) => field.required()), req.body);
  if (value.cost > value.price) fail(400, 'Modal tidak boleh melebihi harga jual.');
  const branchIds = new Set((await store.branches()).map((branch) => String(branch.id)));
  if (value.branchIds.some((branchId) => !branchIds.has(String(branchId)))) fail(400, 'Pilih cabang yang tersedia.');
  res.status(201).json(await store.saveMenu(null, { active: true, canResell: false, ...value }));
}));
router.put('/menus/:id', handle(async (req, res) => {
  ownerOnly(req);
  const [current] = await store.menus(req.params.id);
  if (!current) fail(404, 'Menu tidak ditemukan.');
  const updates = validate(menuInput.min(1), req.body);
  if (updates.branchIds) {
    const branchIds = new Set((await store.branches()).map((branch) => String(branch.id)));
    if (updates.branchIds.some((branchId) => !branchIds.has(String(branchId)))) fail(400, 'Pilih cabang yang tersedia.');
  }
  const value = { ...current, ...updates };
  if (value.cost > value.price) fail(400, 'Modal tidak boleh melebihi harga jual.');
  const updated = await store.saveMenu(req.params.id, value);
  if (!updated) fail(404, 'Menu tidak ditemukan.');
  res.json(updated);
}));
router.delete('/menus/:id', handle(async (req, res) => {
  ownerOnly(req);
  const menu = await store.archiveMenu(req.params.id);
  if (!menu) {
    const [current] = await store.menus(req.params.id);
    if (!current) fail(404, 'Menu tidak ditemukan.');
    fail(409, 'Nonaktifkan menu sebelum mengarsipkan.');
  }
  res.json({ ...menu, mode: 'archived' });
}));

router.get('/dashboard', handle(async (req, res) => {
  const { date: target = stats.today() } = validate(Joi.object({ date }), req.query);
  const branchId = branchScope(req);
  const [branches, reports] = await Promise.all([
    store.branches(branchId),
    store.reports(stats.addDays(target, -6), target, branchId),
  ]);
  res.json(stats.dashboard(branches, reports, target));
}));
router.get('/analytics', handle(async (req, res) => {
  const { days, branchId: requestedBranchId, menuId, from: start, to: end } = validate(Joi.object({
    days: Joi.number().integer().min(1).max(366).default(7), branchId: id, menuId: id, from: date, to: date,
  }).and('from', 'to'), req.query);
  const branchId = branchScope(req, requestedBranchId);
  const to = end || stats.today(), from = start || stats.addDays(to, 1 - days);
  if (from > to || to > stats.today() || Date.parse(to) - Date.parse(from) > 365 * 86400000) fail(400, 'Pilih rentang tanggal sampai hari ini, maksimal 366 hari.');
  let reports = await store.reports(from, to, branchId);
  if (menuId) reports = reports.flatMap((report) => {
    const items = report.items.filter((item) => item.menuId === menuId);
    return items.length ? [{ ...report, items, revenue: stats.summarize(items).revenue }] : [];
  });
  res.json(stats.analytics(reports, from, to));
}));
router.get('/recommendations', handle(async (req, res) => {
  const { branchId: requestedBranchId, date: target } = validate(Joi.object(reportKey), req.query);
  const branchId = branchScope(req, requestedBranchId);
  await requireBranch(branchId);
  res.json((await cookingPlan(branchId, target)).items);
}));

router.put('/group-orders', handle(async (req, res) => {
  ownerOnly(req);
  const { branchId, date: target, menuId, portions } = validate(Joi.object({
    ...reportKey, menuId: id.required(), portions: Joi.number().integer().min(0).max(10000).required(),
  }), req.body);
  if (target < stats.today()) fail(400, 'Pilih tanggal masak hari ini atau setelahnya.');
  if (!(await requireBranch(branchId)).active) fail(409, 'Cabang sudah nonaktif.');
  if (!(await store.menus(undefined, branchId)).some((menu) => menu.id === menuId && menu.active)) {
    fail(400, 'Menu tersebut tidak aktif di cabang ini.');
  }
  if (portions === 0) {
    await db.query('DELETE FROM pesanan_rombongan WHERE cabang_id=$1 AND tanggal=$2 AND menu_id=$3', [branchId, target, menuId]);
  } else {
    await db.query('INSERT INTO pesanan_rombongan (cabang_id,tanggal,menu_id,porsi) VALUES ($1,$2,$3,$4) ON CONFLICT (cabang_id,tanggal,menu_id) DO UPDATE SET porsi=EXCLUDED.porsi', [branchId, target, menuId, portions]);
  }
  res.json({ portions });
}));

router.get('/weekly-summary', handle(async (req, res) => {
  ownerOnly(req);
  res.json(await weeklySummary.prepare(stats.today()));
}));

router.post('/sop-comparison', handle(async (req, res) => {
  ownerOnly(req);
  const { text } = validate(Joi.object({ text: Joi.string().trim().min(3).max(600).required() }), req.body);
  res.json(await ml.compareSop({ teks: text }));
}));

router.get('/branch-issues', handle(async (req, res) => {
  ownerOnly(req);
  const { rows } = await db.query(`SELECT k.id::text, k.pesan AS text, k.dibuat_pada AS "createdAt", k.dibaca_pada AS "readAt",
    COALESCE(to_jsonb(c)->>'nama', to_jsonb(c)->>'name', k.cabang_id) AS branch FROM keluhan_web k LEFT JOIN cabang c ON c.id::text=k.cabang_id
    ORDER BY (k.dibaca_pada IS NULL) DESC, k.id DESC LIMIT 100`);
  res.json(rows);
}));

router.patch('/branch-issues/:id', handle(async (req, res) => {
  ownerOnly(req);
  const { issueId } = validate(Joi.object({ issueId: Joi.string().pattern(/^[1-9]\d{0,17}$/).required() }), { issueId: req.params.id });
  const result = await db.query('UPDATE keluhan_web SET dibaca_pada=COALESCE(dibaca_pada,now()) WHERE id=$1', [issueId]);
  if (!result.rowCount) fail(404, 'Keluhan tidak ditemukan.');
  res.sendStatus(204);
}));

router.get('/reports', handle(async (req, res) => {
  const { branchId: requestedBranchId, date: target } = validate(Joi.object(reportKey), req.query);
  const branchId = branchScope(req, requestedBranchId);
  res.json({ exists: await store.reportExists(branchId, target) });
}));

router.post('/reports/ocr', photo, handle(async (req, res) => {
  const { branchId: requestedBranchId, date: target } = validate(Joi.object(reportKey), req.query);
  const branchId = branchScope(req, requestedBranchId);
  if (target > stats.today()) fail(400, 'Tanggal laporan tidak boleh di masa depan.');
  const mime = req.is(photoTypes);
  if (!validImage(req.body, mime)) fail(415, 'Pilih foto JPG, PNG, atau WebP yang valid.');
  const branch = await requireBranch(branchId);
  if (!branch.active) fail(409, 'Cabang sudah nonaktif.');
  const contractBranchId = await branchIds.toContractBranchId(branchId);
  if (!contractBranchId) fail(409, 'Cabang belum terhubung ke layanan pembaca laporan.');
  const { teks_ocr: text } = await ml.parseFoto({
    gambar_base64: req.body.toString('base64'), mime, cabang_id: contractBranchId, tanggal: target,
  });
  res.json({ text });
}));

router.post('/reports/transcription', audio, handle(async (req, res) => {
  const { branchId: requestedBranchId, date: target } = validate(Joi.object(reportKey), req.query);
  const branchId = branchScope(req, requestedBranchId);
  if (target > stats.today()) fail(400, 'Tanggal laporan tidak boleh di masa depan.');
  const mime = req.is(audioTypes);
  if (!mime || !Buffer.isBuffer(req.body) || req.body.length < 12) fail(415, 'Pilih rekaman MP3, WAV, OGG, atau FLAC.');
  if (!(await requireBranch(branchId)).active) fail(409, 'Cabang sudah nonaktif.');
  const { text } = await ml.parseAudio({ audio_base64: req.body.toString('base64'), mime });
  res.json({ text });
}));

router.post('/reports/parse', handle(async (req, res) => {
  const { branchId: requestedBranchId, date: target, text } = validate(Joi.object({
    ...reportKey, text: Joi.string().trim().min(1).max(12000).required(),
  }), req.body);
  const branchId = branchScope(req, requestedBranchId);
  const branch = await requireBranch(branchId);
  if (!branch.active) fail(409, 'Cabang sudah nonaktif.');
  const [result, menus] = await Promise.all([
    ml.parse({ teks: text, cabang_id: await branchIds.toContractBranchId(branchId), tanggal: target }),
    store.menus(undefined, branchId),
  ]);
  const active = menus.filter((menu) => menu.active);
  const norm = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const count = (value) => Number.isInteger(value) && value >= 0 ? value : '';
  const rows = result.items.map((item) => {
    let menuId = '';
    for (const key of [norm(item.nama_asli), norm(item.menu_id)].filter(Boolean)) {
      const exact = active.filter((menu) => norm(menu.id) === key || norm(menu.name) === key);
      const matches = exact.length ? exact : active.filter((menu) => key.length > 3 && norm(menu.name).startsWith(key));
      if (matches.length === 1) { menuId = matches[0].id; break; }
    }
    const cooked = count(item.dimasak), leftover = count(item.sisa);
    const sold = count(item.laku) === '' && cooked !== '' && leftover !== '' && cooked >= leftover ? cooked - leftover : count(item.laku);
    return { label: item.nama_asli || item.menu_id, menuId, cooked, sold, leftover };
  });
  res.json({ rows, skipped: result.tidak_terbaca || [] });
}));

router.post('/reports', handle(async (req, res) => {
  const value = validate(reportInput, req.body);
  const branchId = branchScope(req, value.branchId);
  if (value.date > stats.today()) fail(400, 'Tanggal laporan tidak boleh di masa depan.');
  const [branch, allMenus] = await Promise.all([requireBranch(branchId), store.menus(undefined, branchId)]);
  if (!branch.active) fail(409, 'Cabang sudah nonaktif.');
  const menus = new Map(allMenus.filter((menu) => menu.active).map((menu) => [menu.id, menu]));
  const items = value.items.map((item) => {
    const menu = menus.get(item.menuId);
    if (!menu) fail(400, 'Ada menu pada laporan yang tidak aktif atau tidak ditemukan.');
    if (item.sold + item.leftover !== item.cooked) fail(400, 'Porsi laku ditambah sisa harus sama dengan porsi masak.');
    return { ...item, price: menu.price, cost: menu.canResell ? 0 : menu.cost, rawCost: menu.cost };
  });
  const totals = stats.summarize(items);
  await store.saveReport({ ...value, branchId, items }, totals);
  res.json(totals);
}));

module.exports = router;
