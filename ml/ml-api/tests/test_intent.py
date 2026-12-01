import pytest
from fastapi.testclient import TestClient

from intent.model import FOLDER
from intent.slot import cari_slot
from main import app

client = TestClient(app)
ada_model = pytest.mark.skipif(not (FOLDER / "model_intent.keras").exists(), reason="model intent belum ada")


@pytest.mark.parametrize("teks,slot", [
    ("sisa rendang kmrn brp", {"menu_id": "rendang", "waktu": "kemarin", "cabang_id": None}),
    ("omzet cab 3 minggu ini berapa", {"menu_id": None, "waktu": "minggu_ini", "cabang_id": 3}),
    ("ayam bakar cabang 2 hari ini laku brp", {"menu_id": "ayam_bakar", "waktu": "hari_ini", "cabang_id": 2}),
    ("gulai ikan di kampung bulan ini", {"menu_id": "gulai_ikan", "waktu": "bulan_ini", "cabang_id": 4}),
    ("randang patang sisa bara", {"menu_id": "rendang", "waktu": "kemarin", "cabang_id": None}),
    ("rendng kemarin sisa brp", {"menu_id": "rendang", "waktu": "kemarin", "cabang_id": None}),
    ("cabang 9 berapa", {"menu_id": None, "waktu": None, "cabang_id": None}),
])
def test_slot(teks, slot):
    assert cari_slot(teks) == slot


@ada_model
@pytest.mark.parametrize("teks,intent", [
    ("rendang masak 30 sisa 4", "laporan"),
    ("sisa rendang kmrn brp", "tanya_angka"),
    ("gulai boleh dijual besok gak", "tanya_sop"),
    ("kompor cabang 2 rusak", "lapor_masalah"),
    ("ada yg jual motor ndak", "di_luar_topik"),
])
def test_intent_model(teks, intent):
    r = client.post("/v1/intent", json={"teks": teks})
    assert r.status_code == 200
    data = r.json()
    assert data["intent"] == intent
    assert 0 <= data["skor"] <= 1
    assert (data["slot"] is not None) == (intent == "tanya_angka")


@ada_model
def test_intent_slot_ikut():
    data = client.post("/v1/intent", json={"teks": "sisa rendang kmrn brp di cab 2"}).json()
    assert data["intent"] == "tanya_angka"
    assert data["slot"] == {"menu_id": "rendang", "waktu": "kemarin", "cabang_id": 2}


def test_intent_mock(monkeypatch):
    monkeypatch.setenv("INTENT_ENGINE", "mock")
    data = client.post("/v1/intent", json={"teks": "apa saja"}).json()
    assert data["intent"] == "tanya_angka" and data["slot"]["menu_id"] == "rendang"


def test_intent_teks_kosong():
    assert client.post("/v1/intent", json={"teks": "   "}).status_code == 422


@pytest.mark.parametrize("teks,kata", [
    ("gulai sisa boleh dijual besok ga", "Gulai tidak boleh dijual besok"),
    ("kalau lupa kirim laporan gimana", "besok pagi"),
    ("kompor rusak lapor ke siapa", "alat rusak"),
])
def test_tanya_sop(teks, kata):
    data = client.post("/v1/tanya", json={"teks": teks}).json()
    assert kata in data["jawaban"]
    assert data["sumber"] == ["contoh_sop.md"]


def test_tanya_di_luar_sop():
    data = client.post("/v1/tanya", json={"teks": "xyz qwerty"}).json()
    assert data["sumber"] == []
