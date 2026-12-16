const request = require('supertest');

jest.mock('../src/db', () => ({ connect: jest.fn(), query: jest.fn() }));
jest.mock('../src/services/mlClient', () => ({ parse: jest.fn() }));
jest.mock('../src/services/branchIds', () => ({
  resolveBranchId: jest.fn().mockResolvedValue('c1'),
  toContractBranchId: jest.fn().mockResolvedValue(1),
}));

const db = require('../src/db');
const ml = require('../src/services/mlClient');
const app = require('../src/app');

const client = { query: jest.fn(), release: jest.fn() };
const parsedReport = {
  omzet: 100000,
  belanja: 40000,
  items: [{ menu_id: 'm1', nama_asli: 'Menu Satu', dimasak: 10, sisa: 1 }],
  kiriman_induk: [],
  tidak_terbaca: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  process.env.BOT_KEY = 'test-bot-key';
  db.connect.mockResolvedValue(client);
  ml.parse.mockResolvedValue(parsedReport);
  client.query.mockReset();
  client.release.mockReset();
});

test('draft baru tidak menimpa laporan final untuk cabang dan tanggal yang sama', async () => {
  client.query
    .mockResolvedValueOnce({ rows: [{ id: 'm1' }] })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [] });

  const response = await request(app)
    .post('/api/v1/laporan/draft')
    .set('x-bot-key', 'test-bot-key')
    .send({ teks: 'laporan hari ini', cabang_id: 1, tanggal: '2026-12-15' })
    .expect(409);

  expect(response.body.message).toContain('sudah final');
  expect(client.query.mock.calls[2][0]).toContain("WHERE laporan.status = 'draft'");
  expect(client.query).not.toHaveBeenCalledWith(
    expect.stringContaining('DELETE FROM laporan_item'),
    expect.anything()
  );
  expect(client.release).toHaveBeenCalledTimes(1);
});

test('draft lama tetap bisa diperbarui', async () => {
  client.query
    .mockResolvedValueOnce({ rows: [{ id: 'm1' }] })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [{ id: 22 }] })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [] });

  const response = await request(app)
    .post('/api/v1/laporan/draft')
    .set('x-bot-key', 'test-bot-key')
    .send({ teks: 'revisi laporan hari ini', cabang_id: 1, tanggal: '2026-12-15' })
    .expect(201);

  expect(response.body).toMatchObject({ laporan_id: 22, status: 'draft' });
  expect(client.query).toHaveBeenCalledWith('COMMIT');
  expect(client.release).toHaveBeenCalledTimes(1);
});

test('draf lokal yang dipulihkan tidak bisa menimpa laporan final', async () => {
  client.query.mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({ rows: [{ id: 22, cabang_id: 'c1', status: 'final' }] })
    .mockResolvedValueOnce({ rows: [] });

  await request(app).put('/api/v1/laporan/22').set('x-bot-key', 'test-bot-key')
    .send({ items: [{ menu_id: 'm1', dimasak: 10, sisa: 1 }] }).expect(409);
  expect(client.query).toHaveBeenCalledWith('ROLLBACK');
  expect(client.query).not.toHaveBeenCalledWith(expect.stringContaining('UPDATE laporan'), expect.anything());
});
