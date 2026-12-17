# ml-api

Layanan model SiapMasak (FastAPI).

| Endpoint | Pemilik | Isi |
| --- | --- | --- |
| `POST /v1/parse` | Daniel | Teks laporan WA → JSON (model B: BiLSTM + CNN karakter, buatan tim) |
| `POST /v1/parse-foto` | Daniel | Foto buku → teks (OCR Gemini, **Side Quest**) → model tim |
| `POST /v1/forecast` | Fadilah | Saran porsi masak besok per menu (LightGBM kuantil) |
| `POST /v1/intent` | Reins | Maksud pesan bot (BiLSTM intent, buatan tim) + slot menu, waktu, cabang |
| `POST /v1/tanya` | Reins | Jawaban SOP: paragraf SOP paling mirip (TF-IDF, tanpa LLM) |

## Menjalankan

```bash
cd ml/ml-api
python -m venv .venv
.venv\Scripts\activate          # Git Bash: source .venv/Scripts/activate
pip install -r requirements.txt
copy .env.example .env          # Git Bash: cp .env.example .env
uvicorn main:app --reload --port 8000
```

Buka http://localhost:8000/docs → pilih endpoint → **Try it out** → **Execute**.

Folder `parse/model/` dan `forecast/model/` diabaikan Git. Cek [status tautan unduh](../../README.md#artefak-model-ml) atau latih ulang:

```bash
python -m parse.generator                      # data latih + uji (sintetis)
python -m parse.latih_bilstm                   # model B utama (~2-12 menit di CPU)
python -m parse.latih_bilstm --varian kata     # pembanding tanpa CNN karakter
python -m forecast.latih                       # butuh statsforecast (requirements-ds.txt), ~7 menit
```

## Variabel `.env`

| Variabel | Nilai | Artinya |
| --- | --- | --- |
| `PARSE_ENGINE` | `bilstm` / `aturan` / `mock` | Mesin pembaca laporan |
| `PARSE_VARIAN` | `kata_karakter` / `kata` | Varian model B |
| `FORECAST_MODE` | `hemat` / `seimbang` | Bawaan mode saran masak |
| `FORECAST_MODEL_DIR`, `FORECAST_SEED_DIR` | path | Lokasi model dan riwayat laporan (bawaan sudah benar) |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | | Untuk OCR foto (Side Quest) |
| `INTENT_ENGINE` | `model` / `mock` | Mesin intent |
| `INTENT_AMBANG` | `0.6` | Skor di bawah ini dianggap `di_luar_topik` |

## Intent dan SOP (Reins)

File di `intent/`:

| File | Isi |
| --- | --- |
| `buat_data.py`, `bagi_data.py` | Membuat 750 kalimat **sintetis** dan membaginya 70/15/15 (latih, validasi, uji) |
| `latih_intent.ipynb` | Melatih dan membandingkan model (bisa di Colab atau di laptop) |
| `model_intent.keras`, `kosakata.json` | Model terlatih dan kosakatanya |
| `model.py` | Memuat model dan menerapkan ambang 0,6 |
| `slot.py` | Mengambil menu, waktu, dan cabang dari pertanyaan `tanya_angka` |
| `sop.py`, `sop/*.md` | Mencari jawaban di dokumen SOP |

Hasil (data **sintetis**, F1 macro):

| Model | Validasi | Uji |
| --- | --- | --- |
| TF-IDF + Logistic Regression (baseline) | 0,982 | 0,938 |
| **BiLSTM (ambang 0,6)** | **0,982** | **0,956** |

`sop/contoh_sop.md` hanya **contoh buatan tim**. Ganti dengan SOP asli dari rumah makan.

## Hasil pembaca laporan (Daniel)

Semua data **sintetis** dari `parse/generator.py`. "Gaya baru" = kata kunci dan pola kalimat yang tidak pernah ada di data latih.

| Model | Uji sintetis: field / laporan benar | Uji sulit (banyak salah ketik): field / laporan benar | Uji gaya baru: field / laporan benar |
| --- | --- | --- | --- |
| A: aturan | 87,0% / 29,0% | 61,2% / 3,5% | 39,7% / 0,0% |
| B: BiLSTM kata | 99,9% / 99,0% | 99,9% / 99,0% | 91,9% / 35,0% |
| **B: BiLSTM + CNN karakter** | **100% / 99,5%** | **100% / 100%** | **89,3% / 27,5%** |

Model dilatih ulang 1 Des 2026 setelah ditambah label `LAKU` (format form "Rendang: masak 26, laku 23, sisa 3") dan menu Ayam Pop. Set uji gaya baru ikut berubah (memuat kata "laris"/"trjual" yang tidak ada di data latih), jadi angkanya tidak bisa dibandingkan langsung dengan versi sebelumnya (92,6% / 35,5%). Di gaya baru, varian tanpa CNN karakter sedikit lebih baik; dua-duanya masih lemah di gaya tulisan yang belum pernah dilihat.

Hasil yang paling jujur nanti dari `data/uji_manusia.jsonl` (laporan yang ditulis teman, lihat `docs/minta-data-uji.md`).

```bash
python -m parse.evaluasi data/uji_gaya_baru.jsonl --model bilstm --tampilkan-salah 3
```

## Hasil rencana masak (Fadilah)

Uji mundur 28 hari mulai 3 November 2026 pada data **sintetis**. Angka berikut berasal dari `ml/data/hasil/metrik.json`.

| Model | WAPE |
| --- | --- |
| Baseline (rata-rata 4 hari sama) | 32,24% |
| AutoETS | 28,95% |
| LightGBM (median) | 29,26% |

| Kebijakan masak | Uang terbuang | Porsi kurang | Total rugi |
| --- | --- | --- | --- |
| Kebiasaan sekarang | Rp39,42 jt | 1.628 | Rp57,44 jt |
| Saran **hemat** | Rp20,36 jt | 2.992 | Rp49,23 jt |
| Saran **seimbang** | Rp21,11 jt | 2.453 | Rp48,07 jt |

AutoETS mencapai WAPE agregat terendah pada evaluasi ini. Aplikasi memakai LightGBM kuantil untuk rentang porsi dan dua kebijakan masak. Nilai rupiah di tabel merupakan hasil simulasi. Lihat [notebook model](../notebooks/02_model.ipynb) dan dasbor Streamlit.

## Tes

```bash
python -m pytest -q        # 40 tes
```
