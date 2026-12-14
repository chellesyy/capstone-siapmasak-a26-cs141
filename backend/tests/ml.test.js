// Tes penghubung ml-api. Tidak butuh database maupun ml-api yang berjalan.
const { cocokkanMenu, hasilKeBaris, nomorCabang, bacaLaporan } = require('../src/services/ml');

const MENUS = [
  { id: 'm1', name: 'Rendang Daging' },
  { id: 'm2', name: 'Ayam Pop' },
  { id: 'm3', name: 'Gulai Ikan Kakap' },
  { id: 'm4', name: 'Dendeng Balado' },
  { id: 'm5', name: 'Ayam Bakar' },
  { id: 'm6', name: 'Telur Balado' },
];

test('menu model dicocokkan ke id menu database', () => {
  expect(cocokkanMenu({ menu_id: 'rendang', nama_asli: 'rendang daging' }, MENUS)).toBe('m1');
  expect(cocokkanMenu({ menu_id: 'rendang', nama_asli: 'rndg' }, MENUS)).toBe('m1');
  expect(cocokkanMenu({ menu_id: 'gulai_ikan', nama_asli: 'gulai' }, MENUS)).toBe('m3');
  expect(cocokkanMenu({ menu_id: 'ayam_pop', nama_asli: 'aym pop' }, MENUS)).toBe('m2');
  expect(cocokkanMenu({ menu_id: 'gulai_ayam', nama_asli: 'gulai ayam' }, MENUS)).toBe('');
});

test('hasil model diubah jadi baris halaman Tempel', () => {
  const hasil = {
    items: [
      { menu_id: 'rendang', nama_asli: 'rendang daging', dimasak: 26, sisa: 3, laku: 23 },
      { menu_id: 'gulai_ikan', nama_asli: 'gulai ikan kakap', dimasak: 14, sisa: 2, laku: null },
      { menu_id: 'ayam_bakar', nama_asli: 'ayam bakar', dimasak: 20, sisa: null, laku: null },
      { menu_id: 'gulai_ayam', nama_asli: 'gulai ayam', dimasak: 10, sisa: 1 },
    ],
    tidak_terbaca: ['baris aneh'],
    keyakinan: 0.97,
  };
  expect(hasilKeBaris(hasil, MENUS)).toEqual({
    rows: [
      { label: 'rendang daging', menuId: 'm1', cooked: 26, sold: 23, leftover: 3 },
      { label: 'gulai ikan kakap', menuId: 'm3', cooked: 14, sold: 12, leftover: 2 },
      { label: 'ayam bakar', menuId: 'm5', cooked: 20, sold: '', leftover: '' },
      { label: 'gulai ayam', menuId: '', cooked: 10, sold: 9, leftover: 1 },
    ],
    skipped: ['baris aneh'],
    confidence: 0.97,
  });
});

test('id cabang teks jadi angka untuk ml-api', () => {
  expect(nomorCabang('c2')).toBe(2);
  expect(nomorCabang('pusat')).toBe(1);
});

test('MOCK_ML=true memakai contoh tanpa memanggil ml-api', async () => {
  const lama = process.env.MOCK_ML;
  process.env.MOCK_ML = 'true';
  const hasil = await bacaLaporan({ text: 'apa saja', branchId: 'c1', date: '2026-12-01' });
  expect(hasil.tanggal).toBe('2026-12-01');
  expect(hasil.items.length).toBeGreaterThan(0);
  process.env.MOCK_ML = lama;
});

test('ml-api mati -> error 502 yang jelas', async () => {
  const lama = [process.env.MOCK_ML, process.env.ML_API_URL];
  process.env.MOCK_ML = 'false';
  process.env.ML_API_URL = 'http://127.0.0.1:9';
  await expect(bacaLaporan({ text: 'rendang 10 sisa 1', branchId: 'c1', date: '2026-12-01' }))
    .rejects.toMatchObject({ status: 502 });
  [process.env.MOCK_ML, process.env.ML_API_URL] = lama;
});
