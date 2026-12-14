# capstone-siapmasak-a26-cs141
Sistem pencatatan laporan harian cabang, analisis *food waste* (rupiah terbuang), dan rekomendasi porsi masak berbasis Express.js, PostgreSQL (Supabase), React, dan Machine Learning.

## Struktur Repository
- `backend/` — REST API v1 (Node.js, Express, PostgreSQL, Jest)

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

## Kredensial & Akses Demo API
- **Base URL:** `http://localhost:3000/api/v1`
- **Login Pemilik (`POST /auth/login`):**
  - Email: `pemilik@siapmasak.id`
  - Password: `demo123`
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