# Checklist final SiapMasak · A26-CS141

Acuan audit: *Asah 2026 - Capstone Playbook (1).pdf*, halaman 12–19, 24–26, 30–35, dan 41–46. Daftar ini mencatat bukti yang tersedia di proyek dan pekerjaan yang masih terbuka. Dokumen yang disimpan atau dikumpulkan di luar repo perlu dicek oleh tim.

## Main Quest dan bukti teknis

| Bagian | Bukti di proyek | Yang perlu diselesaikan |
| --- | --- | --- |
| Full-stack | React, Express, PostgreSQL, akun pemilik dan kepala cabang, Tempel Laporan, Grafik dan Rencana Masak. Aplikasi punya URL Railway. [Uji laporan teks](bukti-uji-laporan.md) lulus pada Chrome emulasi Pixel 7 dengan database uji. | Coba di perangkat fisik, uji unggah foto dan alur penanganan gangguan, serta dokumentasikan uji mandiri PIC UMKM. |
| Gen AI | Tim melatih BiLSTM + CNN karakter untuk pembaca laporan dan BiLSTM untuk intent. FastAPI melayani model ke backend. Gemini menyalin tulisan pada foto. README mencatat perbandingan dan alasan pemilihan model. | Tambahkan tautan unduh model. Uji pembacaan laporan yang ditulis manusia dan cek kelas intent pada pertanyaan baru. Status SOP tim masih draf dan perlu persetujuan PIC sebelum dipakai sebagai pedoman operasional. |
| Data Science | [Kamus data](../ml/data/KAMUS_DATA.md), [EDA](../ml/notebooks/01_eda.ipynb), [uji mundur](../ml/notebooks/02_model.ipynb), [hasil evaluasi](../ml/data/hasil/metrik.json), Grafik dan Rencana Masak. | Ringkas pertanyaan bisnis, hasil pengecekan kualitas, pembersihan dan temuan dalam Project Brief. Terangkan bahwa WAPE serta simulasi rupiah berasal dari data sintetis. Verifikasi penerapan hasil saat data operasional yang diizinkan tersedia. |

- [ ] Unggah ZIP dari akun Google Drive yang disetujui tim, beri akses pembaca ke `capstone@student.devacademy.id`, lalu cantumkan tautannya di README. Paket lokal sudah terverifikasi.
- [x] Ekstrak ZIP ke folder terpisah dan verifikasi pembaca laporan, delapan model LightGBM, dan classifier intent dapat dimuat. Lihat [catatan uji](bukti-uji-laporan.md#pemeriksaan-paket-model).
- [x] Uji Gemini dan Sahabat-AI lokal melalui API halaman Operasional. Keduanya berhasil mengutip draf SOP konfirmasi laporan. Lihat [catatan uji](bukti-uji-laporan.md#uji-alur-operasional-web).
- [ ] Catat perubahan dari Project Plan di Project Brief. Laporan teks, foto, dan rekaman masuk lewat Tempel Laporan. Kepala cabang membuka Rencana Masak dan mengirim keluhan lewat web. Pemilik membaca keluhan dan ringkasan mingguan di Operasional. Ringkasan memakai Gemini dengan cadangan angka. Pengiriman melalui WhatsApp dikeluarkan dari lingkup versi web.
- [ ] Selaraskan dokumentasi `/api/v1/rencana` dengan alur web. Rencana Masak pada web memakai `/api/v1/recommendations` dengan riwayat dari database. Endpoint `/api/v1/rencana` memanggil forecast tanpa menyertakan riwayat itu sehingga bergantung pada CSV bawaan yang dapat kedaluwarsa. Gunakan endpoint yang dipakai web dalam demo.
- [ ] Cek persetujuan PIC untuk penggunaan data dan aset UMKM, termasuk logo bila itu milik usaha. Periksa file dan tangkapan layar agar kredensial serta informasi pribadi tidak ikut dibagikan.

## Final Deliverables

**Tenggat di Playbook: 20 Desember 2026 pukul 23.59 WIB.** Status pengumpulan belum diverifikasi.

- [ ] Project Brief sesuai template resmi, `[Asah 2026] Project Brief - A26-CS141.pdf`, maksimal 10 MB. Sertakan bukti pengujian, batasan, perubahan ruang lingkup, dan tanggapan terhadap catatan asesor Project Plan jika ada.
- [ ] Slide PPTX atau PDF, maksimal 10 MB. Isi latar belakang, masalah UMKM, hasil produk, demonstrasi, dan dokumentasi. Tambahkan pembanding atau strategi penerapan jika relevan.
- [ ] Video presentasi YouTube maksimal 10 menit. Semua anggota tampil dan menjelaskan bagiannya. Tunjukkan input, proses, dan hasil satu alur aplikasi.
- [ ] ZIP GitHub. Playbook mencantumkan ukuran 100–200 MB. Periksa batas di formulir sebelum pengumpulan. ZIP perlu menyertakan kode aplikasi dan pelatihan, template `.env`, daftar dependensi, konfigurasi, dan README berisi setup, cara menjalankan, serta tautan unduh model.
- [ ] Panduan penggunaan PDF maksimal 10 MB atau video tutorial maksimal 100 MB. Panduan ditujukan ke pemilik dan kepala cabang. Tunjukkan cara login, mengirim laporan teks/foto, membaca grafik dan rencana, serta meminta bantuan melalui chat.
- [ ] Konfirmasi lembar Use Case hasil wawancara dengan PIC dan simpan rujukannya untuk Project Brief. Cek dokumen final yang mungkin sudah dikerjakan tim di luar repo.
- [ ] Setiap anggota mengisi 360 Feedback dalam periode 18–21 Desember 2026 sampai pukul 23.59 WIB.

## Demo bersama UMKM

- [ ] Cek jalur tim. Untuk **UMKM Mandiri**, periode demo dan Final Survey adalah 24–31 Desember 2026, dengan pelaporan maksimal 2 Januari 2027. Demo dapat lebih awal dengan persetujuan PIC, sementara periode survei tetap. Untuk **Pool Dicoding**, ikuti jadwal Tim Asah dan laporkan demo maksimal H+2.
- [ ] Siapkan akun uji, contoh laporan yang aman ditampilkan, URL aplikasi, dan rekaman cadangan. Kirim tautan Final Survey beserta ID tim dan nama aplikasi ke PIC sebelum demo. PIC mencoba fitur secara mandiri dan mengisi survei sendiri setelah uji coba.
- [ ] Dengan izin PIC, dokumentasikan dua kejadian pada gambar terpisah. Satu gambar menunjukkan tim mendemonstrasikan aplikasi kepada PIC. Satu lagi menunjukkan PIC mencoba aplikasi secara mandiri. Maksimal 10 MB per gambar. Catat umpan balik, hasil uji, dan tindak lanjut untuk Formulir Pelaporan Demo.

Video presentasi tim untuk pengumpulan dan sesi demo dengan PIC merupakan dua kegiatan yang sama-sama diminta Playbook.
