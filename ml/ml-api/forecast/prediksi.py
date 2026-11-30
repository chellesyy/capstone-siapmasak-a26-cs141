"""Membuat rencana masak untuk satu cabang di satu tanggal (format 4 di kontrak)."""
import json
import math
from pathlib import Path

import pandas as pd

from .inti import FITUR, KUANTIL, muat_data, tambah_fitur

MAKS_HARI_KE_DEPAN = 14


class DataKurang(ValueError):
    pass


class Peramal:
    def __init__(self, folder_model: Path, folder_seed: Path):
        import lightgbm as lgb

        self.meta = json.loads((folder_model / "meta.json").read_text(encoding="utf-8"))
        self.model = {q: lgb.Booster(model_file=str(folder_model / f"lgbm_q{int(q * 100)}.txt")) for q in KUANTIL}
        self.riwayat, self.menu = muat_data(folder_seed)

    def _tebak(self, baris: pd.DataFrame) -> pd.DataFrame:
        hasil = pd.DataFrame({q: self.model[q].predict(baris[FITUR]) for q in KUANTIL}, index=baris.index)
        return hasil.clip(lower=0).cummax(axis=1)  # kuantil tidak boleh saling silang

    def rencana(self, cabang_id: int, tanggal: str, mode: str = "hemat") -> dict:
        target = pd.Timestamp(tanggal)
        hist = self.riwayat[(self.riwayat["cabang_id"] == cabang_id) & (self.riwayat["tanggal"] < target)]
        if hist.empty:
            raise DataKurang(f"Belum ada laporan untuk cabang {cabang_id}")
        terakhir = hist["tanggal"].max()
        if (target - terakhir).days > MAKS_HARI_KE_DEPAN:
            raise DataKurang(f"Laporan terakhir {terakhir.date()}, terlalu jauh dari {target.date()}")
        if hist["tanggal"].nunique() < 28:
            raise DataKurang("Data belum cukup untuk membuat saran (minimal 4 minggu laporan)")

        menu_aktif = sorted(hist["menu_id"].unique())
        kerja = hist[["tanggal", "cabang_id", "menu_id", "permintaan_est"]].copy()
        hari = terakhir + pd.Timedelta(days=1)
        while True:  # kalau ada hari tanpa laporan, isi dengan tebakan median lalu lanjut
            baru = pd.DataFrame({"tanggal": hari, "cabang_id": cabang_id, "menu_id": menu_aktif, "permintaan_est": float("nan")})
            kerja = pd.concat([kerja, baru], ignore_index=True)
            f = tambah_fitur(kerja, self.meta["daftar_menu"])
            baris = f[f["tanggal"] == hari]
            tebak = self._tebak(baris)
            if hari == target:
                break
            kerja.loc[kerja["tanggal"] == hari, "permintaan_est"] = tebak[0.5].to_numpy()
            hari += pd.Timedelta(days=1)

        rencana = []
        for (_, b), (_, t) in zip(baris.iterrows(), tebak.iterrows()):
            q = self.meta["kuantil_menu"][mode].get(b["menu_id"], 0.5)
            rencana.append({"menu_id": b["menu_id"], "saran_masak": int(round(t[q])),
                            "batas_bawah": int(math.floor(t[0.2])), "batas_atas": int(math.ceil(t[0.9]))})
        return {"cabang_id": cabang_id, "tanggal": str(target.date()), "model": f"{self.meta['model']}_{mode}",
                "rencana": rencana}
