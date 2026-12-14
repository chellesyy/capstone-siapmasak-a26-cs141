# Kamus Data SiapMasak (DATA DUMMY, 1 tahun)

> **DATA DUMMY / SINTETIS, bukan data asli rumah makan.** Dibuat oleh `data/generator_sintetis.py`
> untuk 4 cabang × 12 menu × 365 hari (1 Des 2025 s/d 30 Nov 2026). Rentang 1 tahun dipakai sesuai
> masukan mentoring 9 Des 2026, supaya pola tahunan (Ramadan, hari raya, musim hujan) ikut tergambar.
> Semua laporan diberi `is_sintetis = true`. Ganti dengan data asli begitu pemilik bisa memberikannya.

Cara membuat ulang (dari folder `ml`):

```bash
python data/generator_sintetis.py                     # 365 hari, seed 42
python data/generator_sintetis.py --tanpa-kalender    # tanpa pola tahunan, untuk pembanding
```

## `seed/` (masuk database, format sesuai kontrak tim)

### `menu.csv` (12 baris)
| Kolom | Tipe | Arti |
|---|---|---|
| `id` | teks | Kode menu, sama dengan `ml-api/parse/menu.py` (contoh `rendang`) |
| `nama` | teks | Nama menu yang tampil di aplikasi |
| `harga_jual` | angka (Rp) | Harga jual per porsi (CONTOH, belum dari pemilik) |
| `modal_per_porsi` | angka (Rp) | Modal bahan per porsi (CONTOH) |
| `boleh_dijual_besok` | true/false | `true` kalau sisa masih bisa dijual besok (rendang, dendeng balado) |

### `cabang.csv` (4 baris)
| Kolom | Tipe | Arti |
|---|---|---|
| `id` | angka | Nomor cabang 1-4 |
| `nama` | teks | Nama cabang |
| `jenis` | teks | `kota` atau `kampung` (cabang 4, hari pasar hari Kamis) |
| `no_wa_pelapor` | teks | Nomor WhatsApp pelapor, dikosongkan di data dummy |

### `laporan.csv` (1.460 baris = 4 cabang × 365 hari)
| Kolom | Tipe | Arti |
|---|---|---|
| `id` | angka | Nomor laporan, unik |
| `cabang_id` | angka | Mengacu ke `cabang.id` |
| `tanggal` | tanggal | Tanggal laporan (YYYY-MM-DD). Satu laporan per cabang per hari |
| `omzet` | angka (Rp) | Pendapatan hari itu (lauk + nasi, minum, dll) |
| `belanja` | angka (Rp) | Belanja bahan hari itu |
| `sumber` | teks | Asal laporan, di data dummy selalu `wa` |
| `teks_asli` | teks | Teks laporan WA asli, dikosongkan di data dummy |
| `status` | teks | `final` (sudah dikonfirmasi) |
| `is_sintetis` | true/false | Selalu `true` di data dummy |

### `laporan_item.csv` (17.520 baris = 1.460 laporan × 12 menu)
| Kolom | Tipe | Arti |
|---|---|---|
| `laporan_id` | angka | Mengacu ke `laporan.id` |
| `menu_id` | teks | Mengacu ke `menu.id` |
| `dimasak` | angka | Porsi yang dimasak hari itu |
| `sisa` | angka | Porsi sisa saat tutup. `terjual = dimasak - sisa` |
| `jam_habis` | jam (HH:MM) / kosong | Jam lauk habis. Kosong kalau tidak habis |

## `evaluasi/` (hanya untuk analisis, TIDAK masuk database)

| File | Kolom | Arti |
|---|---|---|
| `permintaan_asli.csv` | `tanggal, cabang_id, menu_id, permintaan` | Jumlah pembeli yang sebenarnya ingin membeli. Di dunia nyata tidak tercatat; dipakai sebagai kunci jawaban saat menguji model |
| `cuaca.csv` | `tanggal, hujan` | Hari hujan (berlaku semua cabang) |
| `kalender.csv` | `tanggal, hujan, acara` | `acara`: `ramadan`, `hari_raya`, `libur_nasional`, atau kosong |

## Rumus dan asumsi penting

- **Uang terbuang** = `sisa × modal_per_porsi`, hanya untuk menu dengan `boleh_dijual_besok = false`.
- **Kebiasaan sekarang**: dapur memasak porsi hampir tetap (≈ rata-rata + 20%), sesuai wawancara pemilik.
  Saat Ramadan dan hari raya, dapur ikut mengurangi masak karena tanggalnya sudah diketahui.
- **Efek kalender (ASUMSI tim, belum diukur dari data asli):** Ramadan ×0,75 (kota) / ×0,80 (kampung) dengan
  pembeli menumpuk jam 16-19; Idul Fitri ×0,35-0,40; cuti bersama ×0,60-0,85; Idul Adha ×0,60; libur nasional
  ×0,85 (kota) / ×1,10 (kampung); peluang hujan 8% (kemarau) sampai 32% (Desember), hari hujan ×0,75.
- Tanggal Ramadan dan hari raya mengikuti kalender resmi pemerintah 2026 (SKB 3 Menteri / Kemenag).

## Keterbatasan

- Pola dibuat oleh tim sendiri, jadi model bisa saja hanya "menemukan kembali" pola buatan kami.
  Skor model di data dummy **tidak menjamin** hasil yang sama di data asli.
- Harga, modal, porsi dasar, dan besar efek kalender adalah contoh. Perlu dikonfirmasi ke pemilik.
- Data asli minimal 4 minggu per cabang dibutuhkan sebelum hasil rencana masak bisa dipercaya.
