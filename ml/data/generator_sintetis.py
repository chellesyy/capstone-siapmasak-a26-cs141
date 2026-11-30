"""Generator DATA SINTETIS laporan harian 4 cabang (bagian Fadilah / DS).

SEMUA angka di sini buatan, bukan data asli rumah makan. Setiap baris diberi
is_sintetis = true dan setiap grafik wajib berlabel "data sintetis".

Ide: buat dulu PERMINTAAN pembeli (yang di dunia nyata tidak pernah tercatat),
lalu tiru kebiasaan sekarang: masak jumlah yang hampir sama setiap hari.
Akibatnya hari biasa banyak sisa, akhir pekan cepat habis. Itulah masalah yang
mau diselesaikan rencana masak.

Jalankan dari folder siapmasak:
    python data/generator_sintetis.py
    python data/generator_sintetis.py --hari 150 --sampai 2026-11-29 --seed 42
"""
import argparse
import datetime as dt
from pathlib import Path

import numpy as np
import pandas as pd

FOLDER = Path(__file__).parent

# menu_id harus sama dengan ml-api/parse/menu.py dan tabel `menu`.
# Harga dan modal = CONTOH, ganti dengan angka dari pemilik kalau sudah ada.
MENU = pd.DataFrame([
    # id,               nama,             harga, modal, boleh_besok, porsi/hari cabang 1
    ("rendang",         "Rendang",        25000, 14000, True,  24),
    ("gulai_ikan",      "Gulai Ikan",     22000, 11000, False, 18),
    ("gulai_ayam",      "Gulai Ayam",     20000, 10000, False, 16),
    ("gulai_tunjang",   "Gulai Tunjang",  25000, 13000, False, 10),
    ("ayam_bakar",      "Ayam Bakar",     22000, 11000, False, 22),
    ("ayam_goreng",     "Ayam Goreng",    20000, 10000, False, 20),
    ("ikan_bakar",      "Ikan Bakar",     28000, 15000, False, 26),
    ("ikan_goreng",     "Ikan Goreng",    25000, 13000, False, 14),
    ("dendeng_balado",  "Dendeng Balado", 28000, 16000, True,  9),
    ("telur_balado",    "Telur Balado",   8000,  3500,  False, 20),
    ("perkedel",        "Perkedel",       4000,  1500,  False, 25),
    ("gulai_nangka",    "Gulai Nangka",   6000,  2500,  False, 22),
], columns=["id", "nama", "harga_jual", "modal_per_porsi", "boleh_dijual_besok", "porsi_dasar"])

CABANG = pd.DataFrame([
    (1, "Cabang 1", "kota", 1.00),
    (2, "Cabang 2", "kota", 0.85),
    (3, "Cabang 3", "kota", 0.75),
    (4, "Cabang 4", "kampung", 0.45),
], columns=["id", "nama", "jenis", "skala"])

EFEK_HARI_KOTA = [0.85, 0.85, 0.90, 0.90, 1.05, 1.30, 1.35]      # Senin..Minggu
EFEK_HARI_KAMPUNG = [0.90, 0.90, 0.95, 1.30, 1.00, 1.15, 1.10]   # Kamis = hari pasar (asumsi)
JAM_BUKA, JAM_TUTUP = 10, 22
# bagian pembeli yang datang tiap jam 10..21 (ramai siang dan malam), jumlahnya 1.0
POLA_JAM = np.array([0.04, 0.10, 0.16, 0.14, 0.07, 0.05, 0.05, 0.08, 0.12, 0.11, 0.06, 0.02])
KUMULATIF = np.concatenate([[0.0], np.cumsum(POLA_JAM)])


def jam_habis_dari(bagian_terlayani: float) -> str:
    """Jam saat lauk habis, kalau hanya `bagian_terlayani` (0-1) pembeli yang kebagian."""
    jam = JAM_BUKA + float(np.interp(bagian_terlayani, KUMULATIF, np.arange(len(KUMULATIF))))
    jam = round(jam * 4) / 4
    return f"{int(jam):02d}:{int(round((jam % 1) * 60)):02d}"


def buat(hari: int, sampai: dt.date, seed: int):
    rng = np.random.default_rng(seed)
    tanggal = pd.date_range(end=pd.Timestamp(sampai), periods=hari, freq="D")
    hujan = rng.random(len(tanggal)) < 0.18                    # hari hujan, berlaku di semua cabang
    tren = np.linspace(0.97, 1.03, len(tanggal))               # sedikit naik pelan-pelan

    # kebiasaan sekarang: porsi masak TETAP per cabang-menu, dilebihkan ~20% dari rata-rata.
    # Dasar: wawancara pemilik (lauk sering bersisa, tidak ada catatan sisa) -> dapur cenderung masak berlebih.
    kebiasaan = {(c.id, m.id): max(3, round(m.porsi_dasar * c.skala * 1.2))
                 for c in CABANG.itertuples() for m in MENU.itertuples()}

    laporan, item, asli = [], [], []
    for t_idx, tgl in enumerate(tanggal):
        gajian = 1.12 if tgl.day <= 5 or tgl.day >= 26 else 1.0
        for c in CABANG.itertuples():
            efek = (EFEK_HARI_KAMPUNG if c.jenis == "kampung" else EFEK_HARI_KOTA)[tgl.weekday()]
            efek_hujan = 0.75 if hujan[t_idx] else 1.0
            lid = len(laporan) + 1
            omzet_lauk = 0
            for m in MENU.itertuples():
                mu = m.porsi_dasar * c.skala * efek * gajian * efek_hujan * tren[t_idx]
                permintaan = int(rng.negative_binomial(20, 20 / (20 + mu)))   # Poisson yang lebih "berisik"
                dimasak = max(0, kebiasaan[(c.id, m.id)] + int(rng.integers(-1, 2)))
                terjual = min(permintaan, dimasak)
                sisa = dimasak - terjual
                jam_habis = None
                if permintaan > dimasak and dimasak > 0:
                    jam_habis = jam_habis_dari(dimasak / permintaan)   # makin kurang, makin cepat habis
                item.append((lid, m.id, dimasak, sisa, jam_habis))
                asli.append((tgl.date(), c.id, m.id, permintaan))
                omzet_lauk += terjual * m.harga_jual
            omzet = int(round(omzet_lauk * rng.uniform(1.25, 1.40), -3))          # + nasi, minum, dll
            belanja = int(round(omzet * rng.uniform(0.30, 0.40), -3))
            laporan.append((lid, c.id, tgl.date(), omzet, belanja, "wa", "", "final", True, bool(hujan[t_idx])))

    df_laporan = pd.DataFrame(laporan, columns=["id", "cabang_id", "tanggal", "omzet", "belanja", "sumber",
                                                "teks_asli", "status", "is_sintetis", "hujan"])
    df_item = pd.DataFrame(item, columns=["laporan_id", "menu_id", "dimasak", "sisa", "jam_habis"])
    df_asli = pd.DataFrame(asli, columns=["tanggal", "cabang_id", "menu_id", "permintaan"])
    return df_laporan, df_item, df_asli


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--hari", type=int, default=150)
    ap.add_argument("--sampai", type=dt.date.fromisoformat, default=dt.date(2026, 11, 29))
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()

    laporan, item, asli = buat(args.hari, args.sampai, args.seed)
    (FOLDER / "seed").mkdir(exist_ok=True)
    (FOLDER / "evaluasi").mkdir(exist_ok=True)
    MENU.drop(columns="porsi_dasar").to_csv(FOLDER / "seed/menu.csv", index=False)
    CABANG.drop(columns="skala").assign(no_wa_pelapor="").to_csv(FOLDER / "seed/cabang.csv", index=False)
    # kolom 'hujan' tidak ada di database; disimpan terpisah hanya untuk analisis
    laporan.drop(columns="hujan").to_csv(FOLDER / "seed/laporan.csv", index=False)
    laporan[["tanggal", "hujan"]].drop_duplicates().to_csv(FOLDER / "evaluasi/cuaca.csv", index=False)
    item.to_csv(FOLDER / "seed/laporan_item.csv", index=False)
    asli.to_csv(FOLDER / "evaluasi/permintaan_asli.csv", index=False)

    sisa_rp = item.merge(MENU, left_on="menu_id", right_on="id")
    terbuang = (sisa_rp.sisa * sisa_rp.modal_per_porsi)[~sisa_rp.boleh_dijual_besok].sum()
    print(f"DATA SINTETIS: {len(laporan)} laporan, {len(item)} baris menu, "
          f"{laporan.tanggal.min()} s/d {laporan.tanggal.max()}")
    print(f"Total uang terbuang (simulasi kebiasaan sekarang): Rp{terbuang:,.0f}".replace(",", "."))
    print(f"Hari lauk habis duluan: {item.jam_habis.notna().mean():.0%} dari baris menu")


if __name__ == "__main__":
    main()
