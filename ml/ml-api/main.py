"""SiapMasak ML API. Jalankan dari folder ml-api:

    uvicorn main:app --reload --port 8000

Dokumentasi otomatis (Swagger): http://localhost:8000/docs
"""
import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI

load_dotenv()

from routers import forecast, intent, operations, parse  # noqa: E402  (setelah .env dimuat)


@asynccontextmanager
async def lifespan(_app):
    # Muat model BiLSTM saat server dinyalakan, supaya permintaan pertama tidak menunggu TensorFlow (~20 detik)
    if os.getenv("PARSE_ENGINE", "aturan") == "bilstm":
        try:
            from parse.bilstm import muat_pembaca

            muat_pembaca().parse("rendang masak 1 sisa 0")
        except FileNotFoundError as e:
            print(f"Peringatan: {e}")
    yield


app = FastAPI(title="SiapMasak ML API", version="0.1.0", lifespan=lifespan,
              description="Model pembaca laporan, intent, dan rencana masak untuk SiapMasak.")
app.include_router(parse.router, prefix="/v1")
app.include_router(forecast.router, prefix="/v1")
app.include_router(intent.router, prefix="/v1")
app.include_router(operations.router, prefix="/v1")


@app.get("/", tags=["status"])
def status():
    return {"status": "ok", "layanan": "siapmasak-ml-api"}
