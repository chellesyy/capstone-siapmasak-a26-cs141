# SiapMasak

Laporan harian dan stok antar cabang untuk mengurangi bahan baku terbuang di Pondok Ikan Bakar Khatib Sulaiman, Padang.
Capstone Asah 2026, tim A26-CS141.

Pelapor cabang mengirim laporan harian lewat WhatsApp (teks atau foto buku). Model buatan tim membacanya menjadi tabel, data semua cabang terkumpul di satu database, pemilik melihat rekap dan **uang terbuang** di web, dan dapur mendapat **saran porsi masak** untuk besok.

> Semua data di repo ini adalah **data sintetis** buatan tim untuk pengembangan dan uji coba, bukan data asli rumah makan.

## Anggota tim

| Nama | Peran | Bagian |
| --- | --- | --- |
| Daniel Riky Warouw | AI Engineer | Model pembaca laporan (`ml-api/parse`) |
| Reins | AI Engineer | Intent + jawaban SOP (`ml-api/intent`) |
| Fadilah | Data Scientist | Data, analisis, rencana masak, Streamlit |
| Angela / Chelsea / Nadia | Full-Stack | `backend/`, `frontend/`, `wa-bot/` |

## Struktur folder `ml/`

Semua perintah di bawah dijalankan dari dalam folder `ml/` (`cd ml`).

| Folder | Isi |
| --- | --- |
| `docs/` | Kontrak API, skema database, panduan |
| `ml-api/` | FastAPI: `/v1/parse`, `/v1/parse-foto`, `/v1/forecast` (dan intent menyusul) |
| `data/` | Generator data sintetis, CSV seed untuk database, hasil uji |
| `notebooks/` | `01_eda.ipynb`, `02_model.ipynb` |
| `streamlit/` | Dashboard analisis (4 halaman) |

Bagian Full-Stack ada di `../backend/` dan `../frontend/`.

## Cara setup environment (.env)

Setiap folder punya `.env.example`. Salin menjadi `.env` lalu isi. File `.env` tidak boleh di-push.
Daftar lengkap variabel ada di `docs/kontrak-api.md`.

## Link model ML (Google Drive)

(isi link folder Google Drive yang dibagikan ke capstone@student.devacademy.id)

Isi: `ml-api/parse/model/` (BiLSTM) dan `ml-api/forecast/model/` (LightGBM kuantil).

## Cara menjalankan

### Data dan analisis (Fadilah)

```bash
cd ml
python -m venv .venv-ds && .venv-ds\Scripts\activate
pip install -r requirements-ds.txt
python data/generator_sintetis.py          # data/seed/*.csv
cd ml-api && python -m forecast.latih && cd ..
python notebooks/buat_notebook.py          # membuat dan menjalankan notebook
streamlit run streamlit/app.py
```

### ml-api

Lihat `ml-api/README.md`.

### backend, frontend

Lihat README di `../backend/` dan `../frontend/`.
