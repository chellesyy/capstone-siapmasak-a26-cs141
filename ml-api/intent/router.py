"""Endpoint mock Minggu 1: membalas contoh JSON dari kontrak (belum pakai model)."""
from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

router = APIRouter(prefix="/v1")


class Pesan(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    teks: str = Field(min_length=1, examples=["sisa rendang kemarin berapa?"])


@router.post("/intent")
def intent(pesan: Pesan):
    return {
        "intent": "tanya_angka",
        "skor": 0.88,
        "slot": {"menu_id": "rendang", "waktu": "kemarin", "cabang_id": None},
    }


@router.post("/tanya")
def tanya(pesan: Pesan):
    return {
        "jawaban": "Gulai tidak boleh dijual besok. Sisa dicatat lalu dibuang.",
        "sumber": ["sop_penyimpanan.md"],
    }


# Dipakai saat router dijalankan sendiri, sebelum digabung ke main.py tim
app = FastAPI(title="SiapMasak - intent (mock)")
app.include_router(router)


@app.exception_handler(RequestValidationError)
def input_salah(request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=400, content={"error": "teks wajib diisi"})