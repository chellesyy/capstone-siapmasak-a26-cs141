import os
from typing import List, Optional

from pydantic import BaseModel

import rag


class MenuJumlah(BaseModel):
    menu: str
    porsi: int


class RekapMinggu(BaseModel):
    periode: str
    jumlah_laporan: int
    total_omzet: int
    total_belanja: int
    menu_terlaris: List[MenuJumlah] = []
    menu_sisa_terbanyak: List[MenuJumlah] = []


def rupiah(n):
    return "Rp" + f"{n:,}".replace(",", ".")


def ringkasan_angka(r):
    teks = (f"Periode {r.periode}: {r.jumlah_laporan} laporan masuk. "
            f"Omzet {rupiah(r.total_omzet)}, belanja bahan {rupiah(r.total_belanja)}.")
    if r.menu_terlaris:
        teks += " Menu terlaris: " + ", ".join(f"{m.menu} ({m.porsi} porsi)" for m in r.menu_terlaris) + "."
    if r.menu_sisa_terbanyak:
        teks += " Sisa terbanyak: " + ", ".join(f"{m.menu} ({m.porsi} porsi)" for m in r.menu_sisa_terbanyak) + "."
    return teks


def ringkas(r):
    angka = ringkasan_angka(r)
    prompt = (
        "Tulis satu paragraf pendek (maksimal 4 kalimat) dalam bahasa Indonesia untuk pemilik "
        "restoran, merangkum rekap mingguan di bawah. Hanya pakai angka yang tertulis. Jangan "
        "menambah angka, penyebab, atau saran yang tidak ada di data.\n\nDATA:\n" + angka
    )
    try:
        teks = rag.klien().models.generate_content(
            model=os.environ["GEMINI_MODEL"].strip(), contents=prompt).text.strip()
        if teks:
            return {"ringkasan": teks, "sumber": "gemini"}
    except Exception as e:
        print("Ringkasan error:", type(e).__name__, str(e)[:200])
    return {"ringkasan": angka, "sumber": "angka"}