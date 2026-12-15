"""Endpoint /v1/parse: teks laporan WA -> JSON format 1.

Mesin dipilih lewat variabel lingkungan PARSE_ENGINE:
- mock   : selalu membalas contoh dari kontrak (untuk tes tim lain)
- aturan : model A, berbasis aturan (bawaan, sementara model B belum ada)
- bilstm : model B (minggu 2)
"""
import datetime as dt
import os

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from parse.aturan import parse_aturan

router = APIRouter(tags=["parse"])

CONTOH_TEKS = (
    "Laporan cab 2 senin 23/11\nomzet 2.450.000\nbelanja 800rb\n"
    "rendang masak 30 sisa 4\ngulai ikan 20 habis jam 7.30\n"
    "ayam bakar 25 sisa 3\nkiriman induk ikan 10 kg"
)


class ParseIn(BaseModel):
    teks: str = Field(min_length=1, examples=[CONTOH_TEKS])
    cabang_id: int = Field(ge=1, examples=[2])
    tanggal: dt.date = Field(examples=["2026-11-23"])


class Item(BaseModel):
    menu_id: str
    nama_asli: str
    dimasak: int | None
    sisa: int | None
    laku: int | None = Field(default=None, description="Porsi laku kalau ditulis; masak = laku + sisa")
    jam_habis: str | None


class Kiriman(BaseModel):
    bahan: str
    jumlah: int | float | None
    satuan: str | None


class ParseOut(BaseModel):
    tanggal: dt.date
    cabang_id: int
    omzet: int | None
    belanja: int | None
    items: list[Item]
    kiriman_induk: list[Kiriman]
    tidak_terbaca: list[str]
    keyakinan: float


def _mock(body: ParseIn) -> dict:
    return {
        "tanggal": body.tanggal, "cabang_id": body.cabang_id, "omzet": 2450000, "belanja": 800000,
        "items": [
            {"menu_id": "rendang", "nama_asli": "rendang", "dimasak": 30, "sisa": 4, "jam_habis": None},
            {"menu_id": "gulai_ikan", "nama_asli": "gulai ikan", "dimasak": 20, "sisa": 0, "jam_habis": "19:30"},
            {"menu_id": "ayam_bakar", "nama_asli": "ayam bakar", "dimasak": 25, "sisa": 3, "jam_habis": None},
        ],
        "kiriman_induk": [{"bahan": "ikan", "jumlah": 10, "satuan": "kg"}],
        "tidak_terbaca": [], "keyakinan": 0.91,
    }


def _baca(body: ParseIn) -> dict:
    mesin = os.getenv("PARSE_ENGINE", "aturan")
    if mesin == "mock":
        return _mock(body)
    if mesin == "aturan":
        return parse_aturan(body.teks, body.tanggal.isoformat(), body.cabang_id)
    if mesin == "bilstm":
        from parse.bilstm import parse_bilstm  # TensorFlow hanya dimuat kalau dipakai
        try:
            return parse_bilstm(body.teks, body.tanggal.isoformat(), body.cabang_id)
        except FileNotFoundError as e:
            raise HTTPException(503, str(e)) from e
    raise HTTPException(500, f"PARSE_ENGINE tidak dikenal: {mesin}")


@router.post("/parse", response_model=ParseOut, summary="Baca teks laporan harian")
def parse(body: ParseIn):
    return _baca(body)


class FotoIn(BaseModel):
    gambar_base64: str = Field(min_length=10, description="Isi file foto, di-encode base64")
    mime: str = Field(default="image/jpeg", pattern=r"^image/(jpeg|png|webp)$")
    cabang_id: int = Field(ge=1)
    tanggal: dt.date


class FotoOut(ParseOut):
    teks_ocr: str = Field(description="Teks hasil salinan foto, sebelum dibaca model")


@router.post("/parse-foto", response_model=FotoOut,
             summary="Baca foto buku laporan (Side Quest: OCR Gemini + model tim)")
def parse_foto(body: FotoIn):
    from parse.foto import OCRTidakTersedia, foto_ke_teks

    try:
        teks = foto_ke_teks(body.gambar_base64, body.mime)
    except OCRTidakTersedia as e:
        raise HTTPException(503, str(e)) from e
    except Exception as e:
        raise HTTPException(502, "Gemini tidak berhasil membaca foto. Coba lagi atau ketik laporan.") from e
    if not teks:
        raise HTTPException(422, "Tidak ada tulisan yang terbaca di foto")
    hasil = _baca(ParseIn(teks=teks, cabang_id=body.cabang_id, tanggal=body.tanggal))
    return {**hasil, "teks_ocr": teks}
