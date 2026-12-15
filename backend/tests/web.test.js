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
  archiveMenu: jest.fn(),
  setImage: jest.fn(),
}));
jest.mock('../src/services/mlClient', () => ({ parse: jest.fn() }));

const db = require('../src/db');
const store = require('../src/services/webStore');
const ml = require('../src/services/mlClient');
const app = require('../src/app');
const secret = 'secret-test-web';
const auth = () => ({ Authorization: 'Bearer ' + jwt.sign({ id: 98 }, secret) });

const branch = { id: 'c1', name: 'Cabang A', active: true };
const menu = { id: 'm1', name: 'Rendang', active: true, price: 18000, cost: 11000, canResell: false };
const item = { menuId: 'm1', cooked: 26, sold: 23, leftover: 3 };

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = secret;
  store.branches.mockResolvedValue([branch]);
  store.menus.mockResolvedValue([menu]);
  store.reports.mockResolvedValue([]);
  store.saveReport.mockResolvedValue();
});

test('login memakai akun database dan mengembalikan profil yang dipakai frontend', async () => {
  db.query.mockResolvedValueOnce({ rows: [{ id: 98, name: 'Pemilik', aktif: true, email: 'uji@example.com',
    password_hash: await bcrypt.hash('password-uji', 4) }] });
  const result = await request(app).post('/api/v1/auth/login').send({ email: 'UJI@example.com', password: 'password-uji' }).expect(200);
  expect(result.body).toEqual(expect.objectContaining({ user: expect.objectContaining({ email: 'uji@example.com' }), token: expect.any(String) }));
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
  expect(preview.body.rows[0]).toMatchObject(item);
  expect(store.saveReport).not.toHaveBeenCalled();
  const invalid = await request(app).post('/api/v1/reports').set(auth()).send({ ...params, items: [{ ...item, cooked: 25 }] }).expect(400);
  expect(invalid.body.message).toContain('Porsi');
  const saved = await request(app).post('/api/v1/reports').set(auth()).send({ ...params, items: [item], replace: true }).expect(200);
  expect(saved.body).toMatchObject({ revenue: 414000, waste: 33000 });
  expect(store.saveReport).toHaveBeenCalledWith(expect.objectContaining({ replace: true, items: [expect.objectContaining({ price: 18000, cost: 11000 })] }), saved.body);
});

test('validasi gambar terjadi sebelum menyimpan lampiran', async () => {
  await request(app).post('/api/v1/menus/m1/image').set(auth()).type('png').send(Buffer.alloc(20)).expect(415);
  expect(store.setImage).not.toHaveBeenCalled();
});
