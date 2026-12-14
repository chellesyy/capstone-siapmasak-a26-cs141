"""SIDE QUEST: foto buku laporan -> teks (OCR pralatih Gemini).

Hanya MENYALIN tulisan di foto menjadi teks. Membaca isi laporan (menu, sisa, dsb)
tetap dikerjakan model buatan tim (model B / model A) lewat pipeline yang sama.

Butuh GEMINI_API_KEY di .env. Untuk demo, pakai foto tulisan buatan tim, bukan foto
buku asli rumah makan, kecuali pemilik sudah mengizinkan.
"""
import base64
import os

PERINTAH_OCR = (
    "Salin semua tulisan tangan di foto ini PERSIS seperti tertulis, baris demi baris. "
    "Jangan membetulkan ejaan, jangan menghitung, jangan menambah penjelasan. "
    "Kalau ada kata yang tidak terbaca, tulis [?]."
)


class OCRTidakTersedia(RuntimeError):
    pass


def foto_ke_teks(gambar_base64: str, mime: str = "image/jpeg") -> str:
    kunci = os.getenv("GEMINI_API_KEY")
    if not kunci:
        raise OCRTidakTersedia("GEMINI_API_KEY belum diisi di .env")
    try:
        from google import genai
        from google.genai import types
    except ImportError as e:
        raise OCRTidakTersedia("Paket google-genai belum terpasang: pip install google-genai") from e

    with genai.Client(api_key=kunci, http_options=types.HttpOptions(timeout=60000)) as klien:
        hasil = klien.models.generate_content(
            model=os.getenv("GEMINI_MODEL") or "gemini-3.5-flash-lite",
            contents=[types.Part.from_bytes(data=base64.b64decode(gambar_base64), mime_type=mime), PERINTAH_OCR],
        )
    return (hasil.text or "").strip()
