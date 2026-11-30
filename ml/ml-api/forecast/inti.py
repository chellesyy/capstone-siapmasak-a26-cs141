"""Inti rencana masak (bagian Fadilah / DS): data -> fitur -> prediksi -> saran porsi.

Alur:
1. Laporan harian -> tabel per (tanggal, cabang, menu): dimasak, sisa, terjual, jam_habis.
2. Perkiraan PERMINTAAN: kalau lauk habis duluan, yang tercatat (terjual) lebih kecil dari
   yang sebenarnya dicari pembeli. Kita koreksi pakai jam habis (lihat `perkiraan_permintaan`).
3. Model memprediksi permintaan besok.
4. Saran masak = kuantil prediksi, dipilih dari untung-rugi tiap menu (lihat `kuantil_menu`).
"""
from pathlib import Path

import numpy as np
import pandas as pd

JAM_BUKA, JAM_TUTUP = 10.0, 22.0       # ASUMSI jam buka; ganti kalau sudah tahu jam asli tiap cabang
KUANTIL = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]
RUGI_SISA_BOLEH_BESOK = 0.25           # menu yang boleh dijual besok: sisa hanya rugi ~25% modal (simpan, susut)
FITUR = ["hari", "tgl", "gajian", "lag1", "lag7", "lag14", "rata7", "rata28", "sama_hari4", "cabang_id", "menu_kode"]


def muat_data(folder_seed: Path) -> tuple[pd.DataFrame, pd.DataFrame]:
    """-> (panel harian per cabang-menu, tabel menu)."""
    laporan = pd.read_csv(folder_seed / "laporan.csv", parse_dates=["tanggal"])
    item = pd.read_csv(folder_seed / "laporan_item.csv")
    menu = pd.read_csv(folder_seed / "menu.csv")
    df = item.merge(laporan[["id", "cabang_id", "tanggal"]], left_on="laporan_id", right_on="id")
    df = df[["tanggal", "cabang_id", "menu_id", "dimasak", "sisa", "jam_habis"]].copy()
    df["terjual"] = df["dimasak"] - df["sisa"]
    df["habis"] = df["jam_habis"].notna()
    df["permintaan_est"] = perkiraan_permintaan(df)
    return df.sort_values(["cabang_id", "menu_id", "tanggal"]).reset_index(drop=True), menu


def perkiraan_permintaan(df: pd.DataFrame) -> pd.Series:
    """Kalau habis jam 16:00 padahal buka 10-22, berarti baru setengah hari sudah habis.
    Anggap pembeli datang merata -> permintaan ~ terjual x (12 jam / 6 jam). Dibatasi maks 2x."""
    jam = pd.to_datetime(df["jam_habis"], format="%H:%M", errors="coerce")
    jam = jam.dt.hour + jam.dt.minute / 60
    porsi_hari = ((jam - JAM_BUKA) / (JAM_TUTUP - JAM_BUKA)).clip(0.5, 1.0)
    est = df["terjual"] / porsi_hari
    return est.where(df["habis"], df["terjual"]).round(1)


MODE = ("hemat", "seimbang")


def kuantil_menu(menu: pd.DataFrame, mode: str = "hemat") -> dict[str, float]:
    """Masak lebih sedikit -> rugi kalau kehabisan (untung hilang = harga - modal).
    Masak lebih banyak -> rugi kalau sisa (modal terbuang).
    mode 'seimbang': kuantil = rugi_kehabisan / (rugi_kehabisan + rugi_sisa) -> total rugi paling kecil.
    mode 'hemat'   : sama, tapi paling tinggi median (0.5) -> prioritas mengurangi bahan terbuang."""
    hasil = {}
    for m in menu.itertuples():
        rugi_habis = m.harga_jual - m.modal_per_porsi
        rugi_sisa = m.modal_per_porsi * (RUGI_SISA_BOLEH_BESOK if m.boleh_dijual_besok else 1.0)
        q = rugi_habis / (rugi_habis + rugi_sisa)
        if mode == "hemat":
            q = min(q, 0.5)
        hasil[m.id] = float(min(KUANTIL, key=lambda k: abs(k - q)))
    return hasil


def tambah_fitur(df: pd.DataFrame, daftar_menu: list[str], kolom_y: str = "permintaan_est") -> pd.DataFrame:
    """Fitur hanya dari masa lalu (shift >= 1), jadi aman dipakai untuk memprediksi besok."""
    df = df.sort_values(["cabang_id", "menu_id", "tanggal"]).copy()
    g = df.groupby(["cabang_id", "menu_id"])[kolom_y]
    df["lag1"] = g.shift(1)
    df["lag7"] = g.shift(7)
    df["lag14"] = g.shift(14)
    df["rata7"] = g.transform(lambda s: s.shift(1).rolling(7).mean())
    df["rata28"] = g.transform(lambda s: s.shift(1).rolling(28, min_periods=14).mean())
    df["sama_hari4"] = sum(g.shift(k) for k in (7, 14, 21, 28)) / 4  # = baseline
    df["hari"] = df["tanggal"].dt.dayofweek
    df["tgl"] = df["tanggal"].dt.day
    df["gajian"] = ((df["tgl"] <= 5) | (df["tgl"] >= 26)).astype(int)
    df["menu_kode"] = df["menu_id"].map({m: i for i, m in enumerate(sorted(daftar_menu))}).astype(int)
    return df


def latih_lgbm(latih: pd.DataFrame, kolom_y: str = "permintaan_est", seed: int = 42) -> dict:
    """Satu model LightGBM per kuantil, untuk semua cabang dan menu sekaligus."""
    import lightgbm as lgb

    data = latih.dropna(subset=["lag14", "rata7", "sama_hari4"])
    model = {}
    for q in KUANTIL:
        m = lgb.LGBMRegressor(objective="quantile", alpha=q, n_estimators=300, learning_rate=0.05,
                              num_leaves=15, min_child_samples=20, subsample=0.9, subsample_freq=1,
                              colsample_bytree=0.9, random_state=seed, verbose=-1)
        m.fit(data[FITUR], data[kolom_y], categorical_feature=["cabang_id", "menu_kode"])
        model[q] = m
    return model


def prediksi_lgbm(model: dict, df: pd.DataFrame) -> pd.DataFrame:
    """-> kolom pred_q20 ... pred_q90, dibuat tidak saling silang (q20 <= q30 <= ...)."""
    pred = np.column_stack([model[q].predict(df[FITUR]) for q in KUANTIL])
    pred = np.maximum.accumulate(np.clip(pred, 0, None), axis=1)
    return pd.DataFrame(pred, columns=[f"pred_q{int(q * 100)}" for q in KUANTIL], index=df.index)


def wape(aktual, tebakan) -> float:
    aktual, tebakan = np.asarray(aktual, float), np.asarray(tebakan, float)
    return float(np.abs(aktual - tebakan).sum() / aktual.sum())


def simulasi(df: pd.DataFrame, kolom_masak: str, menu: pd.DataFrame, kolom_permintaan: str) -> dict:
    """Kalau masak sebanyak `kolom_masak` dan pembeli datang sebanyak `kolom_permintaan`,
    berapa sisa, uang terbuang, porsi kurang, dan untung yang hilang?"""
    d = df.merge(menu, left_on="menu_id", right_on="id")
    masak = d[kolom_masak].round().clip(lower=0)
    sisa = (masak - d[kolom_permintaan]).clip(lower=0)
    kurang = (d[kolom_permintaan] - masak).clip(lower=0)
    rugi_sisa = np.where(d["boleh_dijual_besok"], RUGI_SISA_BOLEH_BESOK, 1.0) * d["modal_per_porsi"]
    return {
        "porsi_dimasak": int(masak.sum()),
        "porsi_sisa": int(sisa.sum()),
        "uang_terbuang": int((sisa * d["modal_per_porsi"] * ~d["boleh_dijual_besok"]).sum()),
        "porsi_kurang": int(kurang.sum()),
        "untung_hilang": int((kurang * (d["harga_jual"] - d["modal_per_porsi"])).sum()),
        "total_rugi": int((sisa * rugi_sisa + kurang * (d["harga_jual"] - d["modal_per_porsi"])).sum()),
    }
