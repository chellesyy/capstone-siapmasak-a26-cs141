# capstone-siapmasak-a26-cs141
Sistem pencatatan laporan harian cabang, analisis *food waste* (rupiah terbuang), dan rekomendasi porsi masak berbasis Express.js, PostgreSQL (Supabase), React, dan Machine Learning.

## Struktur Repository
- `backend/` — REST API v1 (Node.js, Express, PostgreSQL, Jest)

## Jalankan layanan lokal dari root proyek

Siapkan dependensi `frontend/`, `backend/`, dan virtual environment di `ml/ml-api/` satu kali. Pasang dependensi Python dari `ml/ml-api/requirements.txt` dan atur file `.env` lokal masing-masing layanan. Kemudian jalankan:

```powershell
npm run dev
```

Perintah ini menyalakan website, backend, dan ML API di port 5173, 3000, dan 8000. Buka `http://127.0.0.1:5173` untuk website dan `http://127.0.0.1:8000/docs` untuk Swagger ML API. Tekan `Ctrl+C` untuk menghentikan layanan yang dimulai oleh perintah tersebut.

Website memakai REST API `/api/v1` melalui proxy Vite dan membaca laporan operasional dari PostgreSQL. Jalankan `npm --prefix backend run migrate:web` sekali pada database yang sudah disiapkan. Migrasi menambah metadata web tanpa menghapus laporan. Ringkasan web hanya memakai laporan yang bertanda `is_sintetis = false`; laporan sintetis dan laporan lama yang belum mempunyai penanda tetap tersimpan.

Untuk database lama, jalankan `backend/db/migration-roles-accounts-email.sql` sekali melalui SQL editor Supabase sebelum memakai pengelolaan akun dan notifikasi. Migrasi ini mempertahankan password akun yang sudah ada. Database baru dapat dibuat dari `backend/db/schema.sql`, lalu diisi dengan `backend/db/seed.sql`.

## Demo Rencana Masak dan Grafik

Jalankan dari root proyek setelah mengatur `backend/.env` dan menyiapkan dependensi. Tempatkan artefak LightGBM dari tim DS di `ml/ml-api/forecast/model`. Jika perlu membuat artefak baru, jalankan `python -m forecast.latih --tanpa-ets` dari folder `ml/ml-api` di virtual environment proyek. Daftar dependensi DS ada di `ml/requirements-ds.txt`.

```powershell
npm run seed:demo
npm run dev:demo
```

Buka `http://127.0.0.1:15173` dan masuk dengan akun pemilik. Impor membaca empat CSV versi tim DS di `ml/data/seed` dan menyimpan hasilnya di skema PostgreSQL `siapmasak_demo`. Tanggal laporan digeser per minggu agar hari dalam pekan tetap sama dan data demo terlihat pada periode saat ini. Menjalankan impor ulang melewati laporan demo yang sudah ada untuk cabang dan tanggal yang sama.

Halaman Rencana Masak memakai LightGBM dengan riwayat dari database yang sedang digunakan. Menu yang tidak dapat diprediksi memakai rata-rata dari maksimal tujuh laporan terakhir jika tersedia. `npm run dev` membuka aplikasi operasional di port 5173.

## OCR foto laporan

Isi `GEMINI_API_KEY` di `ml/ml-api/.env`, lalu jalankan ulang ML API. Endpoint `POST /v1/parse-foto` menyalin tulisan pada foto dengan Gemini dan memproses hasilnya dengan pembaca laporan SiapMasak. Endpoint dapat dicoba dari Swagger dengan foto contoh. Unggahan foto laporan dari frontend perlu disambungkan oleh tim frontend/backend.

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
- **Login pemilik (`POST /auth/login`):** gunakan akun pemilik yang sudah terdaftar di database.
- **Header Bot WhatsApp:** `x-bot-key: kunci_bot_wa_siapmasak_2026`

## Daftar Endpoint Utama
- `POST /auth/login` — Autentikasi pemilik (mengembalikan JWT `token`)
- `GET /cabang` & `PUT /cabang/:id` — Lihat dan ubah data cabang
- `GET /menu`, `POST /menu`, `PUT /menu/:id` — Kelola daftar menu dan harga modal/jual
- `POST /laporan/draft` — Buat draft laporan harian dari teks WA/Web
- `PUT /laporan/:id` — Edit item pada draft laporan
- `POST /laporan/:id/konfirmasi` — Konfirmasi laporan menjadi `final`
- `GET /laporan` — Riwayat laporan (filter `cabang_id`, `dari`, `sampai`)
- `GET /rekap/harian?tanggal=YYYY-MM-DD` — Ringkasan omzet dan rupiah terbuang harian
- `GET /rekap/terbuang?dari=YYYY-MM-DD&sampai=YYYY-MM-DD` — Analisis kerugian bahan terbuang
- `GET /rencana?cabang_id=2&tanggal=YYYY-MM-DD` — Prediksi porsi masak besok
- `POST /tanya` — Routing pertanyaan angka, SOP, atau keluhan cabang