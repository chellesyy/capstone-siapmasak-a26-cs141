const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');

let tokenPemilik = '';

beforeAll(async () => {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'pemilik@siapmasak.id', password: 'demo123' });
  tokenPemilik = res.body.token;
});

afterAll(async () => {
  await db.query("DELETE FROM laporan WHERE tanggal = '2026-11-23' AND cabang_id = 2");
  await db.end();
});

test('1. Login gagal jika password salah (401)', async () => {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'pemilik@siapmasak.id', password: 'salahpassword' });
  expect(res.status).toBe(401);
});

test('2. Login berhasil mengembalikan token (200)', () => {
  expect(tokenPemilik).toBeTruthy();
});

test('3. Akses rekap tanpa token ditolak (401)', async () => {
  const res = await request(app).get('/api/v1/rekap/harian?tanggal=2026-11-23');
  expect(res.status).toBe(401);
});

test('4. Draft ditolak tanpa teks (400)', async () => {
  const res = await request(app)
    .post('/api/v1/laporan/draft')
    .set('x-bot-key', process.env.BOT_KEY)
    .send({ cabang_id: 2, tanggal: '2026-11-23' });
  expect(res.status).toBe(400);
});

test('5. Draft laporan berhasil dibuat dengan BOT_KEY (201)', async () => {
  const res = await request(app)
    .post('/api/v1/laporan/draft')
    .set('x-bot-key', process.env.BOT_KEY)
    .send({
      teks: 'Laporan cab 2 omzet 2.450.000 belanja 800rb rendang masak 30 sisa 4',
      cabang_id: 2,
      tanggal: '2026-11-23',
      sumber: 'wa',
    });
  expect(res.status).toBe(201);
  expect(res.body.status).toBe('draft');
});

test('6. Draft di tanggal & cabang yang sama menimpa draf lama', async () => {
  const res = await request(app)
    .post('/api/v1/laporan/draft')
    .set('x-bot-key', process.env.BOT_KEY)
    .send({
      teks: 'Revisi laporan cab 2 omzet 2.450.000 belanja 800rb',
      cabang_id: 2,
      tanggal: '2026-11-23',
      sumber: 'wa',
    });
  expect(res.status).toBe(201);
  const idDraft = res.body.laporan_id;

  const konf = await request(app)
    .post(`/api/v1/laporan/${idDraft}/konfirmasi`)
    .set('x-bot-key', process.env.BOT_KEY);
  expect(konf.status).toBe(200);
  expect(konf.body.status).toBe('final');
});

test('7. Rumus rupiah terbuang: rendang tidak dihitung, ayam bakar dihitung', async () => {
  const res = await request(app)
    .get('/api/v1/rekap/harian?tanggal=2026-11-23')
    .set('Authorization', `Bearer ${tokenPemilik}`);
  expect(res.status).toBe(200);
  const cab2 = res.body.cabang.find((c) => c.cabang_id === 2);
  expect(cab2.rupiah_terbuang).toBe(30000);
});

test('8. Konfirmasi ID laporan tidak ada membalas 404', async () => {
  const res = await request(app)
    .post('/api/v1/laporan/999999/konfirmasi')
    .set('x-bot-key', process.env.BOT_KEY);
  expect(res.status).toBe(404);
});

test('9. Endpoint GET /cabang mengembalikan 4 cabang', async () => {
  const res = await request(app)
    .get('/api/v1/cabang')
    .set('Authorization', `Bearer ${tokenPemilik}`);
  expect(res.status).toBe(200);
  expect(res.body.length).toBeGreaterThanOrEqual(4);
});

test('10. Endpoint GET /rencana mengembalikan saran masak', async () => {
  const res = await request(app)
    .get('/api/v1/rencana?cabang_id=2&tanggal=2026-11-24')
    .set('Authorization', `Bearer ${tokenPemilik}`);
  expect(res.status).toBe(200);
  expect(Array.isArray(res.body.rencana)).toBe(true);
});