"""Endpoint /v1/intent dan /v1/tanya (bagian Reins).

INTENT_ENGINE (variabel lingkungan):
- model : BiLSTM intent dari latih_intent.ipynb (bawaan)
- mock  : selalu membalas contoh dari kontrak (untuk tes tim lain)
INTENT_AMBANG: skor minimum, di bawahnya pesan dianggap di_luar_topik (bawaan 0.6).
"""
import os
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

router = APIRouter(tags=["intent"])


class Pesan(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    teks: str = Field(min_length=1, examples=["sisa rendang kmrn brp di cab 2"])


class Slot(BaseModel):
    menu_id: str | None
    waktu: str | None
    cabang_id: int | None


class IntentOut(BaseModel):
    intent: str
    skor: float
    slot: Slot | None = Field(description="Hanya diisi untuk intent tanya_angka")


class TanyaIn(Pesan):
    topik: Literal["penyimpanan", "jual_besok"] | None = None
    menu: str | None = Field(default=None, max_length=120)
    jawab_gemini: bool = False


class TanyaOut(BaseModel):
    jawaban: str
    sumber: list[str]
    status_sop: str | None = None


@router.post("/intent", response_model=IntentOut, summary="Kenali maksud pesan")
def intent(pesan: Pesan):
    from intent.slot import cari_slot

    if os.getenv("INTENT_ENGINE", "model") == "mock":
        return {"intent": "tanya_angka", "skor": 0.88,
                "slot": {"menu_id": "rendang", "waktu": "kemarin", "cabang_id": None}}
    from intent.model import muat_pembaca  # TensorFlow hanya dimuat kalau dipakai

    try:
        nama, skor = muat_pembaca().tebak(pesan.teks)
    except FileNotFoundError as e:
        raise HTTPException(503, str(e)) from e
    slot = cari_slot(pesan.teks) if nama == "tanya_angka" else None
    return {"intent": nama, "skor": round(skor, 3), "slot": slot}


@router.post("/tanya", response_model=TanyaOut, summary="Jawab pertanyaan SOP")
def tanya(pesan: TanyaIn):
    from intent.sop import muat_pencari
    from routers.operations import choose_excerpt

    try:
        hasil = muat_pencari().jawab(pesan.teks, pesan.topik, pesan.menu)
    except FileNotFoundError as e:
        raise HTTPException(503, str(e)) from e
    if pesan.jawab_gemini and hasil["sumber"] and hasil.get("status_sop") != "draf":
        for provider in ("gemini", "sahabat-ai"):
            try:
                kutipan = choose_excerpt(pesan.teks, hasil["jawaban"], provider)
            except Exception:
                continue
            if kutipan:
                hasil["jawaban"] = kutipan
                break
    return hasil


@router.post("/sop-comparison", summary="Bandingkan kutipan SOP dari Gemini dan Sahabat-AI")
def compare_sop(pesan: TanyaIn):
    from routers.operations import ProviderUnavailable, choose_excerpt
    hasil = tanya(pesan.model_copy(update={"jawab_gemini": False}))
    results = {}
    for provider in ("gemini", "sahabat-ai"):
        if not hasil["sumber"]:
            results[provider] = {"status": "tanpa_sumber", "text": None}
            continue
        try:
            answer = choose_excerpt(pesan.teks, hasil["jawaban"], provider)
            results[provider] = {"status": "ok" if answer else "tanpa_kutipan", "text": answer}
        except ProviderUnavailable:
            results[provider] = {"status": "belum_diatur", "text": None}
        except Exception:
            results[provider] = {"status": "gagal", "text": None}
    return {"sources": hasil["sumber"], "results": results}
