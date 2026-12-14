"""Slot untuk intent tanya_angka: menu, waktu, cabang (berbasis aturan + daftar menu pembaca laporan).

    "sisa rendang kmrn brp di cab 3" -> {"menu_id": "rendang", "waktu": "kemarin", "cabang_id": 3}
"""
import re

from parse.menu import ALIAS, PANJANG_ALIAS_MAKS, cari_menu

# urutan penting: frasa yang lebih khusus dicek dulu
POLA_WAKTU = [
    ("minggu_ini", r"\b(minggu ini|mg ini|mgg ini|pekan ini|seminggu)\b"),
    ("bulan_ini", r"\b(bulan ini|bln ini|sebulan)\b"),
    ("kemarin", r"\b(kemarin|kemaren|kmrn|kmarin|kmren|patang)\b"),
    ("hari_ini", r"\b(hari ini|hr ini|hri ini|tadi|sekarang|skrg|kini)\b"),
]
POLA_CABANG = re.compile(r"\bcab(?:ang)?\.?\s*(\d)\b")
JUMLAH_CABANG = 4


def cari_waktu(teks: str) -> str | None:
    for nama, pola in POLA_WAKTU:
        if re.search(pola, teks):
            return nama
    return None


def cari_cabang(teks: str) -> int | None:
    m = POLA_CABANG.search(teks)
    if m and 1 <= int(m.group(1)) <= JUMLAH_CABANG:
        return int(m.group(1))
    if re.search(r"\b(kampung|kampuang)\b", teks):
        return 4
    return None


def cari_menu_di_kalimat(teks: str) -> str | None:
    """Cari nama menu di dalam kalimat: frasa terpanjang dulu, persis lalu mirip (salah ketik)."""
    kata = re.findall(r"[a-z]+(?:\.[a-z]+)?", teks)
    for n in range(PANJANG_ALIAS_MAKS, 0, -1):
        for i in range(len(kata) - n + 1):
            frasa = " ".join(kata[i:i + n])
            if frasa in ALIAS:
                return ALIAS[frasa]
    for n in range(PANJANG_ALIAS_MAKS, 0, -1):
        for i in range(len(kata) - n + 1):
            frasa = " ".join(kata[i:i + n])
            if len(frasa) >= 5:  # kata pendek terlalu mudah tertukar
                menu_id, _ = cari_menu(frasa, batas=85)
                if menu_id:
                    return menu_id
    return None


def cari_slot(teks: str) -> dict:
    teks = " ".join(teks.lower().split())
    return {"menu_id": cari_menu_di_kalimat(teks), "waktu": cari_waktu(teks), "cabang_id": cari_cabang(teks)}
