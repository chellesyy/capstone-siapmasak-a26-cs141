"""Tes model B. Dilewati kalau TensorFlow atau model terlatih belum ada."""
import pytest

pytest.importorskip("tensorflow")
from parse.bilstm import FOLDER_MODEL, Kamus, bentuk_kata  # noqa: E402

ADA_MODEL = (FOLDER_MODEL / "kata_karakter/model.keras").exists()


def test_bentuk_kata():
    assert bentuk_kata("2.450.000") == "0.000.000" and bentuk_kata("800rb") == "000rb"


def test_kamus_token_asing_jadi_unk():
    k = Kamus.dari_data([["rendang", "30"]])
    x_kata, x_kar = k.ubah_token([["rendang", "pizza", "99"]])
    assert x_kata[0, 1] == 1                       # 'pizza' tidak dikenal
    assert x_kata[0, 2] == k.id_kata["00"]         # 99 dibaca sebagai bentuk '00', sama dengan 30
    assert x_kar.shape == (1, 3, 12)


@pytest.mark.skipif(not ADA_MODEL, reason="model belum dilatih: python -m parse.latih_bilstm")
@pytest.mark.parametrize("teks", [
    "rendang masak 30 sisa 4",
    "Laporan cab 2\nomzet 2.450.000\nrendang masak 30 sisa 4\ngulai ikan 20 habis jam 7.30",  # panjang berbeda
])
def test_bilstm_membaca_laporan(teks):
    from parse.bilstm import parse_bilstm

    h = parse_bilstm(teks, "2026-11-23", 2)
    item = {i["menu_id"]: i for i in h["items"]}
    assert item["rendang"]["dimasak"] == 30 and item["rendang"]["sisa"] == 4
    assert 0 < h["keyakinan"] <= 1


@pytest.mark.skipif(not ADA_MODEL, reason="model belum dilatih")
def test_bilstm_tahan_salah_ketik():
    from parse.bilstm import parse_bilstm

    h = parse_bilstm("rendng msk 25 ssa 3\naym bakar 20 hbs jm 8")
    item = {i["menu_id"]: i for i in h["items"]}
    assert item["rendang"]["sisa"] == 3 and item["ayam_bakar"]["jam_habis"] == "20:00"


@pytest.mark.skipif(not ADA_MODEL, reason="model belum dilatih")
def test_api_bilstm(monkeypatch):
    from fastapi.testclient import TestClient

    from main import app

    monkeypatch.setenv("PARSE_ENGINE", "bilstm")
    r = TestClient(app).post("/v1/parse", json={"teks": "gulai ikan 18 sisa 5", "cabang_id": 1, "tanggal": "2026-11-23"})
    assert r.status_code == 200 and r.json()["items"][0]["sisa"] == 5


@pytest.mark.skipif(not ADA_MODEL, reason="model belum dilatih")
def test_bilstm_format_dashboard():
    """Contoh di halaman Tempel Laporan (frontend): masak, laku, sisa dengan titik dua dan koma."""
    from parse.bilstm import parse_bilstm

    h = parse_bilstm("Laporan tutup toko\nRendang Daging: masak 26, laku 23, sisa 3\n"
                     "Gulai Ikan Kakap: masak 14, laku ??, sisa 2\nAyam Bakar: masak 20, laku 18")
    item = {i["menu_id"]: i for i in h["items"]}
    assert (item["rendang"]["dimasak"], item["rendang"]["laku"], item["rendang"]["sisa"]) == (26, 23, 3)
    assert (item["gulai_ikan"]["dimasak"], item["gulai_ikan"]["laku"], item["gulai_ikan"]["sisa"]) == (14, None, 2)
    assert item["ayam_bakar"]["sisa"] == 2  # dihitung dari masak - laku
    assert h["tidak_terbaca"] == []
