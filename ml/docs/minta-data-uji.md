# Minta data uji ke 3 teman

Kirim ke 3 anggota tim yang **tidak** ikut membuat generator (misalnya Fadilah, Chelsea, Nadia). Jangan tunjukkan contoh dari generator supaya gaya tulisannya asli.

## Pesan untuk dikirim

```text
Halo, aku butuh bantuan 15 menit buat data uji model pembaca laporan.

Bayangkan kamu bapak-bapak pegawai cabang rumah makan Padang yang tiap malam
lapor ke pemilik lewat WA. Tolong tulis 20 laporan harian yang BEDA-BEDA, gaya
bebas, boleh singkat dan salah ketik, seperti orang ngetik cepat di HP.

Isinya kira-kira:
- omzet hari itu dan uang belanja (boleh tidak ditulis)
- tiap lauk: dimasak berapa, sisa berapa, atau habis jam berapa
- kadang ada kiriman bahan dari induk (misal ikan 10 kg)

Lauk yang ada: rendang, gulai ikan, gulai ayam, gulai tunjang, ayam bakar,
ayam goreng, ikan bakar, ikan goreng, dendeng balado, telur balado,
perkedel, gulai nangka.

Kirim dalam satu file .txt, pisahkan tiap laporan dengan baris berisi ---
Makasih!
```

## Setelah terkumpul (Daniel)

1. Gabungkan semua ke `ml-api/data/pesan_uji.txt` (tiap pesan dipisah baris `---`).
2. `python -m parse.alat_label template data/pesan_uji.txt data/uji_manusia_label.csv`
3. Buka CSV di Excel. Label awal sudah diisi model A; betulkan yang salah. Label: `O`, `B-MENU`/`I-MENU`, `B-DIMASAK`, `B-SISA`, `B-JAM`, `B-OMZET`/`I-OMZET`, `B-BELANJA`/`I-BELANJA`, `B-BAHAN`, `B-JUMLAH`, `B-SATUAN`.
4. `python -m parse.alat_label jsonl data/pesan_uji.txt data/uji_manusia_label.csv data/uji_manusia.jsonl`
5. `python -m parse.evaluasi data/uji_manusia.jsonl --tampilkan-salah 5`

Data ini **hanya untuk uji**, tidak boleh dipakai melatih model.
