# SiapMasak (frontend baru)

    npm install
    npm run dev      # http://localhost:5173
    npm test
    npm run build

Akun demo: zakrimal@siapmasak.id / demo1234 (tombol "Isi akun demo").
`VITE_USE_MOCK=true` memakai `src/api/mockAdapter.js` dan JSON di `src/mocks/`. Perubahan disimpan di localStorage (`sm.mockdb`); hapus kunci itu untuk mengembalikan data contoh.

## Struktur
- `tailwind.config.js`, `src/index.css`: token warna, tipografi, radius, bayangan, field, kartu
- `src/components/ui`: Button dan Modal bergaya shadcn
- `src/components`: Layout (sidebar, navigasi bawah), ilustrasi SVG, komponen bersama, Data Master
- `src/api`: semua panggilan jaringan
- `src/lib/logic.js`: aturan bisnis

## Asumsi (ganti sesuai aplikasi asli)
Endpoint: POST /auth/login; GET /dashboard?date; GET /analytics?days&branchId; GET /recommendations?branchId&date;
GET dan POST /reports; GET, POST, PUT /menus dan /branches.

- Nilai terbuang = sisa x modal; omzet = laku x harga.
- Rekomendasi = rata-rata laku dari maksimal 7 laporan sebelum tanggal; min/maks = rentangnya.
- Laporan valid bila laku + sisa = masak. Satu laporan per cabang per tanggal (yang baru menggantikan).
- "Baca Laporan" memakai pembaca pola teks lokal (`parseReport`), bukan AI.
- Login mock; sesi disimpan di localStorage. Hosting perlu rewrite SPA ke index.html.
