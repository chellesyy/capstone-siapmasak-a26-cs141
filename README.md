# SiapMasak · A26-CS141

SiapMasak membantu kepala cabang Pondok Ikan Bakar Khatib Sulaiman mencatat laporan harian dan membantu pemilik melihat sisa lauk, perkiraan nilai bahan terbuang, serta saran porsi masak. Sebelum ada aplikasi, kepala cabang mengirim laporan teks atau foto melalui WhatsApp dan pemilik harus membaca laporan dari beberapa cabang secara terpisah.

Di MVP web, kepala cabang menempel teks atau mengunggah foto di **Tempel Laporan**, memeriksa hasil pembacaan, lalu menyimpannya. Pemilik dapat melihat ringkasan dan grafik per cabang serta membuka **Rencana Masak**. Chat di web membantu mencari rekap dan SOP draf tim. Web tersedia di [SiapMasak di Railway](https://siapmasak-cs141.up.railway.app).

Data contoh dibuat oleh tim. Skor evaluasi dan simulasi penghematan di bawah memakai data sintetis. Dampak terhadap kegiatan usaha perlu diukur dengan data operasional yang diizinkan PIC UMKM.

## Struktur Repository
- `backend/` — REST API v1 (Node.js, Express, PostgreSQL, Jest)
- `frontend/` — aplikasi React dan Vite
- `ml/ml-api/` — FastAPI untuk pembacaan laporan, klasifikasi chat, OCR, dan prediksi
- `ml/data/`, `ml/notebooks/`, `ml/streamlit/` — dataset, analisis, dan dasbor DS

## Setup sekali di Windows

Gunakan Node.js 22, Python 3.11, dan database Supabase atau PostgreSQL yang sudah disiapkan tim. Dari root proyek di PowerShell, jalankan:

```powershell
npm ci --prefix backend
npm ci --prefix frontend
py -3.11 -m venv ml/ml-api/.venv-api
.\ml\ml-api\.venv-api\Scripts\python.exe -m pip install -r ml/ml-api/requirements.txt
foreach ($folder in @('backend', 'frontend', 'ml/ml-api')) {
    if (!(Test-Path "$folder/.env")) { Copy-Item "$folder/.env.example" "$folder/.env" }
}
```

Isi `DATABASE_URL`, `JWT_SECRET`, dan `BOT_KEY` di `backend/.env`, lalu atur `MOCK_ML=false` untuk memakai model. Di `ml/ml-api/.env`, isi `GEMINI_API_KEY` agar unggah foto berfungsi. Simpan kredensial di `.env` lokal atau variabel Railway.

## Artefak model ML

Paket model `A26-CS141-SiapMasak-Model.zip` tersedia sebagai salinan lokal. Tautan Google Drive menunggu unggahan dari akun yang disetujui tim. Untuk pengumpulan, beri akses pembaca ke `capstone@student.devacademy.id`. Ekstrak ZIP dari root repo agar isi folder `ml/` menyatu dengan struktur proyek.

SHA-256 ZIP: `18fea92186e972b65e1b6378a44fcd6132f7630862451dadb66c3a85bdd562f3`.

Tempatkan artefak pembaca laporan di `ml/ml-api/parse/model/` dan LightGBM di `ml/ml-api/forecast/model/`. Kedua direktori diabaikan Git. Artefak intent sudah ada di `ml/ml-api/intent/model_intent.keras` bersama `kosakata.json`. Petunjuk melatih ulang dan memuat model tersedia di [README ML API](ml/ml-api/README.md).

## Jalankan layanan lokal dari root proyek

Setelah setup, jalankan:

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

## Demo Rencana Masak dan Grafik

Jalankan dari root proyek setelah mengatur `backend/.env` dan menyiapkan dependensi. Tempatkan artefak LightGBM dari tim DS di `ml/ml-api/forecast/model`. Jika perlu membuat artefak baru, jalankan `python -m forecast.latih --tanpa-ets` dari folder `ml/ml-api` di virtual environment proyek. Daftar dependensi DS ada di `ml/requirements-ds.txt`.

```powershell
npm run seed:demo
```

Jalankan impor ini jika dataset bersama tim belum diisi. Impor membaca empat CSV versi tim DS di `ml/data/seed` dan menyimpan hasilnya di skema PostgreSQL `siapmasak_demo`. Tanggal laporan digeser per minggu agar hari dalam pekan tetap sama dan data demo terlihat pada periode saat ini. Menjalankan impor ulang melewati laporan demo yang sudah ada untuk cabang dan tanggal yang sama.

Halaman Rencana Masak memakai LightGBM dengan riwayat dari database yang sedang digunakan. Menu yang tidak dapat diprediksi memakai rata-rata dari maksimal tujuh laporan terakhir jika tersedia.

## Evaluasi model

| Pembaca laporan | Laporan benar pada uji sulit | Laporan benar pada uji gaya baru |
| --- | ---: | ---: |
| Aturan | 3,5% | 0,0% |
| BiLSTM kata | 99,0% | 35,0% |
| BiLSTM + CNN karakter | 100% | 27,5% |

Varian BiLSTM + CNN karakter dipakai untuk ketahanan terhadap salah ketik pada uji sulit. BiLSTM kata lebih baik pada gaya penulisan baru. Pengguna tetap perlu memeriksa hasil sebelum menyimpan laporan.

| Klasifikasi intent | F1 macro uji |
| --- | ---: |
| TF-IDF + Logistic Regression | 0,938 |
| BiLSTM dengan ambang 0,6 | 0,956 |

BiLSTM dipilih karena memperoleh F1 macro lebih tinggi pada set uji. Ambang 0,6 digunakan untuk menangani pesan dengan keyakinan rendah.

Pada uji integrasi chat web dengan BiLSTM aktif, 10 pertanyaan umum ditolak tanpa mengambil angka atau SOP: jual motor, hukum Newton, harga laptop, cara bermain bulu tangkis, rekomendasi film, jadwal badminton, puisi, presiden Jepang, luas segitiga, dan lelucon tentang kucing. Dua pertanyaan olahraga sempat diklasifikasikan sebagai pertanyaan SOP atau angka oleh model, lalu diarahkan ke jawaban di luar topik oleh validasi konteks di backend.

| Prediksi porsi | WAPE pada uji mundur 28 hari |
| --- | ---: |
| Rata-rata 4 hari dengan hari pekan yang sama | 32,24% |
| AutoETS | 28,95% |
| LightGBM (median) | 29,26% |

AutoETS mempunyai WAPE agregat terendah pada evaluasi tersimpan. Aplikasi memakai LightGBM kuantil untuk memberikan rentang porsi dan mendukung kebijakan hemat dan seimbang. Lihat [hasil evaluasi](ml/data/hasil/metrik.json) dan [notebook model](ml/notebooks/02_model.ipynb).

Sumber data dan alat yang digunakan:

- Wawancara UMKM menjadi dasar alur laporan dan asumsi operasional generator. [Kamus data](ml/data/KAMUS_DATA.md) menjelaskan asumsi, kalender, dan keterbatasan dataset. [Notebook EDA](ml/notebooks/01_eda.ipynb) mendokumentasikan analisis data.
- Dataset pembacaan laporan dan klasifikasi intent dibuat melalui [generator laporan](ml/ml-api/parse/generator.py) dan [generator intent](ml/ml-api/intent/buat_data.py). Detail pelatihan dan pengujian ada di [README ML API](ml/ml-api/README.md).
- Paket ML dan DS dicatat di [dependensi ML API](ml/ml-api/requirements.txt) dan [dependensi DS](ml/requirements-ds.txt). Gemini digunakan untuk menyalin tulisan dari foto. Model yang dilatih tim mengubah teks menjadi laporan terstruktur.

## OCR foto laporan

Isi `GEMINI_API_KEY` di `ml/ml-api/.env`, lalu jalankan ulang ML API. Endpoint `POST /v1/parse-foto` menyalin tulisan pada foto dengan Gemini dan memproses hasilnya dengan pembaca laporan SiapMasak. Endpoint dapat dicoba dari Swagger dengan foto contoh. Di halaman Tempel Laporan, pilih cabang, tanggal, dan foto JPG, PNG, atau WebP hingga 3 MB. Periksa hasil di kolom teks, lalu pilih Baca Laporan sebelum menyimpan.

## Alur operasional di web

Jalankan `npm --prefix backend run migrate:web` pada database yang dipakai. Untuk database contoh yang sudah ada, atur `SIAPMASAK_DATASET=synthetic` saat menjalankan migrasi agar tabel dibuat di skema yang sama dengan `npm run dev`.

- **Tempel Laporan** menerima teks, foto, dan rekaman MP3, WAV, OGG, atau FLAC maksimal 6 MB. Transkrip audio dari Gemini muncul di kolom teks untuk diperiksa sebelum dibaca dan disimpan.
- **Operasional** menampilkan ringkasan Senin–Minggu terakhir yang sudah selesai. Backend mengeceknya setiap jam dan saat halaman dimuat. Jika Gemini tidak tersedia, angka rekap tetap tampil. Kepala cabang mengirim keluhan melalui **Lapor masalah ke pemilik** di Chat SiapMasak. Pemilik dapat membaca dan menandai keluhan di Operasional.
- **Rencana Masak** tersedia untuk kepala cabang sesuai hak akses cabangnya. Pemilik dapat menyimpan total porsi pesanan rombongan per cabang, menu, dan tanggal. Porsi itu ditambahkan ke saran masak. Laporan historis tetap digunakan untuk estimasi permintaan reguler.
- **Grafik** mendukung filter cabang, menu, dan rentang tanggal. **Bandingkan model SOP** tersedia di Operasional. Isi `SAHABAT_AI_BASE_URL` (berakhiran `/v1`), `SAHABAT_AI_MODEL`, dan kunci bila diperlukan agar pembanding lokal dapat dipanggil. SOP yang masih draf ditampilkan sebagai kutipan dalam chat.

Untuk menjalankan Sahabat-AI bersama `npm run dev`, simpan konfigurasi `llama-server.exe` dan model GGUF di `.sahabat-ai.local.json` pada root repo. Contoh untuk Windows ketika file berada di folder `.local-sahabat-ai` di sebelah repo:

```json
{
  "executable": "../.local-sahabat-ai/llama-vulkan/llama-server.exe",
  "model": "../.local-sahabat-ai/sahabat-ai-8b-q2-k.gguf",
  "device": "Vulkan0",
  "gpuLayers": 29,
  "port": 8091
}
```

Gunakan perangkat yang muncul di `llama-server --list-devices`. Layanan lokal hanya terbuka di `127.0.0.1`. Pengaturan ini diabaikan Git. Untuk deploy, siapkan layanan Sahabat-AI terpisah yang dapat dijangkau FastAPI.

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
- **Header untuk integrasi bot:** kirim nilai `BOT_KEY` dari konfigurasi layanan melalui `x-bot-key`.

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
