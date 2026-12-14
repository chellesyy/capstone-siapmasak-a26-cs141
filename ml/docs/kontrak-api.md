# Kontrak API SiapMasak

Satu-satunya acuan bersama tim. Jangan diubah sepihak: usulkan di grup dulu, setelah setuju baru ubah file ini lewat Pull Request.

## Kesepakatan umum

- Tanggal `YYYY-MM-DD` (WIB), jam `HH:MM` 24 jam, uang angka bulat rupiah tanpa titik.
- Nama field huruf kecil + garis bawah (`modal_per_porsi`).
- `cabang_id` 1–4 (1–3 kota, 4 kampung). `menu_id` teks pendek, contoh `rendang`, `gulai_ikan`, `ayam_bakar` (daftar di `ml-api/parse/menu.py`, harus sama dengan tabel `menu`).
- Port lokal: backend `3000`, wa-bot `3001`, frontend `5173`, ml-api `8000`.
- Error: `{"error": "pesan singkat"}` dengan kode HTTP 400 / 401 / 404 / 500.

## Rumus

- `terjual = dimasak - sisa`
- `rupiah_terbuang = sisa × modal_per_porsi`, **hanya untuk menu dengan `boleh_dijual_besok = false`**.

## ml-api (FastAPI, prefix `/v1`)

### POST /v1/parse (Daniel)

Masukan:

```json
{"teks": "rendang masak 30 sisa 4\ngulai ikan 20 habis jam 7.30", "cabang_id": 2, "tanggal": "2026-11-23"}
```

Keluaran (format 1):

```json
{
  "tanggal": "2026-11-23",
  "cabang_id": 2,
  "omzet": 2450000,
  "belanja": 800000,
  "items": [
    {"menu_id": "rendang", "nama_asli": "rendang", "dimasak": 30, "sisa": 4, "jam_habis": null},
    {"menu_id": "gulai_ikan", "nama_asli": "gulai ikan", "dimasak": 20, "sisa": 0, "jam_habis": "19:30"}
  ],
  "kiriman_induk": [{"bahan": "ikan", "jumlah": 10, "satuan": "kg"}],
  "tidak_terbaca": [],
  "keyakinan": 0.91
}
```

- `tidak_terbaca`: baris yang gagal dibaca, supaya bot bisa bertanya ulang.
- Setiap item juga punya `laku` (porsi laku kalau ditulis, selain itu `null`). Berlaku `dimasak = laku + sisa`: kalau satu tidak ditulis, model menghitungnya dari dua yang lain.
- Field yang tidak ada di laporan bernilai `null`.
- `POST /v1/parse-foto` (Side Quest) menerima `{"gambar_base64", "mime", "cabang_id", "tanggal"}`; keluaran format 1 ditambah `teks_ocr` (teks hasil salinan foto). `503` kalau OCR belum disiapkan.

### POST /v1/intent (Reins)

```json
{"teks": "sisa rendang kmrn brp"}
```

```json
{"intent": "tanya_angka", "skor": 0.88, "slot": {"menu_id": "rendang", "waktu": "kemarin", "cabang_id": null}}
```

Intent: `laporan`, `tanya_angka`, `tanya_sop`, `lapor_masalah`, `di_luar_topik`. `slot` hanya untuk `tanya_angka`. `waktu`: `hari_ini`, `kemarin`, `minggu_ini`, `bulan_ini`.

### POST /v1/tanya (Reins)

```json
{"jawaban": "Gulai tidak boleh dijual besok. Sisa dicatat lalu dibuang.", "sumber": ["sop_penyimpanan.md"]}
```

### POST /v1/forecast (Fadilah)

```json
{"cabang_id": 2, "tanggal": "2026-11-24", "mode": "hemat"}
```

`mode` boleh tidak diisi: `hemat` (bawaan, utamakan bahan tidak terbuang) atau `seimbang` (total rugi terkecil). `422` kalau data cabang itu kurang dari 4 minggu atau tanggal lebih dari 14 hari setelah laporan terakhir.

```json
{
  "cabang_id": 2, "tanggal": "2026-11-24", "model": "lgbm_kuantil_v1_hemat",
  "rencana": [{"menu_id": "rendang", "saran_masak": 26, "batas_bawah": 20, "batas_atas": 32}]
}
```

## Backend (Express, prefix `/api/v1`)

| Method | Alamat | Kegunaan | Pemakai |
| --- | --- | --- | --- |
| POST | `/auth/login` | Login pemilik → `{"token", "nama"}` | Frontend |
| GET | `/cabang` | Daftar cabang | Frontend |
| PUT | `/cabang/:id` | Ubah nama, jenis, nomor WA pelapor | Frontend |
| GET, POST, PUT | `/menu`, `/menu/:id` | Data master menu | Frontend |
| POST | `/laporan/draft` | Teks (atau foto, minggu 3) → format 1 + `laporan_id`, status `draft` | Bot, Frontend |
| POST | `/reports/parse` | Teks laporan → baris siap diperiksa `{rows: [{label, menuId, cooked, sold, leftover}], skipped, confidence}`. Memanggil ml-api `/v1/parse`, `MOCK_ML=true` memakai contoh | Frontend (Tempel Laporan) |
| POST | `/laporan/:id/konfirmasi` | Status jadi `final` | Bot, Frontend |
| PUT | `/laporan/:id` | Perbaiki isi laporan | Frontend |
| GET | `/laporan?cabang_id=&dari=&sampai=` | Riwayat laporan (dengan `items`) | Frontend |
| GET | `/rekap/harian?tanggal=` | Rekap 4 cabang | Frontend, Bot |
| GET | `/rekap/terbuang?dari=&sampai=&cabang_id=` | Uang terbuang per menu dan per hari | Frontend |
| GET | `/rencana?cabang_id=&tanggal=` | Rencana masak | Frontend, Bot |
| POST | `/tanya` | Intent + jawaban, atau `{"aksi": "laporan"}` | Bot |

Login dengan header `Authorization: Bearer <token>`. Bot memakai header `x-bot-key`.

Contoh `/rekap/harian`:

```json
{
  "tanggal": "2026-11-23",
  "cabang": [
    {"cabang_id": 1, "nama": "Cabang 1", "sudah_lapor": true, "omzet": 3100000, "total_sisa": 9, "rupiah_terbuang": 135000},
    {"cabang_id": 3, "nama": "Cabang 3", "sudah_lapor": false, "omzet": null, "total_sisa": null, "rupiah_terbuang": null}
  ],
  "total_rupiah_terbuang": 240000
}
```

Contoh `/rekap/terbuang`:

```json
{
  "dari": "2026-11-17", "sampai": "2026-11-23",
  "per_menu": [{"menu_id": "gulai_ikan", "nama": "Gulai Ikan", "total_sisa": 31, "rupiah_terbuang": 341000}],
  "per_hari": [{"tanggal": "2026-11-17", "rupiah_terbuang": 52000}]
}
```

## Variabel lingkungan

| Bagian | Variabel |
| --- | --- |
| backend | `PORT`, `DATABASE_URL`, `JWT_SECRET`, `BOT_KEY`, `ML_API_URL`, `MOCK_ML`, `FRONTEND_URL` |
| frontend | `VITE_API_URL`, `VITE_USE_MOCK` |
| wa-bot | `PORT`, `WA_TOKEN`, `WA_PHONE_NUMBER_ID`, `WA_VERIFY_TOKEN`, `WA_APP_SECRET`, `GRAPH_VERSION`, `BACKEND_URL`, `BOT_KEY` |
| ml-api | `PARSE_ENGINE`, `PARSE_VARIAN`, `FORECAST_MODE`, `INTENT_ENGINE`, `INTENT_AMBANG`, `GEMINI_API_KEY`, `GEMINI_MODEL` |

Nilai asli hanya di `.env` (tidak di-push). Yang di-push hanya `.env.example`.
