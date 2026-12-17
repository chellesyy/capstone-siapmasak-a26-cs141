# Bukti uji alur laporan SiapMasak

**Tanggal laporan:** 16 Desember 2026. **Lingkungan:** Chrome dengan emulasi Pixel 7, frontend Vite, backend Express, PostgreSQL lokal khusus pengujian, dan FastAPI dengan model BiLSTM + CNN karakter. Akun dan isi laporan dibuat untuk pengujian.

| Langkah | Hasil yang diperiksa |
| --- | --- |
| Masuk sebagai kepala Cabang 2 dan buka Tempel Laporan | Cabang 2 terpilih dan pilihan cabang terkunci. |
| Tempel laporan Ayam Bakar (30 dimasak, 4 sisa, omzet Rp830.000, belanja Rp520.000) dan klik **Baca Laporan** | Layanan ML membaca omzet Rp830.000 dan sisa 4 porsi ke draf. |
| Koreksi omzet menjadi Rp845.732 dan sisa menjadi 5 porsi, lalu simpan | Aplikasi menampilkan konfirmasi laporan tersimpan. PostgreSQL menyimpan laporan berstatus `final` dengan omzet Rp845.732, belanja Rp520.000, 30 porsi dimasak, dan 5 porsi sisa. |
| Muat ulang halaman Tempel Laporan | Konfirmasi laporan tersimpan masih tampil di browser kepala cabang. |
| Masuk sebagai pemilik di sesi browser terpisah, lalu buka rincian Cabang 2 | Pemilik melihat omzet Rp845.732 dan menu Ayam Bakar dari laporan yang disimpan. |
| Gunakan akun kepala Cabang 2 untuk meminta rincian Cabang 3 melalui API | Backend membalas HTTP `403`. |

[Konfirmasi simpan di akun kepala cabang](bukti-uji/kepala-cabang.webp) · [Hasil laporan di akun pemilik](bukti-uji/pemilik.webp)

Uji ini mencakup jalur laporan teks di browser emulasi ponsel. Unggah foto Gemini, perangkat fisik, dan uji coba mandiri oleh PIC UMKM berada di luar sesi ini.

## Pemeriksaan paket model

Setelah ZIP lokal diekstrak ke folder sementara, pembaca laporan berhasil memproses teks contoh, delapan model kuantil LightGBM berhasil dimuat, dan classifier intent menghasilkan prediksi.

## Uji alur operasional web

Pada PostgreSQL terpisah, migrasi web berhasil dijalankan dua kali. Uji 7 hari × 4 cabang cocok dengan perhitungan manual: 70 porsi sisa, Rp700.000 biaya terbuang, dan Rp7.840.000 omzet. Filter cabang dan menu diverifikasi pada API Grafik. Pesanan rombongan menambah 14 porsi pada menu yang dipilih dan kembali ke saran awal setelah pesanan dihapus.

Di browser emulasi ponsel, kepala cabang membuka Rencana Masak dan mengirim keluhan melalui chat. Pemilik menerima keluhan di Operasional dan dapat menandainya dibaca. Percobaan akses cabang lain ditolak. Sistem menyimpan satu keluhan ketika permintaan yang sama dikirim dua kali, dan ringkasan angka tetap tersedia saat layanan AI dimatikan. Transkripsi audio dan pembuatan ringkasan Gemini juga diperiksa dengan rekaman dan angka contoh.

Melalui API yang dipakai halaman Operasional, akun pemilik menerima HTTP `200` untuk ringkasan mingguan, daftar keluhan, dan perbandingan SOP. Saat ditanya cara menangani angka laporan yang salah, Gemini dan Sahabat-AI 8B yang berjalan lokal di RTX 2050 mengutip kalimat yang sama dari draf `sop_konfirmasi_laporan.md`: “Kalau ada angka yang salah, koreksi langsung di formulir sebelum menyimpan.”
