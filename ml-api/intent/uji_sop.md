# Hasil Uji SOP (RAG)

Model: gemini-3.5-flash-lite | JARAK_MAKS: 0.5 | Data SOP: draf, belum dikonfirmasi pemilik

| No  | Pertanyaan                  | Hasil                                                                 | Penilaian                                     |
| --- | --------------------------- | --------------------------------------------------------------------- | --------------------------------------------- |
| 1   | Gulai boleh dijual besok?   | Tidak boleh, sisa dicatat lalu dibuang                                | ✅                                            |
| 2   | Rendang boleh dijual besok? | Boleh                                                                 | ✅                                            |
| 3   | Cara melapor stok?          | Dicatat di laporan harian sebagai sisa tiap menu, serta kiriman induk | ✅ Benar (setelah prompt diperbaiki)          |
| 4   | Isi laporan                 | Cabang, omzet, belanja, dimasak, sisa, jam habis                      | ✅                                            |
| 5   | Laporan salah               | Balas EDIT, kirim ulang                                               | ✅                                            |
| 6   | Kiriman induk               | Dicatat di laporan harian                                             | ✅                                            |
| 7   | Kompor rusak                | "Kirim ke bot lewat WhatsApp seperti pesan biasa"                     | ⚠️ Benar tapi kurang jelas                    |
| 8   | Sisa gulai                  | Tidak boleh dijual besok, dicatat lalu dibuang                        | ✅                                            |
| 9   | Rendang tahan berapa hari   | "Belum ada di SOP"                                                    | ✅ Ditolak sopan (SOP memang belum memuatnya) |
| 10  | Harga rendang               | "Belum ada di SOP"                                                    | ✅ Ditolak sopan                              |

Hasil uji kedua: 10 dari 10 sesuai harapan.

## Catatan

- Uji pertama: soal 3 gagal (ditolak). Penyebab: kata "stok" tidak ada di SOP. Perbaikan: prompt `rag.py` diberi instruksi menganggap kata berdekatan sebagai topik yang sama, selama dokumen membahasnya. Uji kedua: 10 dari 10 sesuai.
- Soal 8: Gemini menambah frasa "tidak disimpan untuk dijual kembali", sejalan dengan SOP tapi bukan kutipan.
- Jarak terdekat soal di luar SOP (0.247) tumpang tindih dengan soal valid (0.12 sampai 0.32), jadi `JARAK_MAKS` hanya jaring pengaman kasar. Penolakan utama datang dari instruksi di prompt Gemini.
- Semua SOP masih draf dan perlu dikonfirmasi pemilik.
