"""Membuat notebooks/01_eda.ipynb dan 02_model.ipynb lalu menjalankannya.

    python notebooks/buat_notebook.py        (dari folder siapmasak, venv .venv-ds)
"""
from pathlib import Path

import nbformat as nbf
from nbconvert.preprocessors import ExecutePreprocessor

FOLDER = Path(__file__).parent
M, C = nbf.v4.new_markdown_cell, nbf.v4.new_code_cell

AWAL = C("""import sys, json
from pathlib import Path
import pandas as pd, numpy as np, matplotlib.pyplot as plt
AKAR = Path.cwd().parent
sys.path.insert(0, str(AKAR / 'ml-api'))
plt.rcParams.update({'figure.figsize': (9, 4), 'axes.spines.top': False, 'axes.spines.right': False})
HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
MERAH, BIRU, ABU = '#d1495b', '#2e86ab', '#8d99ae'""")

eda = [
    M("""# 01 · Analisis data laporan harian (EDA)

> **DATA SINTETIS.** Semua angka di notebook ini dibuat oleh `data/generator_sintetis.py`, bukan data asli
> Pondok Ikan Bakar Khatib Sulaiman. Polanya dirancang dari hasil wawancara (lauk dimasak di depan,
> sisa tidak dicatat, laporan dikirim lewat WA setiap malam).

Pertanyaan yang dijawab:
1. Menu apa yang paling banyak membuang uang?
2. Hari apa sisa paling banyak, hari apa paling sering habis duluan?
3. Cabang mana yang paling boros?
4. Apakah gajian dan hujan berpengaruh?"""),
    AWAL,
    C("""laporan = pd.read_csv(AKAR / 'data/seed/laporan.csv', parse_dates=['tanggal'])
item = pd.read_csv(AKAR / 'data/seed/laporan_item.csv')
menu = pd.read_csv(AKAR / 'data/seed/menu.csv')
cuaca = pd.read_csv(AKAR / 'data/evaluasi/cuaca.csv', parse_dates=['tanggal'])
df = (item.merge(laporan, left_on='laporan_id', right_on='id')
          .merge(menu, left_on='menu_id', right_on='id', suffixes=('', '_menu'))
          .merge(cuaca, on='tanggal'))
df['terjual'] = df['dimasak'] - df['sisa']
df['habis'] = df['jam_habis'].notna()
df['uang_terbuang'] = (df['sisa'] * df['modal_per_porsi']).where(~df['boleh_dijual_besok'], 0)
df['hari'] = df['tanggal'].dt.dayofweek
print(f"{laporan['tanggal'].min().date()} s/d {laporan['tanggal'].max().date()} | {len(laporan)} laporan | {len(item)} baris menu")
df[['tanggal', 'cabang_id', 'nama', 'dimasak', 'sisa', 'jam_habis', 'uang_terbuang']].head()"""),
    C("""print('Nilai kosong per kolom:'); print(df[['dimasak', 'sisa', 'jam_habis']].isna().sum())
print('\\nSisa lebih besar dari dimasak (harus 0):', int((df['sisa'] > df['dimasak']).sum()))
df[['dimasak', 'sisa', 'terjual']].describe().round(1)"""),
    M("## 1. Menu yang paling banyak membuang uang"),
    C("""per_menu = df.groupby('nama')['uang_terbuang'].sum().sort_values()
ax = per_menu.plot.barh(color=MERAH); ax.set_xlabel('Rp'); ax.set_ylabel('')
ax.set_title('Uang terbuang per menu, semua cabang (data sintetis)'); plt.show()
(per_menu.sort_values(ascending=False) / per_menu.sum()).head(5).round(3)"""),
    M("## 2. Pola per hari dalam seminggu"),
    C("""ph = df.groupby('hari').agg(sisa=('sisa', 'mean'), habis=('habis', 'mean'))
fig, ax = plt.subplots(1, 2, figsize=(11, 4))
ax[0].bar(HARI, ph['sisa'], color=MERAH); ax[0].set_title('Rata-rata porsi sisa per menu')
ax[1].bar(HARI, ph['habis'] * 100, color=BIRU); ax[1].set_title('% menu yang habis duluan')
fig.suptitle('Porsi masak yang sama setiap hari: sisa di hari biasa, habis di akhir pekan (data sintetis)'); plt.show()"""),
    M("""**Temuan:** kebiasaan memasak jumlah yang sama setiap hari tidak cocok dengan permintaan yang naik turun.
Hari biasa banyak sisa, akhir pekan sering kehabisan. Inilah alasan rencana masak perlu berbeda tiap hari."""),
    M("## 3. Perbandingan cabang"),
    C("""pc = df.groupby('cabang_id')[['uang_terbuang']].sum().join(laporan.groupby('cabang_id')['omzet'].sum())
pc['terbuang_per_omzet_%'] = (pc['uang_terbuang'] / pc['omzet'] * 100).round(2)
pc"""),
    M("## 4. Efek gajian dan hujan"),
    C("""harian = df.groupby(['tanggal', 'hujan'], as_index=False)['terjual'].sum()
harian['gajian'] = harian['tanggal'].dt.day.map(lambda d: d <= 5 or d >= 26)
print(harian.groupby('gajian')['terjual'].mean().round(0).rename({True: 'awal/akhir bulan', False: 'tengah bulan'}))
print(harian.groupby('hujan')['terjual'].mean().round(0).rename({True: 'hujan', False: 'tidak hujan'}))"""),
    M("""## Kesimpulan EDA
1. Uang terbuang terkumpul di beberapa lauk utama; fokus rencana masak di sana dulu.
2. Pola mingguan kuat → fitur **hari** wajib ada di model.
3. Awal/akhir bulan lebih ramai → fitur **gajian**.
4. Hujan menurunkan penjualan, tapi cuaca besok belum diketahui saat laporan malam, jadi **tidak** dipakai sebagai fitur.
5. Saat lauk habis duluan, angka *terjual* lebih kecil dari permintaan sebenarnya → perlu koreksi memakai **jam habis**."""),
]

model = [
    M("""# 02 · Model rencana masak

> **DATA SINTETIS.** Hasil di sini hanya membuktikan metodenya bekerja. Angka asli baru bisa diukur
> setelah rumah makan mengirim laporan selama minimal 4 minggu.

Langkah: (1) koreksi permintaan memakai jam habis, (2) bandingkan 3 model dengan uji mundur 28 hari,
(3) ubah prediksi jadi saran porsi memakai untung-rugi tiap menu, (4) simulasikan uang terbuang."""),
    AWAL,
    C("""from forecast.inti import muat_data, kuantil_menu, perkiraan_permintaan, JAM_BUKA, JAM_TUTUP
df, menu = muat_data(AKAR / 'data/seed')
asli = pd.read_csv(AKAR / 'data/evaluasi/permintaan_asli.csv', parse_dates=['tanggal'])
d = df.merge(asli, on=['tanggal', 'cabang_id', 'menu_id'])
h = d[d['habis']]
print(f'Baris yang habis duluan: {len(h)} dari {len(d)}')
print('Selisih ke permintaan asli kalau pakai angka terjual :', round((h.permintaan - h.terjual).abs().sum() / h.permintaan.sum(), 3))
print('Selisih setelah dikoreksi jam habis                   :', round((h.permintaan - h.permintaan_est).abs().sum() / h.permintaan.sum(), 3))"""),
    M("""## Untung-rugi tiap menu → kuantil saran
Masak terlalu sedikit → untung hilang (`harga - modal`). Masak terlalu banyak → modal terbuang.
Kuantil terbaik = rugi kehabisan ÷ (rugi kehabisan + rugi sisa) → **mode seimbang**. Menu yang boleh dijual besok
(rendang, dendeng) rugi sisanya kecil, jadi boleh dimasak lebih berani. **Mode hemat** memakai angka yang sama tetapi
paling tinggi median (0,5), sesuai tujuan utama: mengurangi bahan baku terbuang."""),
    C("""q = pd.DataFrame({m: kuantil_menu(menu, m) for m in ('seimbang', 'hemat')})
menu.set_index('id')[['nama', 'harga_jual', 'modal_per_porsi', 'boleh_dijual_besok']].join(q)"""),
    M("## Hasil uji mundur (dari `python -m forecast.latih`)"),
    C("""metrik = json.loads((AKAR / 'data/hasil/metrik.json').read_text())
pd.DataFrame(metrik['wape']).style.format({c: '{:.1%}' for c in ['wape', 'wape_boleh_besok', 'wape_tidak_boleh_besok']})"""),
    C("""bt = pd.read_csv(AKAR / 'data/hasil/backtest.csv', parse_dates=['tanggal'])
b = bt[(bt.cabang_id == 1) & (bt.menu_id == 'gulai_ikan')]
fig, ax = plt.subplots(figsize=(10, 4))
ax.fill_between(b.tanggal, b.pred_q20, b.pred_q90, color=BIRU, alpha=.15, label='rentang q20-q90')
ax.plot(b.tanggal, b.permintaan, color='black', label='permintaan asli')
ax.plot(b.tanggal, b.pred_lgbm, color=BIRU, label='LightGBM (median)')
ax.plot(b.tanggal, b.dimasak, color=MERAH, ls='--', label='dimasak (kebiasaan)')
ax.set_title('Gulai ikan, Cabang 1, 28 hari uji (data sintetis)'); ax.legend(ncol=4, fontsize=8); plt.show()"""),
    M("## Simulasi: kalau dapur mengikuti saran"),
    C("""sim = pd.DataFrame(metrik['simulasi']).set_index('kebijakan')
display(sim)
awal = sim.iloc[0]
for nama in ['Saran SiapMasak (hemat)', 'Saran SiapMasak (seimbang)']:
    s = sim.loc[nama]
    print(f"{nama}: uang terbuang {s.uang_terbuang / awal.uang_terbuang - 1:+.0%}, "
          f"porsi kurang {awal.porsi_kurang:,} -> {s.porsi_kurang:,}, total rugi {s.total_rugi / awal.total_rugi - 1:+.0%}")"""),
    C("""ax = sim[['uang_terbuang', 'untung_hilang']].plot.bar(stacked=True, color=[MERAH, ABU], rot=0)
ax.set_ylabel('Rp'); ax.set_xlabel(''); ax.set_title('Rugi selama 28 hari uji (data sintetis)')
ax.tick_params(axis='x', labelsize=8); plt.setp(ax.get_xticklabels(), rotation=15, ha='right'); plt.show()"""),
    M("""**Bacaan:** kedua mode saran menurunkan uang terbuang jauh di bawah kebiasaan sekarang. Harganya, lauk lebih
sering habis duluan (porsi kurang naik). Karena itu pemilik yang memilih mode, dan dapur tetap boleh menambah porsi
kalau ada pesanan khusus."""),
    M("""## Keterbatasan
- Data sintetis: polanya dari asumsi tim, bukan dari laporan asli. Model harus dilatih ulang dengan data asli.
- Koreksi jam habis menganggap pembeli datang merata sepanjang jam buka; kenyataannya ramai di jam makan.
- Jam buka (10.00–22.00) masih asumsi; perlu dikonfirmasi ke pemilik.
- Saran tidak memperhitungkan acara khusus (pesanan nasi kotak, libur panjang)."""),
]


def tulis_dan_jalankan(nama, sel):
    nb = nbf.v4.new_notebook(cells=sel, metadata={"kernelspec": {"name": "python3", "display_name": "Python 3"}})
    ExecutePreprocessor(timeout=600, kernel_name="python3").preprocess(nb, {"metadata": {"path": str(FOLDER)}})
    nbf.write(nb, FOLDER / nama)
    print("ok", nama)


if __name__ == "__main__":
    tulis_dan_jalankan("01_eda.ipynb", eda)
    tulis_dan_jalankan("02_model.ipynb", model)
