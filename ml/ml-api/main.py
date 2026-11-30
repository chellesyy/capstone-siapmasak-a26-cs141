"""SiapMasak ML API. Jalankan dari folder ml-api:

    uvicorn main:app --reload --port 8000

Dokumentasi otomatis (Swagger): http://localhost:8000/docs
Router intent (Reins) ditambahkan di sini saat minggu 3.
"""
from dotenv import load_dotenv
from fastapi import FastAPI

load_dotenv()

from routers import forecast, parse  # noqa: E402  (setelah .env dimuat)

app = FastAPI(title="SiapMasak ML API", version="0.1.0",
              description="Model pembaca laporan, intent, dan rencana masak untuk SiapMasak.")
app.include_router(parse.router, prefix="/v1")
app.include_router(forecast.router, prefix="/v1")


@app.get("/", tags=["status"])
def status():
    return {"status": "ok", "layanan": "siapmasak-ml-api"}
