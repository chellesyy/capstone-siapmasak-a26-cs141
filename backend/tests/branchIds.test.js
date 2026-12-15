jest.mock('../src/db', () => ({ query: jest.fn() }));

const db = require('../src/db');
const branchIds = require('../src/services/branchIds');

test('pemetaan cabang legacy menerima ID kontrak angka dan mengembalikan ID teks asli', async () => {
  db.query
    .mockResolvedValueOnce({ rows: [{ exists: true }] })
    .mockResolvedValueOnce({ rows: [{ id: 'c2' }] })
    .mockResolvedValueOnce({ rows: [{ api_id: 2 }] });

  await expect(branchIds.resolveBranchId(2)).resolves.toBe('c2');
  await expect(branchIds.toContractBranchId('c2')).resolves.toBe(2);
  expect(db.query.mock.calls[1]).toEqual([
    'SELECT id::text AS id FROM cabang WHERE api_id = $1',
    [2],
  ]);
});

test('pemetaan menerima ID teks legacy meski kolom ID API tersedia', async () => {
  db.query.mockResolvedValueOnce({ rows: [{ id: 'c3' }] });

  await expect(branchIds.resolveBranchId('c3')).resolves.toBe('c3');
  expect(db.query).toHaveBeenCalledWith(
    'SELECT id::text AS id FROM cabang WHERE id::text = $1',
    ['c3'],
  );
});
