# ml-api/intent: Intent, SOP (RAG) dan Ringkasan

Bagian AI Engineer (Reins) untuk SiapMasak. Berjalan di port 8000.

## Endpoint

| Endpoint           | Fungsi                                                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| POST /v1/intent    | Klasifikasi pesan ke 5 intent: laporan, tanya_angka, tanya_sop, lapor_masalah, di_luar_topik. Skor di bawah 0.6 dijawab di_luar_topik. |
| POST /v1/tanya     | Jawab pertanyaan SOP lewat RAG (ChromaDB + Gemini), hanya dari dokumen SOP.                                                            |
| POST /v1/ringkasan | Rekap mingguan jadi satu paragraf Gemini; jika Gemini gagal, ringkasan angka.                                                          |

## Cara menjalankan

1. `python -m pip install -r requirements.txt`
2. Salin `.env.example` menjadi `.env`, lalu isi `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_EMBED_MODEL`.
3. Bangun indeks SOP sekali: `python -c "import rag; print(rag.bangun_indeks())"`
4. Jalankan: `uvicorn router:app --reload --port 8000`, lalu buka http://127.0.0.1:8000/docs

## Model

BiLSTM (TensorFlow/Keras), dilatih di Google Colab (`latih_intent.ipynb`). F1 macro uji 0.956 dengan ambang 0.6. Angka ini dihitung pada data sintetis, jadi kemungkinan lebih tinggi daripada pada chat asli. Perbandingan dengan TF-IDF + Logistic Regression ada di `hasil_model.md`. Urutan label ada di `label.json`.

## Data dan SOP

Semua 750 kalimat latihan bersifat **sintetis**. Draf SOP di folder `sop/` belum dikonfirmasi pemilik. Hasil uji 10 pertanyaan SOP ada di `uji_sop.md` (10 dari 10 sesuai).

## Keamanan

`GEMINI_API_KEY` hanya di `.env` (tidak masuk git). Jangan kirim data asli UMKM ke layanan AI tanpa izin pemilik.
