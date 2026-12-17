# capstone-siapmasak-a26-cs141
Sistem pencatatan laporan harian cabang, analisis *food waste* (rupiah terbuang), dan rekomendasi porsi masak berbasis Express.js, PostgreSQL (Supabase), React, dan Machine Learning.

## Struktur Repository
- `backend/` — REST API v1 (Node.js, Express, PostgreSQL, Jest)

## Jalankan layanan lokal dari root proyek

Siapkan dependensi `frontend/`, `backend/`, dan virtual environment di `ml/ml-api/` satu kali. Pasang dependensi Python dari `ml/ml-api/requirements.txt` dan atur file `.env` lokal masing-masing layanan. Kemudian jalankan:

```powershell
npm run dev
```

Perintah ini menyalakan website, backend, dan ML API di port 5173, 3000, dan 8000. Buka `http://localhost:5173` untuk website dan `http://127.0.0.1:8000/docs` untuk Swagger ML API. Tekan `Ctrl+C` untuk menghentikan layanan yang dimulai oleh perintah tersebut.

Website memakai REST API `/api/v1` melalui proxy Vite. Secara bawaan, `npm run dev` membuka dataset bersama tim di skema `siapmasak_demo`, tempat akun kepala cabang untuk pengujian dibuat. Semua anggota tim perlu mengarahkan `DATABASE_URL` di `backend/.env` ke Supabase tim. Untuk membuka laporan operasional di alamat yang sama, hentikan layanan lokal, atur variabel lingkungan `SIAPMASAK_DATASET=operational`, lalu jalankan `npm run dev` kembali. Jalankan `npm --prefix backend run migrate:web` sekali pada database yang sudah disiapkan. Migrasi menambah metadata web tanpa menghapus laporan. Ringkasan web hanya memakai laporan yang bertanda `is_sintetis = false`; laporan sintetis dan laporan lama yang belum mempunyai penanda tetap tersimpan.

Untuk pengujian backend tanpa layanan AI, atur `MOCK_ML=true` di `backend/.env`; backend memakai fixture JSON kontrak. Atur `MOCK_ML=false` dan `ML_API_URL` hanya saat ML API tersedia. Agar frontend memakai backend (bukan adapter simulasi), atur `VITE_USE_MOCK=false` di `frontend/.env`; API lokal diteruskan melalui proxy Vite. File `.env` tidak boleh di-commit. Untuk deploy, `FRONTEND_URL` backend harus berisi origin frontend yang diizinkan.

`npm --prefix backend test` menjalankan tes terisolasi yang aman tanpa database. Tes integrasi laporan dijalankan terpisah dengan `npm --prefix backend run test:integration` dan wajib memakai database khusus pengujian melalui `TEST_DATABASE_URL`, bukan database produksi.

Pemilik dapat menetapkan menu ke satu atau beberapa cabang melalui Data Master > Menu. Akun kepala cabang hanya dapat melihat nama menu yang ditetapkan untuk cabangnya, ringkasan dan laporan cabangnya, serta mengirim laporan untuk cabangnya. Pastikan migrasi web dijalankan agar relasi menu-cabang tersedia.

Untuk database lama, jalankan berurutan `npm --prefix backend run migrate:roles`, `npm --prefix backend run migrate:web`, lalu `npm --prefix backend run migrate:fs1-compat`. Migrasi menambahkan metadata tanpa menghapus laporan lama, menyinkronkan kolom legacy dengan kolom kontrak FS1, dan memberi ID API numerik stabil. Untuk data saat ini, pemetaannya `c1`–`c4` ke `1`–`4`. Password hash yang ada dipertahankan. Database baru dapat dibuat dari `backend/db/schema.sql`, lalu diisi dengan `backend/db/seed.sql`.

Migrasi kompatibilitas menambah kolom alias dan trigger agar endpoint web dan FS1 bekerja pada database yang sama; laporan lama tetap tersimpan. Laporan lama yang `is_sintetis`-nya belum diverifikasi tetap tidak masuk rekap operasional sampai nilainya diklasifikasikan. Relasi `menu_cabang` tidak diisi otomatis—pemilik harus menetapkan menu ke cabang di Data Master > Menu.

Impor data sintetis membutuhkan `data/seed/laporan.csv` dan `data/seed/laporan_item.csv`, lalu dapat dijalankan dengan `npm --prefix backend run import:csv`. CSV sumber Fadilah belum disertakan di repository; jangan menggantinya dengan data nyata yang direka.

## Demo Rencana Masak dan Grafik

Jalankan dari root proyek setelah mengatur `backend/.env` dan menyiapkan dependensi. Tempatkan artefak LightGBM dari tim DS di `ml/ml-api/forecast/model`. Jika perlu membuat artefak baru, jalankan `python -m forecast.latih --tanpa-ets` dari folder `ml/ml-api` di virtual environment proyek. Daftar dependensi DS ada di `ml/requirements-ds.txt`.

```powershell
npm run seed:demo
```

Jalankan impor ini jika dataset bersama tim belum diisi. Impor membaca empat CSV versi tim DS di `ml/data/seed` dan menyimpan hasilnya di skema PostgreSQL `siapmasak_demo`. Tanggal laporan digeser per minggu agar hari dalam pekan tetap sama dan data demo terlihat pada periode saat ini. Menjalankan impor ulang melewati laporan demo yang sudah ada untuk cabang dan tanggal yang sama.

Halaman Rencana Masak memakai LightGBM dengan riwayat dari database yang sedang digunakan. Menu yang tidak dapat diprediksi memakai rata-rata dari maksimal tujuh laporan terakhir jika tersedia.

## OCR foto laporan

Isi `GEMINI_API_KEY` di `ml/ml-api/.env`, lalu jalankan ulang ML API. Endpoint `POST /v1/parse-foto` menyalin tulisan pada foto dengan Gemini dan memproses hasilnya dengan pembaca laporan SiapMasak. Endpoint dapat dicoba dari Swagger dengan foto contoh. Di halaman Tempel Laporan, pilih cabang, tanggal, dan foto JPG, PNG, atau WebP hingga 3 MB. Periksa hasil di kolom teks, lalu pilih Baca Laporan sebelum menyimpan.

## Cara Menjalankan Backend Lokal
1. Masuk ke folder backend:
   `cd backend`
2. Install dependensi:
   `npm install`
3. Salin file `.env.example` menjadi `.env`, lalu sesuaikan `DATABASE_URL` dari Supabase:
   `cp .env.example .env`
4. Jalankan server development:
   `npm run dev`
   Server berjalan di `http://localhost:3000`.
5. Jalankan unit test:
   `npm test`

## Akses API
- **Base URL:** `http://localhost:3000/api/v1`
- **Login (`POST /auth/login`):** pemilik dan kepala cabang masuk dengan akun yang terdaftar. Kepala cabang dibatasi ke cabang pada akunnya.
- **Header Bot WhatsApp:** `x-bot-key: kunci_bot_wa_siapmasak_2026`

## Daftar Endpoint Utama
- `POST /auth/login` — Autentikasi pemilik (mengembalikan JWT `token`)
- `GET /cabang` & `PUT /cabang/:id` — Lihat dan ubah data cabang
- `GET /menu`, `POST /menu`, `PUT /menu/:id` — Kelola daftar menu dan harga modal/jual
- `GET /public/menus` — Daftar menu aktif untuk landing page (nama, harga, kategori; tanpa autentikasi)
- `POST /laporan/draft` — Buat draft laporan harian dari teks WA/Web
- `PUT /laporan/:id` — Edit item pada draft laporan
- `POST /laporan/:id/konfirmasi` — Konfirmasi laporan menjadi `final`
- `GET /laporan` — Riwayat laporan (filter `cabang_id`, `dari`, `sampai`)
- `GET /rekap/harian?tanggal=YYYY-MM-DD` — Ringkasan omzet dan rupiah terbuang harian
- `GET /rekap/terbuang?dari=YYYY-MM-DD&sampai=YYYY-MM-DD` — Analisis kerugian bahan terbuang
- `GET /rencana?cabang_id=2&tanggal=YYYY-MM-DD` — Prediksi porsi masak besok
- `POST /tanya` — Routing pertanyaan angka, SOP, atau keluhan cabang