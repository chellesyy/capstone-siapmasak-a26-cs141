"""Endpoint mock Minggu 1: membalas contoh JSON dari kontrak (belum pakai model)."""
from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from rag import jawab
from intent_model import klasifikasi
from ringkasan import RekapMinggu, ringkas

router = APIRouter(prefix="/v1")


class Pesan(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    teks: str = Field(min_length=1, examples=["sisa rendang kemarin berapa?"])

@router.post("/ringkasan")
def ringkasan(rekap: RekapMinggu):
    return ringkas(rekap)

@router.post("/intent")
def intent(pesan: Pesan):
    return klasifikasi(pesan.teks)


@router.post("/tanya")
def tanya(pesan: Pesan):
    return jawab(pesan.teks)


# Dipakai saat router dijalankan sendiri, sebelum digabung ke main.py tim
app = FastAPI(title="SiapMasak - intent (mock)")
app.include_router(router)


@app.exception_handler(RequestValidationError)
def input_salah(request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=400, content={"error": "teks wajib diisi"})