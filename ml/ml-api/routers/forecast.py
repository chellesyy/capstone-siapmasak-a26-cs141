"""Endpoint /v1/forecast: saran porsi masak per menu untuk satu cabang (bagian Fadilah)."""
import datetime as dt
import os
from typing import Literal
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(tags=["forecast"])
_AKAR_ML = Path(__file__).resolve().parents[1]
_peramal = None


class ForecastIn(BaseModel):
    cabang_id: int = Field(ge=1, examples=[2])
    tanggal: dt.date = Field(examples=["2026-11-30"])
    mode: Literal["hemat", "seimbang"] | None = Field(
        default=None, description="hemat = kurangi bahan terbuang (bawaan), seimbang = total rugi terkecil")


class Rencana(BaseModel):
    menu_id: str
    saran_masak: int
    batas_bawah: int
    batas_atas: int


class ForecastOut(BaseModel):
    cabang_id: int
    tanggal: dt.date
    model: str
    rencana: list[Rencana]


def _muat():
    global _peramal
    if _peramal is None:
        from forecast.prediksi import Peramal

        folder_model = Path(os.getenv("FORECAST_MODEL_DIR", _AKAR_ML / "forecast/model"))
        folder_seed = Path(os.getenv("FORECAST_SEED_DIR", _AKAR_ML.parent / "data/seed"))
        if not (folder_model / "meta.json").exists():
            raise HTTPException(503, f"Model belum ada di {folder_model}. Jalankan: python -m forecast.latih")
        _peramal = Peramal(folder_model, folder_seed)
    return _peramal


@router.post("/forecast", response_model=ForecastOut, summary="Saran porsi masak untuk satu cabang")
def forecast(body: ForecastIn):
    from forecast.prediksi import DataKurang

    try:
        mode = body.mode or os.getenv("FORECAST_MODE", "hemat")
        return _muat().rencana(body.cabang_id, body.tanggal.isoformat(), mode)
    except DataKurang as e:
        raise HTTPException(422, str(e)) from e
