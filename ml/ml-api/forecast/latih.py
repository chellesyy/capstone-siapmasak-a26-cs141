"""Uji mundur (backtest) 3 model + simulasi + latih model final.

Jalankan dari folder ml-api (venv yang punya pandas, lightgbm, statsforecast):
    python -m forecast.latih
    python -m forecast.latih --hari-uji 28

Hasil:
- ../data/hasil/metrik.json     tabel WAPE + simulasi (untuk Project Brief dan Streamlit)
- ../data/hasil/backtest.csv    prediksi tiap hari di masa uji
- forecast/model/               model final (TIDAK di-push, upload ke Google Drive)
"""
import argparse
import json
import time
from pathlib import Path

import numpy as np
import pandas as pd

from .inti import (KUANTIL, MODE, kuantil_menu, latih_lgbm, muat_data, prediksi_lgbm, simulasi, tambah_fitur, wape)

AKAR = Path(__file__).resolve().parents[2]  # folder siapmasak


def jalankan_ets(f: pd.DataFrame, hari_uji: int) -> pd.DataFrame:
    from statsforecast import StatsForecast
    from statsforecast.models import AutoETS

    sf_df = pd.DataFrame({"unique_id": f["cabang_id"].astype(str) + "|" + f["menu_id"],
                          "ds": f["tanggal"], "y": f["permintaan_est"].astype(float)})
    cv = StatsForecast(models=[AutoETS(season_length=7)], freq="D", n_jobs=1).cross_validation(
        df=sf_df, h=1, step_size=1, n_windows=hari_uji)
    cv[["cabang_id", "menu_id"]] = cv["unique_id"].str.split("|", expand=True)
    cv["cabang_id"] = cv["cabang_id"].astype(int)
    return cv.rename(columns={"ds": "tanggal", "AutoETS": "pred_ets"})[["tanggal", "cabang_id", "menu_id", "pred_ets"]]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed-dir", type=Path, default=AKAR / "data/seed")
    ap.add_argument("--permintaan-asli", type=Path, default=AKAR / "data/evaluasi/permintaan_asli.csv")
    ap.add_argument("--hasil-dir", type=Path, default=AKAR / "data/hasil")
    ap.add_argument("--model-dir", type=Path, default=Path(__file__).parent / "model")
    ap.add_argument("--hari-uji", type=int, default=28)
    ap.add_argument("--tanpa-ets", action="store_true", help="lewati AutoETS (lebih cepat)")
    args = ap.parse_args()

    mulai = time.time()
    df, menu = muat_data(args.seed_dir)
    daftar_menu = menu["id"].tolist()
    q_mode = {mode: kuantil_menu(menu, mode) for mode in MODE}
    f = tambah_fitur(df, daftar_menu)
    awal_uji = f["tanggal"].max() - pd.Timedelta(days=args.hari_uji - 1)
    latih, uji = f[f["tanggal"] < awal_uji], f[f["tanggal"] >= awal_uji].copy()
    print(f"Data: {f['tanggal'].min().date()} s/d {f['tanggal'].max().date()} | uji mulai {awal_uji.date()}")

    # 1. baseline: rata-rata 4 hari yang sama sebelumnya
    uji["pred_baseline"] = uji["sama_hari4"]
    # 2. AutoETS, dilatih ulang tiap hari (rolling)
    if not args.tanpa_ets:
        uji = uji.merge(jalankan_ets(f, args.hari_uji), on=["tanggal", "cabang_id", "menu_id"], how="left")
    # 3. LightGBM kuantil
    model = latih_lgbm(latih)
    uji = uji.join(prediksi_lgbm(model, uji).set_index(uji.index))
    uji["pred_lgbm"] = uji["pred_q50"]
    for mode in MODE:
        kq = uji["menu_id"].map(q_mode[mode])
        uji[f"saran_{mode}"] = np.round([r[f"pred_q{int(q * 100)}"] for (_, r), q in zip(uji.iterrows(), kq)])

    ada_asli = args.permintaan_asli.exists()
    if ada_asli:  # hanya ada di data sintetis: permintaan sebenarnya
        asli = pd.read_csv(args.permintaan_asli, parse_dates=["tanggal"])
        uji = uji.merge(asli, on=["tanggal", "cabang_id", "menu_id"], how="left")
    acuan = "permintaan" if ada_asli else "permintaan_est"

    model_ada = [("Baseline (rata-rata 4 hari sama)", "pred_baseline"), ("LightGBM (median)", "pred_lgbm")]
    if "pred_ets" in uji:
        model_ada.insert(1, ("AutoETS", "pred_ets"))
    tabel_wape = []
    for nama, kol in model_ada:
        baris = {"model": nama, "wape": round(wape(uji[acuan], uji[kol]), 4)}
        for jenis, bagian in uji.merge(menu, left_on="menu_id", right_on="id").groupby("boleh_dijual_besok"):
            baris["wape_boleh_besok" if jenis else "wape_tidak_boleh_besok"] = round(wape(bagian[acuan], bagian[kol]), 4)
        tabel_wape.append(baris)

    uji["masak_baseline"] = uji["pred_baseline"].round()
    kebijakan = [("Kebiasaan sekarang", "dimasak"), ("Masak = baseline", "masak_baseline"),
                 ("Saran SiapMasak (hemat)", "saran_hemat"), ("Saran SiapMasak (seimbang)", "saran_seimbang")]
    tabel_sim = [{"kebijakan": n, **simulasi(uji, k, menu, acuan)} for n, k in kebijakan]

    koreksi = None
    if ada_asli:  # seberapa bagus koreksi jam habis mendekati permintaan asli?
        h = uji[uji["habis"]]
        koreksi = {"baris_habis": int(len(h)),
                   "wape_terjual_mentah": round(wape(h["permintaan"], h["terjual"]), 4),
                   "wape_setelah_koreksi": round(wape(h["permintaan"], h["permintaan_est"]), 4)}

    args.hasil_dir.mkdir(parents=True, exist_ok=True)
    kolom = ["tanggal", "cabang_id", "menu_id", "dimasak", "sisa", "terjual", "habis", "permintaan_est",
             "pred_baseline", "pred_lgbm", "pred_q20", "pred_q90", "saran_hemat", "saran_seimbang"]
    kolom += [k for k in ("pred_ets", "permintaan") if k in uji]
    uji[kolom].to_csv(args.hasil_dir / "backtest.csv", index=False)

    # model final: dilatih ulang dengan SEMUA data
    final = latih_lgbm(f)
    args.model_dir.mkdir(parents=True, exist_ok=True)
    for q, m in final.items():
        m.booster_.save_model(str(args.model_dir / f"lgbm_q{int(q * 100)}.txt"))
    meta = {"model": "lgbm_kuantil_v1", "kuantil": KUANTIL, "kuantil_menu": q_mode, "daftar_menu": daftar_menu,
            "tanggal_data_terakhir": str(f["tanggal"].max().date()), "data_sintetis": True}
    (args.model_dir / "meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")

    metrik = {"data_sintetis": True, "hari_uji": args.hari_uji, "awal_uji": str(awal_uji.date()),
              "acuan": acuan, "wape": tabel_wape, "simulasi": tabel_sim, "koreksi_jam_habis": koreksi,
              "kuantil_menu": q_mode, "detik": round(time.time() - mulai, 1)}
    (args.hasil_dir / "metrik.json").write_text(json.dumps(metrik, indent=2, ensure_ascii=False), encoding="utf-8")

    print(f"\nWAPE {args.hari_uji} hari terakhir (acuan: {acuan}, DATA SINTETIS)")
    print(pd.DataFrame(tabel_wape).to_string(index=False))
    print("\nSimulasi masa uji:")
    print(pd.DataFrame(tabel_sim).to_string(index=False))
    if koreksi:
        print(f"\nKoreksi jam habis: {koreksi}")
    print(f"\nSelesai {metrik['detik']} detik. Model final -> {args.model_dir}")


if __name__ == "__main__":
    main()
