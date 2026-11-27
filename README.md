# capstone-siapmasak-a26-cs141
Sistem pencatatan laporan harian cabang, analisis *food waste* (rupiah terbuang), dan rekomendasi porsi masak berbasis React (Vite + Tailwind CSS) dan Express.js + PostgreSQL (Supabase).

## Struktur Repository
- `frontend/` — Aplikasi web React (tampilan terbaru SiapMasak)
- `backend/` — REST API Express.js + PostgreSQL yang telah disesuaikan 100% dengan kontrak API frontend terbaru

## Cara Menjalankan Backend Lokal
1. Masuk ke folder backend:
   `cd backend`
2. Install dependensi:
   `npm install`
3. Salin `.env.example` menjadi `.env` (jika belum ada) dan pastikan `DATABASE_URL` Supabase terisi.
4. Inisialisasi tabel database & isi data awal (seed):
   `npm run seed`
5. Jalankan server backend:
   `npm run dev`
   Server berjalan di `http://localhost:3000` (endpoint tersedia di `/api/...` dan `/api/v1/...`).

## Cara Menjalankan Frontend Lokal
1. Masuk ke folder frontend:
   `cd frontend`
2. Install dependensi:
   `npm install`
3. Jalankan aplikasi:
   `npm run dev`
   Aplikasi berjalan di `http://localhost:5173`.
   - Untuk memakai mode demo offline tanpa backend: `VITE_USE_MOCK=true` di `frontend/.env`
   - Untuk terhubung ke backend lokal: ubah `VITE_USE_MOCK=false` dan `VITE_API_URL=http://localhost:3000/api` di `frontend/.env`

## Kredensial Akun Demo
- **Email:** `zakrimal@siapmasak.id`
- **Password:** `demo1234`

## Daftar Endpoint Backend (`/api` & `/api/v1`)
- `POST /auth/login` — Autentikasi pemilik (mengembalikan `{ token, user }`)
- `GET /dashboard?date=YYYY-MM-DD` — Ringkasan omzet, nilai terbuang, tren 7 hari, dan status laporan per cabang
- `GET /analytics?days=7&branchId=c1` — Data grafik omzet harian, kerugian harian, dan kerugian per menu
- `GET /recommendations?branchId=c1&date=YYYY-MM-DD` — Rekomendasi porsi masak berdasarkan rata-rata maksimal 7 laporan terakhir
- `GET /reports?branchId=c1&date=YYYY-MM-DD` — Cek apakah laporan pada tanggal & cabang tersebut sudah ada (`{ exists }`)
- `POST /reports` — Simpan atau timpa laporan harian cabang beserta rincian item menu
- `GET /menus`, `POST /menus`, `PUT /menus/:id` — Kelola data master menu
- `GET /branches`, `POST /branches`, `PUT /branches/:id` — Kelola data master cabang
