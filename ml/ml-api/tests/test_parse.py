import random

import pytest
from fastapi.testclient import TestClient

from main import app
from parse.aturan import parse_aturan
from parse.generator import buat_dataset, buat_pesan
from parse.menu import cari_menu
from parse.normalisasi import ke_angka, ke_jam, ke_jumlah, tokenisasi
from parse.pipeline import DAFTAR_LABEL, labels_ke_json


@pytest.mark.parametrize("teks,hasil", [
    ("2.450.000", 2450000), ("2450000", 2450000), ("800rb", 800000), ("800 ribu", 800000),
    ("800k", 800000), ("2,45jt", 2450000), ("2.45jt", 2450000), ("1,2 juta", 1200000),
    ("2.450rb", 2450000), ("abc", None),
])
def test_ke_angka(teks, hasil):
    assert ke_angka(teks) == hasil


@pytest.mark.parametrize("teks,hasil", [
    ("7.30", "19:30"), ("7:30", "19:30"), ("19.30", "19:30"), ("8", "20:00"), ("20.00", "20:00"),
    ("25", None), ("jam", None),
])
def test_ke_jam(teks, hasil):
    assert ke_jam(teks) == hasil


def test_ke_jumlah():
    assert ke_jumlah("10") == 10 and ke_jumlah("1,5") == 1.5


def test_tokenisasi():
    assert tokenisasi("Rendang msk 30, SISA 4\n\nomzet Rp2.450.000\nikan 10kg") == [
        "rendang", "msk", "30", ",", "sisa", "4", "<nl>", "omzet", "rp", "2.450.000", "<nl>", "ikan", "10", "kg"]


def test_cari_menu_tahan_salah_ketik():
    assert cari_menu("rendng")[0] == "rendang"
    assert cari_menu("ayam bkr")[0] == "ayam_bakar"
    assert cari_menu("pizza")[0] is None


def test_generator_label_sejajar_dan_pipeline_cocok():
    data = buat_dataset(300, seed=123)
    for c in data:
        assert len(c["tokens"]) == len(c["labels"])
        assert set(c["labels"]) <= set(DAFTAR_LABEL)
        t = c["target"]
        assert labels_ke_json(c["tokens"], c["labels"], t["tanggal"], t["cabang_id"]) == t, c["teks"]


def test_generator_bisa_diulang():
    assert buat_pesan(random.Random(5)) == buat_pesan(random.Random(5))


def test_aturan_contoh_kontrak():
    teks = ("Laporan cab 2 senin 23/11\nomzet 2.450.000\nbelanja 800rb\nrendang masak 30 sisa 4\n"
            "gulai ikan 20 habis jam 7.30\nayam bakar 25 sisa 3\nkiriman induk ikan 10 kg")
    h = parse_aturan(teks, "2026-11-23", 2)
    assert h["omzet"] == 2450000 and h["belanja"] == 800000
    assert {i["menu_id"]: (i["dimasak"], i["sisa"], i["jam_habis"]) for i in h["items"]} == {
        "rendang": (30, 4, None), "gulai_ikan": (20, 0, "19:30"), "ayam_bakar": (25, 3, None)}
    assert h["kiriman_induk"] == [{"bahan": "ikan", "jumlah": 10, "satuan": "kg"}]


def test_baris_tidak_terbaca():
    h = parse_aturan("rendang masak 30 sisa 4\npizza 10 sisa 2")
    assert [i["menu_id"] for i in h["items"]] == ["rendang"]
    assert h["tidak_terbaca"] == []  # 'pizza' tidak dikenali sebagai menu oleh aturan, jadi diabaikan


klien = TestClient(app)
BODY = {"teks": "rendang masak 30 sisa 4", "cabang_id": 2, "tanggal": "2026-11-23"}


def test_api_aturan(monkeypatch):
    monkeypatch.setenv("PARSE_ENGINE", "aturan")
    r = klien.post("/v1/parse", json=BODY)
    assert r.status_code == 200
    assert r.json()["items"][0] == {"menu_id": "rendang", "nama_asli": "rendang", "dimasak": 30, "sisa": 4, "laku": None,
                                        "jam_habis": None}
    assert r.json()["tanggal"] == "2026-11-23"


def test_api_mock(monkeypatch):
    monkeypatch.setenv("PARSE_ENGINE", "mock")
    r = klien.post("/v1/parse", json=BODY)
    assert r.status_code == 200 and len(r.json()["items"]) == 3


def test_api_foto_tanpa_kunci(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    r = klien.post("/v1/parse-foto", json={"gambar_base64": "aGFsb2hhbG9oYWxv", "cabang_id": 2, "tanggal": "2026-11-23"})
    assert r.status_code == 503


def test_api_foto_pakai_model_tim(monkeypatch):
    import parse.foto
    monkeypatch.setenv("PARSE_ENGINE", "aturan")
    monkeypatch.setattr(parse.foto, "foto_ke_teks", lambda b, m: "rendang masak 30 sisa 4")
    r = klien.post("/v1/parse-foto", json={"gambar_base64": "aGFsb2hhbG9oYWxv", "cabang_id": 2, "tanggal": "2026-11-23"})
    assert r.status_code == 200
    assert r.json()["teks_ocr"] == "rendang masak 30 sisa 4" and r.json()["items"][0]["sisa"] == 4


def test_api_tolak_data_salah():
    assert klien.post("/v1/parse", json={"teks": "", "cabang_id": 0, "tanggal": "kemarin"}).status_code == 422


def test_laku_menghitung_sisa_dan_masak():
    item = {"dimasak": 20, "sisa": None, "laku": 18}
    from parse.pipeline import _lengkapi_dari_laku
    _lengkapi_dari_laku(item)
    assert item["sisa"] == 2
    item = {"dimasak": None, "sisa": 3, "laku": 23}
    _lengkapi_dari_laku(item)
    assert item["dimasak"] == 26


def test_alias_menu_dashboard():
    assert cari_menu("rendang daging")[0] == "rendang"
    assert cari_menu("gulai ikan kakap")[0] == "gulai_ikan"
    assert cari_menu("ayam pop")[0] == "ayam_pop"
