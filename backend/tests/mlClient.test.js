jest.mock('axios', () => ({ post: jest.fn() }));

const axios = require('axios');
const ml = require('../src/services/mlClient');

const originalMock = process.env.MOCK_ML;
const originalUrl = process.env.ML_API_URL;

afterAll(() => {
  if (originalMock === undefined) delete process.env.MOCK_ML;
  else process.env.MOCK_ML = originalMock;
  if (originalUrl === undefined) delete process.env.ML_API_URL;
  else process.env.ML_API_URL = originalUrl;
});

beforeEach(() => {
  axios.post.mockReset();
  process.env.MOCK_ML = 'true';
  delete process.env.ML_API_URL;
});

test('mode mock membalas semua fungsi dengan fixture dan konteks permintaan', async () => {
  const parsed = await ml.parse({
    teks: 'laporan contoh',
    cabang_id: 4,
    tanggal: '2026-12-15',
  });
  const intent = await ml.intent({ teks: 'sisa rendang kemarin' });
  const answer = await ml.tanya({ teks: 'cara simpan lauk' });
  const forecast = await ml.forecast({ cabang_id: 3, tanggal: '2026-12-16' });

  expect(parsed).toMatchObject({ cabang_id: 4, tanggal: '2026-12-15', omzet: 2450000 });
  expect(parsed.items).toHaveLength(3);
  expect(intent).toMatchObject({ intent: 'tanya_angka', slot: { menu_id: 'rendang' } });
  expect(answer).toMatchObject({ jawaban: expect.any(String), sumber: expect.any(Array) });
  expect(forecast).toMatchObject({ cabang_id: 3, tanggal: '2026-12-16', rencana: expect.any(Array) });
  expect(axios.post).not.toHaveBeenCalled();
});

test('MOCK_ML=false meneruskan permintaan ke ML_API_URL', async () => {
  process.env.MOCK_ML = 'false';
  process.env.ML_API_URL = 'http://ml.test/';
  axios.post.mockResolvedValue({ data: { intent: 'laporan' } });
  const body = { teks: 'buat laporan' };

  await expect(ml.intent(body)).resolves.toEqual({ intent: 'laporan' });
  expect(axios.post).toHaveBeenCalledWith('http://ml.test/v1/intent', body, { timeout: 60000 });
});
