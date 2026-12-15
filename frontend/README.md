# SiapMasak (frontend baru)

    npm install
    npm run dev      # http://localhost:5173
    npm test
    npm run build

Website memakai API v1. Pemilik dapat mengatur cabang penyedia menu pada Data Master > Menu. Kepala cabang hanya melihat nama menu yang ditetapkan untuk cabangnya, laporan cabangnya, dan halaman input laporan. Atur `VITE_USE_MOCK=true` untuk memakai data demo di browser; kredensial demo ada di [user.json](./src/mocks/user.json). Atur `VITE_USE_MOCK=false` untuk memakai backend dan PostgreSQL, lalu jalankan migrasi database sesuai panduan README di root proyek. Mulai ulang Vite setelah mengubah nilai ini.

## Struktur
- `tailwind.config.js`, `src/index.css`: token warna, tipografi, radius, bayangan, field, kartu
- `src/components/ui`: Button dan Modal bergaya shadcn
- `src/components`: Layout (sidebar responsif, drawer di ponsel dan dapat diciutkan di desktop), ilustrasi SVG, komponen bersama, Data Master
- `src/api`: semua panggilan jaringan
- `src/lib/logic.js`: aturan bisnis

## Kontrak API

Semua rute menggunakan prefix `/api/v1`.

- `POST /auth/login`, `PUT /auth/email`, dan `PUT /auth/password` untuk akun.
- `GET /dashboard`, `GET /analytics`, dan `GET /branches/:id/monitoring` untuk rekap data operasional.
- `GET /recommendations` menghitung rata-rata porsi terjual dari maksimal tujuh laporan terverifikasi sebelum tanggal yang dipilih.
- `POST /laporan/draft`, `PUT /laporan/:id`, dan `POST /laporan/:id/konfirmasi` untuk membaca, mengubah, dan menyimpan laporan tempel.
- `POST /reports/parse` memakai ML API, `GET /reports` memeriksa laporan yang ada, dan `POST /reports` menyimpan laporan setelah konfirmasi.
- `GET`, `POST`, dan `PUT` pada `/menus` dan `/branches` mengatur data master. Rute `/:id/image` menerima gambar JPG, PNG, atau WebP, maksimal 3 MB.
- Hosting perlu rewrite SPA ke `index.html`.
