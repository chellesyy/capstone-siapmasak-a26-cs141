# ml-api

Layanan model SiapMasak (FastAPI).

| Endpoint | Pemilik | Isi |
| --- | --- | --- |
| `POST /v1/parse` | Daniel | Teks laporan WA → JSON (model B: BiLSTM + CNN karakter, buatan tim) |
| `POST /v1/parse-foto` | Daniel | Foto buku → teks (OCR Gemini, **Side Quest**) → model tim |
| `POST /v1/forecast` | Fadilah | Saran porsi masak besok per menu (LightGBM kuantil) |
| `POST /v1/intent`, `/v1/tanya` | Reins | Menyusul minggu 3 |

## Menjalankan

```bash
cd ml-api
python -m venv .venv
.venv\Scripts\activate          # Git Bash: source .venv/Scripts/activate
pip install -r requirements.txt
copy .env.example .env          # Git Bash: cp .env.example .env
uvicorn main:app --reload --port 8000
```

Buka http://localhost:8000/docs → pilih endpoint → **Try it out** → **Execute**.

Model terlatih (`parse/model/`, `forecast/model/`) **tidak ada di GitHub**. Unduh dari Google Drive (link di README utama), atau latih ulang:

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

## Hasil pembaca laporan (Daniel)

Semua data **sintetis** dari `parse/generator.py`. "Gaya baru" = kata kunci dan pola kalimat yang tidak pernah ada di data latih.

| Model | Uji sintetis: field benar | Uji sulit (banyak salah ketik): field benar / laporan benar | Uji gaya baru: field benar / laporan benar |
| --- | --- | --- | --- |
| A: aturan | 88,5% | 62,7% / 4,0% | 44,9% / 0,0% |
| B: BiLSTM kata | 100% | 100% / 100% | 90,7% / 32,5% |
| **B: BiLSTM + CNN karakter** | **100%** | **100% / 100%** | **92,6% / 35,5%** |

Hasil yang paling jujur nanti dari `data/uji_manusia.jsonl` (laporan yang ditulis teman, lihat `docs/minta-data-uji.md`).

```bash
python -m parse.evaluasi data/uji_gaya_baru.jsonl --model bilstm --tampilkan-salah 3
```

## Hasil rencana masak (Fadilah)

Uji mundur 28 hari terakhir, data **sintetis** 150 hari × 4 cabang × 12 menu.

| Model | WAPE |
| --- | --- |
| Baseline (rata-rata 4 hari sama) | 33,3% |
| AutoETS | 30,8% |
| **LightGBM** | **30,0%** |

| Kebijakan masak | Uang terbuang | Porsi kurang | Total rugi |
| --- | --- | --- | --- |
| Kebiasaan sekarang | Rp39,7 jt | 1.639 | Rp58,1 jt |
| Saran **hemat** | Rp22,3 jt (−44%) | 2.765 | Rp49,5 jt (−15%) |
| Saran **seimbang** | Rp23,1 jt (−42%) | 2.321 | Rp48,6 jt (−16%) |

Detail: `notebooks/02_model.ipynb` dan dashboard Streamlit.

## Tes

```bash
python -m pytest -q        # 40 tes
```
