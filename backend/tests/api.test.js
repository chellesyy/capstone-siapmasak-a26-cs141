const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');

let token = '';

beforeAll(async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'zakrimal@siapmasak.id', password: 'demo1234' });
  token = res.body.token;
});

afterAll(async () => {
  await db.query("DELETE FROM laporan WHERE branch_id = 'c1' AND date = '2026-12-31'");
  await db.end();
});

test('1. Login gagal jika password salah (401)', async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'zakrimal@siapmasak.id', password: 'salah' });
  expect(res.status).toBe(401);
});

test('2. Login berhasil mengembalikan token & user (200)', () => {
  expect(token).toBeTruthy();
});

test('3. Akses dashboard tanpa token ditolak (401)', async () => {
  const res = await request(app).get('/api/dashboard?date=2026-11-26');
  expect(res.status).toBe(401);
});

test('4. GET /api/branches & GET /api/menus berjalan normal', async () => {
  const bRes = await request(app)
    .get('/api/branches')
    .set('Authorization', `Bearer ${token}`);
  expect(bRes.status).toBe(200);
  expect(Array.isArray(bRes.body)).toBe(true);

  const mRes = await request(app)
    .get('/api/menus')
    .set('Authorization', `Bearer ${token}`);
  expect(mRes.status).toBe(200);
  expect(Array.isArray(mRes.body)).toBe(true);
});

test('5. POST /api/reports menyimpan laporan & menghitung omzet/terbuang', async () => {
  const saveRes = await request(app)
    .post('/api/reports')
    .set('Authorization', `Bearer ${token}`)
    .send({
      branchId: 'c1',
      date: '2026-12-31',
      items: [
        { menuId: 'm1', cooked: 10, sold: 8, leftover: 2 },
      ],
    });
  expect(saveRes.status).toBe(200);
  expect(saveRes.body.revenue).toBe(144000);
  expect(saveRes.body.waste).toBe(22000);

  const checkRes = await request(app)
    .get('/api/reports?branchId=c1&date=2026-12-31')
    .set('Authorization', `Bearer ${token}`);
  expect(checkRes.status).toBe(200);
  expect(checkRes.body.exists).toBe(true);
});

test('6. GET /api/dashboard, /api/analytics, dan /api/recommendations merespons 200', async () => {
  const dash = await request(app)
    .get('/api/dashboard?date=2026-11-26')
    .set('Authorization', `Bearer ${token}`);
  expect(dash.status).toBe(200);
  expect(Array.isArray(dash.body.branches)).toBe(true);

  const ana = await request(app)
    .get('/api/analytics?days=7')
    .set('Authorization', `Bearer ${token}`);
  expect(ana.status).toBe(200);
  expect(Array.isArray(ana.body.series)).toBe(true);

  const rec = await request(app)
    .get('/api/recommendations?branchId=c1&date=2026-11-27')
    .set('Authorization', `Bearer ${token}`);
  expect(rec.status).toBe(200);
  expect(Array.isArray(rec.body)).toBe(true);
});
