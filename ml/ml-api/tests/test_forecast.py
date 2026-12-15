import datetime as dt
import importlib.util
import json
from pathlib import Path

import pytest

pd = pytest.importorskip("pandas")
pytest.importorskip("lightgbm")

AKAR = Path(__file__).resolve().parents[2]


@pytest.fixture(scope="module")
def folder_data(tmp_path_factory):
    """Buat 70 hari data sintetis kecil + model, sekali untuk semua tes di file ini."""
    spec = importlib.util.spec_from_file_location("gen", AKAR / "data/generator_sintetis.py")
    gen = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(gen)
    tmp = tmp_path_factory.mktemp("fc")
    laporan, item, _ = gen.buat(70, dt.date(2026, 11, 29), seed=1)
    (tmp / "seed").mkdir()
    laporan.drop(columns="hujan").to_csv(tmp / "seed/laporan.csv", index=False)
    item.to_csv(tmp / "seed/laporan_item.csv", index=False)
    gen.MENU.drop(columns="porsi_dasar").to_csv(tmp / "seed/menu.csv", index=False)

    from forecast.inti import KUANTIL, kuantil_menu, latih_lgbm, muat_data, tambah_fitur

    df, menu = muat_data(tmp / "seed")
    model = latih_lgbm(tambah_fitur(df, menu["id"].tolist()))
    (tmp / "model").mkdir()
    for q, m in model.items():
        m.booster_.save_model(str(tmp / f"model/lgbm_q{int(q * 100)}.txt"))
    (tmp / "model/meta.json").write_text(json.dumps({
        "model": "uji", "kuantil": KUANTIL, "daftar_menu": menu["id"].tolist(),
        "kuantil_menu": {m: kuantil_menu(menu, m) for m in ("hemat", "seimbang")}}))
    return tmp


def test_kuantil_menu_masuk_akal():
    from forecast.inti import kuantil_menu

    menu = pd.DataFrame([("a", "A", 20000, 10000, False), ("b", "B", 25000, 14000, True), ("c", "C", 4000, 1500, False)],
                        columns=["id", "nama", "harga_jual", "modal_per_porsi", "boleh_dijual_besok"])
    q = kuantil_menu(menu, "seimbang")
    assert all(v <= 0.5 for v in kuantil_menu(menu, "hemat").values())
    assert q["a"] == 0.5          # untung = modal -> seimbang
    assert q["b"] > q["a"]        # boleh dijual besok -> lebih berani masak
    assert q["c"] > q["a"]        # modal murah -> lebih berani masak


def test_koreksi_jam_habis():
    from forecast.inti import perkiraan_permintaan

    df = pd.DataFrame({"terjual": [10, 10, 10], "jam_habis": [None, "16:00", "21:00"], "habis": [False, True, True]})
    est = perkiraan_permintaan(df).tolist()
    assert est[0] == 10 and est[1] == 20 and 10 < est[2] < 12


def test_rencana_format_kontrak(folder_data):
    from forecast.prediksi import Peramal

    hasil = Peramal(folder_data / "model", folder_data / "seed").rencana(2, "2026-12-01")  # 2 hari setelah data terakhir
    assert hasil["cabang_id"] == 2 and hasil["tanggal"] == "2026-12-01"
    assert len(hasil["rencana"]) == 12
    for r in hasil["rencana"]:
        assert 0 <= r["batas_bawah"] <= r["saran_masak"] <= r["batas_atas"]


def test_rencana_tolak_tanggal_terlalu_jauh(folder_data):
    from forecast.prediksi import DataKurang, Peramal

    with pytest.raises(DataKurang):
        Peramal(folder_data / "model", folder_data / "seed").rencana(2, "2027-03-01")


def test_api_forecast(folder_data, monkeypatch):
    from fastapi.testclient import TestClient

    import routers.forecast as rf
    from main import app

    monkeypatch.setenv("FORECAST_MODEL_DIR", str(folder_data / "model"))
    monkeypatch.setenv("FORECAST_SEED_DIR", str(folder_data / "seed"))
    monkeypatch.setattr(rf, "_peramal", None)
    klien = TestClient(app)
    r = klien.post("/v1/forecast", json={"cabang_id": 1, "tanggal": "2026-11-30"})
    assert r.status_code == 200, r.text
    assert r.json()["sumber_riwayat"] == "csv"
    assert set(r.json()["rencana"][0]) == {"menu_id", "saran_masak", "batas_bawah", "batas_atas"}
    assert klien.post("/v1/forecast", json={"cabang_id": 1, "tanggal": "2027-05-01"}).status_code == 422

    input_laporan = {"cabang_id": 1, "tanggal": "2026-12-01", "riwayat": []}
    assert klien.post("/v1/forecast", json=input_laporan).status_code == 422

    input_laporan["riwayat"] = [
        {"tanggal": hari.date().isoformat(), "menu_id": "rendang", "terjual": 23}
        for hari in pd.date_range(end="2026-11-30", periods=28)
    ]
    input_laporan["riwayat"].append({"tanggal": "2026-11-30", "menu_id": "menu_baru", "terjual": 12})
    hasil = klien.post("/v1/forecast", json=input_laporan)
    assert hasil.status_code == 200, hasil.text
    assert hasil.json()["sumber_riwayat"] == "permintaan"
    assert [r["menu_id"] for r in hasil.json()["rencana"]] == ["rendang"]
