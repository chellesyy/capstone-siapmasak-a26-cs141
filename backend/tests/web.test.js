const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

jest.mock('../src/db', () => ({ query: jest.fn() }));
jest.mock('../src/services/webStore', () => ({
  branches: jest.fn(),
  menus: jest.fn(),
  reports: jest.fn(),
  reportExists: jest.fn(),
  saveReport: jest.fn(),
  saveBranch: jest.fn(),
  saveMenu: jest.fn(),
  archiveMenu: jest.fn(),
  setImage: jest.fn(),
}));
jest.mock('../src/services/mlClient', () => ({ parse: jest.fn(), parseFoto: jest.fn(), parseAudio: jest.fn(), tanya: jest.fn(), intent: jest.fn(), forecast: jest.fn() }));
jest.mock('../src/services/branchIds', () => ({
  resolveBranchId: jest.fn(),
  toContractBranchId: jest.fn(),
}));

const db = require('../src/db');
const store = require('../src/services/webStore');
const ml = require('../src/services/mlClient');
const branchIds = require('../src/services/branchIds');
const app = require('../src/app');
const secret = 'secret-test-web';
const auth = () => ({ Authorization: 'Bearer ' + jwt.sign({ id: 98 }, secret) });
const branchAuth = (branchId = 'c1') => ({
  Authorization: 'Bearer ' + jwt.sign({ id: 99, role: 'kepala_cabang', cabang_id: branchId }, secret),
});

const branch = { id: 'c1', name: 'Cabang A', active: true };
const menu = { id: 'm1', name: 'Rendang', active: true, price: 18000, cost: 11000, canResell: false };
const item = { menuId: 'm1', cooked: 26, sold: 23, leftover: 3 };

test.each([
  ['Apa jadwal badminton hari ini?', { intent: 'tanya_angka', slot: { waktu: 'hari_ini', menu_id: null } }],
  ['Bagaimana cara bermain bulu tangkis?', { intent: 'tanya_sop' }],
])('chat web tidak salah mengaitkan pertanyaan umum dengan data atau SOP: %s', async (teks, intent) => {
  ml.intent.mockResolvedValueOnce(intent);
  const { body } = await request(app).post('/api/v1/tanya').set(branchAuth()).send({ teks, kanal: 'web' }).expect(200);
  expect(body.jawaban).toMatch(/Saya bisa membantu cek/);
  expect(store.reports).not.toHaveBeenCalled();
  expect(ml.tanya).not.toHaveBeenCalled();
});

test('pesanan menambah saran porsi hanya pada cabang dan tanggal yang diminta', async () => {
  db.query.mockResolvedValueOnce({ rows: [{ menu_id: 'm1', porsi: 5 }] });
  store.reports.mockResolvedValueOnce([{ items: [{ menuId: 'm1', sold: 10 }] }]);
  const url = '/api/v1/recommendations?branchId=c1&date=2026-12-24';
  const { body } = await request(app).get(url).set(branchAuth()).expect(200);
  expect(body[0]).toMatchObject({ reserved: 5, result: { portions: 15, min: 15, max: 15, source: 'historical' } });
  expect(db.query).toHaveBeenCalledWith(expect.stringContaining('pesanan_rombongan'), ['c1', '2026-12-24']);
  await request(app).get(url).set(branchAuth('c2')).expect(403);
});

test('filter Grafik mengambil angka menu terpilih dan rentang tanggal', async () => {
  const fish = { ...item, name: 'Ikan Bakar', price: 1000, cost: 500 };
  store.reports.mockResolvedValueOnce([{ date: '2026-11-01', revenue: 45000, items: [fish, { ...fish, menuId: 'm2' }] }]);
  const { body } = await request(app).get('/api/v1/analytics?from=2026-11-01&to=2026-11-01&menuId=m1').set(auth()).expect(200);
  expect(body.total).toMatchObject({ revenue: 23000, waste: 1500, sold: 23 });
  await request(app).get('/api/v1/analytics?from=2026-11-01').set(auth()).expect(400);
});

beforeEach(() => {
  jest.clearAllMocks();
  db.synthetic = false;
  process.env.JWT_SECRET = secret;
  store.branches.mockResolvedValue([branch]);
  store.menus.mockResolvedValue([menu]);
  store.reports.mockResolvedValue([]);
  store.saveReport.mockResolvedValue();
  branchIds.resolveBranchId.mockImplementation((id) => Promise.resolve(String(id)));
  branchIds.toContractBranchId.mockImplementation((id) => Promise.resolve(Number(String(id).replace(/^c/, '')) || 1));
});

test('menu landing tersedia tanpa autentikasi dan hanya mengirim field publik', async () => {
  store.menus.mockResolvedValueOnce([
    { id: 'm1', name: 'Rendang', active: true, price: 18000, category: 'daging', cost: 11000, branchIds: ['c1'] },
    { id: 'm2', name: 'Menu Nonaktif', active: false, price: 12000, category: 'ayam', cost: 7000 },
  ]);

  const { body } = await request(app).get('/api/v1/public/menus').expect(200);

  expect(body).toEqual([{ id: 'm1', name: 'Rendang', price: 18000, category: 'daging' }]);
  expect(store.menus).toHaveBeenCalledWith();
});

test('login memakai akun database dan mengembalikan profil yang dipakai frontend', async () => {
  db.query.mockResolvedValueOnce({ rows: [{ id: 98, role: 'pemilik', email: 'uji@example.com',
    password_hash: await bcrypt.hash('password-uji', 4) }] });
  const result = await request(app).post('/api/v1/auth/login').send({ email: 'UJI@example.com', password: 'password-uji' }).expect(200);
  expect(result.body).toEqual(expect.objectContaining({
    user: expect.objectContaining({ email: 'uji@example.com', name: 'Pemilik', role: 'pemilik' }),
    token: expect.any(String),
  }));
  expect(db.query.mock.calls[0][0]).toContain('c.id::text = NULLIF');
});

test('akun Cabang 1 masuk dan membaca profil di mode demo', async () => {
  db.synthetic = true;
  const account = {
    id: 1, email: 'uji@example.com', role: 'kepala_cabang', cabang_id: 1, nama_cabang: 'Cabang 1',
    password_hash: await bcrypt.hash('password-uji', 4),
  };
  db.query.mockResolvedValueOnce({ rows: [account] }).mockResolvedValueOnce({ rows: [account] });

  const { body } = await request(app).post('/api/v1/auth/login')
    .send({ email: '  ujiCabang1 ', password: 'password-uji' }).expect(200);
  const authorization = { Authorization: 'Bearer ' + body.token };

  await request(app).get('/api/v1/auth/me').set(authorization).expect(200)
    .expect((result) => expect(result.body).toMatchObject({ role: 'kepala_cabang', cabang_id: 1 }));
  expect(db.query.mock.calls[0]).toEqual([expect.stringContaining('FROM pengguna'), ['ujiCabang1']]);
  expect(db.query.mock.calls[1][0]).toContain('FROM pengguna');

  db.synthetic = false;
  await request(app).get('/api/v1/auth/me').set(authorization).expect(401);
});

test('pemilik operasional masih dapat membuka mode demo', async () => {
  db.synthetic = true;
  const owner = {
    id: 1, email: 'owner@example.com', role: 'pemilik',
    password_hash: await bcrypt.hash('password-uji', 4),
  };
  db.query.mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [owner] }).mockResolvedValueOnce({ rows: [owner] });

  const { body } = await request(app).post('/api/v1/auth/login')
    .send({ email: owner.email, password: 'password-uji' }).expect(200);
  await request(app).get('/api/v1/auth/me')
    .set('Authorization', 'Bearer ' + body.token).expect(200);
  expect(db.query.mock.calls[1][0]).toContain('FROM public.pengguna');
  expect(db.query.mock.calls[2][0]).toContain('FROM public.pengguna');
});

test('login menolak akun yang dinonaktifkan', async () => {
  db.query.mockResolvedValueOnce({ rows: [{
    id: 98, name: 'Pemilik', email: 'uji@example.com', aktif: false,
    password_hash: await bcrypt.hash('password-uji', 4),
  }] });
  await request(app).post('/api/v1/auth/login')
    .send({ email: 'uji@example.com', password: 'password-uji' })
    .expect(401);
});

test('Grafik punya range yang lengkap tanpa mengarang penjualan atau omzet', async () => {
  await request(app).get('/api/v1/analytics').expect(401);
  const { body } = await request(app).get('/api/v1/analytics?days=30&branchId=c1').set(auth()).expect(200);
  expect(body.range).toEqual({ from: expect.any(String), to: expect.any(String), days: 30 });
  expect(body.series).toHaveLength(30);
  expect(body.weeks).toHaveLength(5);
  expect(body.series.every((day) => day.revenue === null && day.waste === null)).toBe(true);
  expect(body.byMenu).toEqual([]);
  expect(store.reports).toHaveBeenCalledWith(body.range.from, body.range.to, 'c1');
});

test('Frontend branch endpoints use the web store instead of the legacy cabang schema', async () => {
  store.branches.mockResolvedValue([branch]);
  store.reports.mockResolvedValue([]);

  const branches = await request(app).get('/api/v1/branches').set(auth()).expect(200);
  expect(branches.body).toEqual([branch]);

  const monitoring = await request(app).get('/api/v1/branches/c1/monitoring').set(auth()).expect(200);
  expect(monitoring.body).toMatchObject({
    branch,
    status: { hasReports: false },
    summary: null,
  });
  expect(store.branches).toHaveBeenCalledWith();
  expect(store.reports).toHaveBeenCalled();
});

test('kepala cabang hanya mendapat daftar cabang dan nama menu yang ditetapkan untuk cabangnya', async () => {
  store.branches.mockResolvedValue([branch]);
  store.menus.mockResolvedValue([{ ...menu, branchIds: ['c1', 'c2'] }]);

  const branches = await request(app).get('/api/v1/branches').set(branchAuth()).expect(200);
  const menus = await request(app).get('/api/v1/menus').set(branchAuth()).expect(200);

  expect(branches.body).toEqual([branch]);
  expect(store.branches).toHaveBeenCalledWith('c1');
  expect(menus.body).toEqual([{ id: 'm1', name: 'Rendang', active: true }]);
  expect(store.menus).toHaveBeenCalledWith(undefined, 'c1');
});

test('kepala cabang tidak dapat membaca atau mengirim laporan untuk cabang lain', async () => {
  await request(app).get('/api/v1/branches/c2/monitoring').set(branchAuth()).expect(403);
  await request(app).get('/api/v1/analytics?branchId=c2').set(branchAuth()).expect(403);
  await request(app).get('/api/v1/reports?branchId=c2&date=2026-12-14').set(branchAuth()).expect(403);
  await request(app).post('/api/v1/reports/parse').set(branchAuth()).send({
    branchId: 'c2', date: '2026-12-14', text: 'Rendang masak 10 sisa 1',
  }).expect(403);
  await request(app).post('/api/v1/reports').set(branchAuth()).send({
    branchId: 'c2', date: '2026-12-14', items: [item],
  }).expect(403);

  expect(store.reports).not.toHaveBeenCalled();
  expect(store.reportExists).not.toHaveBeenCalled();
  expect(store.saveReport).not.toHaveBeenCalled();
  expect(ml.parse).not.toHaveBeenCalled();
});

test('dashboard kepala cabang hanya menghitung cabangnya sendiri', async () => {
  store.reports.mockResolvedValue([]);

  const { body } = await request(app).get('/api/v1/dashboard').set(branchAuth()).expect(200);

  expect(body.branchCount).toBe(1);
  expect(body.branches).toEqual([expect.objectContaining({ id: 'c1' })]);
  expect(store.branches).toHaveBeenCalledWith('c1');
  expect(store.reports).toHaveBeenCalledWith(expect.any(String), expect.any(String), 'c1');
});

test('kepala cabang tidak dapat mengubah menu atau data cabang', async () => {
  await request(app).post('/api/v1/menus').set(branchAuth()).send({
    name: 'Menu Baru', price: 10000, cost: 5000, category: 'lainnya', branchIds: ['c1'],
  }).expect(403);
  await request(app).put('/api/v1/branches/c1').set(branchAuth()).send({ name: 'Nama Baru' }).expect(403);
  await request(app).get('/api/v1/akun').set(branchAuth()).expect(403);
  expect(store.saveMenu).not.toHaveBeenCalled();
  expect(store.saveBranch).not.toHaveBeenCalled();
});

test('pemilik dapat menetapkan menu ke cabang', async () => {
  store.saveMenu.mockResolvedValue({ ...menu, branchIds: ['c1'] });

  const { body } = await request(app).post('/api/v1/menus').set(auth()).send({
    name: 'Rendang', price: 18000, cost: 11000, category: 'daging', branchIds: ['c1'],
  }).expect(201);

  expect(body.branchIds).toEqual(['c1']);
  expect(store.saveMenu).toHaveBeenCalledWith(null, expect.objectContaining({ branchIds: ['c1'] }));
});

test('pemilik dapat membuat kepala cabang dengan ID cabang bertipe teks', async () => {
  db.query
    .mockResolvedValueOnce({ rows: [{ id: 'cabang-a' }] })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [{
      id: 101, nama: 'Kepala Cabang', email: 'kepala@example.com',
      username: 'kepala1', role: 'kepala_cabang', cabang_id: 'cabang-a', aktif: true,
    }] });

  const { body } = await request(app).post('/api/v1/akun').set(auth()).send({
    nama: 'Kepala Cabang',
    email: 'kepala@example.com',
    username: 'kepala1',
    password: 'password-uji',
    cabang_id: 'cabang-a',
  }).expect(201);

  expect(body.cabang_id).toBe('cabang-a');
  expect(db.query.mock.calls[0]).toEqual([
    expect.stringContaining('id::text = $1'),
    ['cabang-a'],
  ]);
  expect(db.query.mock.calls[1][0]).toContain('cabang_id::text = $1');
});

test('kepala cabang tidak dapat membuka ringkasan seluruh cabang', async () => {
  await request(app).get('/api/v1/rekap/harian').set(branchAuth()).expect(403);
});

test('endpoint menu lama juga membatasi kepala cabang ke nama menu cabangnya', async () => {
  db.query.mockResolvedValueOnce({ rows: [{ id: 'm1', nama: 'Rendang' }] });

  const { body } = await request(app).get('/api/v1/menu').set(branchAuth()).expect(200);

  expect(body).toEqual([{ id: 'm1', nama: 'Rendang' }]);
  expect(db.query).toHaveBeenCalledWith(expect.stringContaining('mc.cabang_id = $1'), ['c1']);
});

test('Grafik menghitung satu laporan operasional dari database', async () => {
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  store.reports.mockResolvedValue([{ branchId: 'c1', date: day, revenue: 414000,
    items: [{ ...item, name: 'Rendang', date: day, price: menu.price, cost: menu.cost }] }]);
  const { body } = await request(app).get('/api/v1/analytics?days=7').set(auth()).expect(200);
  expect(body.series.at(-1)).toMatchObject({ reports: 1, revenue: 414000, waste: 33000 });
  expect(body.byMenu[0]).toMatchObject({ id: 'm1', waste: 33000, unitCost: 11000 });
});

test('Tempel Laporan memanggil ML API dan konfirmasi simpan memakai harga dari database', async () => {
  ml.parse.mockResolvedValue({ items: [{ nama_asli: 'Rendang', menu_id: 'rendang', dimasak: 26, laku: 23, sisa: 3 }] });
  const params = { branchId: 'c1', date: '2026-12-14' };
  const preview = await request(app).post('/api/v1/reports/parse').set(auth()).send({ ...params, text: 'Rendang masak 26 sisa 3' }).expect(200);
  expect(branchIds.toContractBranchId).toHaveBeenCalledWith('c1');
  expect(ml.parse).toHaveBeenCalledWith({
    teks: 'Rendang masak 26 sisa 3',
    cabang_id: 1,
    tanggal: '2026-12-14',
  });
  expect(preview.body.rows[0]).toMatchObject(item);
  expect(store.saveReport).not.toHaveBeenCalled();
  const invalid = await request(app).post('/api/v1/reports').set(auth()).send({ ...params, items: [{ ...item, cooked: 25 }] }).expect(400);
  expect(invalid.body.message).toContain('Porsi');
  const saved = await request(app).post('/api/v1/reports').set(auth()).send({ ...params, items: [item], replace: true }).expect(200);
  expect(saved.body).toMatchObject({ revenue: 414000, waste: 33000 });
  expect(store.saveReport).toHaveBeenCalledWith(expect.objectContaining({ replace: true, items: [expect.objectContaining({ price: 18000, cost: 11000 })] }), saved.body);
});

test('OCR foto mengembalikan teks untuk ditinjau tanpa menyimpan laporan', async () => {
  const png = Buffer.from('89504e470d0a1a0a00000000', 'hex');
  ml.parseFoto.mockResolvedValue({ teks_ocr: 'Rendang masak 12 sisa 2' });
  const { body } = await request(app).post('/api/v1/reports/ocr?branchId=c1&date=2026-12-14')
    .set(branchAuth()).set('Content-Type', 'image/png').send(png).expect(200);

  expect(body).toEqual({ text: 'Rendang masak 12 sisa 2' });
  expect(ml.parseFoto).toHaveBeenCalledWith({
    gambar_base64: png.toString('base64'), mime: 'image/png', cabang_id: 1, tanggal: '2026-12-14',
  });
  expect(store.saveReport).not.toHaveBeenCalled();
});

test('OCR foto menolak cabang lain dan berkas yang bukan gambar sebelum memanggil Gemini', async () => {
  const png = Buffer.from('89504e470d0a1a0a00000000', 'hex');
  await request(app).post('/api/v1/reports/ocr?branchId=c2&date=2026-12-14')
    .set(branchAuth()).set('Content-Type', 'image/png').send(png).expect(403);
  await request(app).post('/api/v1/reports/ocr?branchId=c1&date=2026-12-14')
    .set(branchAuth()).set('Content-Type', 'image/png').send(Buffer.alloc(12)).expect(415);
  expect(ml.parseFoto).not.toHaveBeenCalled();
});

test('validasi gambar terjadi sebelum menyimpan lampiran', async () => {
  await request(app).post('/api/v1/menus/m1/image').set(auth()).type('png').send(Buffer.alloc(20)).expect(415);
  expect(store.setImage).not.toHaveBeenCalled();
});

test('chat menjawab omzet dari laporan pada tanggal yang diminta', async () => {
  store.reports.mockResolvedValue([{ date: '2026-12-14', branchId: 'c1', revenue: 830000, items: [] }]);
  const response = await request(app).post('/api/v1/tanya').set(auth())
    .send({ kanal: 'web', teks: 'Omzet pada 2026-12-14?', cabang_id: 'c1' }).expect(200);

  expect(response.body.jawaban).toContain('830.000');
  expect(store.reports).toHaveBeenCalledWith('2026-12-14', '2026-12-14', 'c1');
});

test('chat kepala cabang hanya membaca laporan cabangnya sendiri', async () => {
  store.reports.mockResolvedValue([{ date: '2026-12-14', branchId: 'c1', revenue: 0, items: [item] }]);
  const response = await request(app).post('/api/v1/tanya').set(branchAuth())
    .send({ kanal: 'web', teks: 'Berapa sisa Rendang Cabang 2 pada 2026-12-14?', cabang_id: 'c2' }).expect(200);

  expect(store.reports).toHaveBeenCalledWith('2026-12-14', '2026-12-14', 'c1');
  expect(response.body.jawaban).toContain('Cabang A');
  expect(response.body.jawaban).toContain('3 porsi');
});

test.each([
  'kalau sisa menu yang tidak terjual iutu jadi apa',
  'kalau ada sisa menu gimana',
  'Lauk yang sudah dimasak tetapi tidak habis di sebut apa?',
])('chat mengarahkan pertanyaan SOP sisa ke dokumen, bukan jumlah porsi: %s', async (teks) => {
  ml.tanya.mockResolvedValue({ jawaban: 'Sisa dicatat di laporan harian.', sumber: ['sop_penyimpanan.md'], status_sop: 'draf' });
  const { body } = await request(app).post('/api/v1/tanya').set(auth())
    .send({ kanal: 'web', teks, cabang_id: 'c1' }).expect(200);

  expect(body).toMatchObject({ jawaban: 'Sisa dicatat di laporan harian.', sopDraf: true });
  expect(ml.tanya).toHaveBeenCalledWith(expect.objectContaining({ topik: 'penyimpanan' }));
  expect(store.reports).not.toHaveBeenCalled();
});

test('chat menjelaskan arti SOP dan meminta nama menu untuk pertanyaan jual ulang yang umum', async () => {
  const definition = await request(app).post('/api/v1/tanya').set(auth())
    .send({ kanal: 'web', teks: 'apa sop' }).expect(200);
  const resale = await request(app).post('/api/v1/tanya').set(auth())
    .send({ kanal: 'web', teks: 'apakah menu kemarin bisa di jual hari ini?' }).expect(200);

  expect(definition.body.jawaban).toContain('Standar Operasional Prosedur');
  expect(resale.body.jawaban).toContain('Sebutkan nama lauknya');
  expect(store.reports).not.toHaveBeenCalled();
});
