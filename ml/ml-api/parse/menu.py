"""Daftar menu dan nama lain (alias) yang biasa ditulis pelapor.

SEMENTARA: daftar final harus mengikuti menu asli rumah makan (tanya Pak Zakrimal / Dila).
`menu_id` harus sama dengan tabel `menu` di database.
"""
from rapidfuzz import fuzz, process

MENU: dict[str, tuple[str, list[str]]] = {
    "rendang": ("Rendang", ["rendang", "randang", "rdg", "rndg", "rendang daging"]),
    "gulai_ikan": ("Gulai Ikan", ["gulai ikan", "gulai", "gule ikan", "gl ikan", "gulai ikn", "gulai ikan kakap",
                                  "gulai kakap"]),
    "gulai_ayam": ("Gulai Ayam", ["gulai ayam", "gule ayam", "gl ayam", "gulai aym"]),
    "gulai_tunjang": ("Gulai Tunjang", ["gulai tunjang", "tunjang", "gl tunjang"]),
    "ayam_bakar": ("Ayam Bakar", ["ayam bakar", "ayam bkr", "aym bakar", "a.bakar"]),
    "ayam_goreng": ("Ayam Goreng", ["ayam goreng", "ayam grg", "aym goreng", "a.goreng"]),
    "ayam_pop": ("Ayam Pop", ["ayam pop", "aym pop", "ayampop"]),
    "ikan_bakar": ("Ikan Bakar", ["ikan bakar", "ikan bkr", "ikn bakar", "i.bakar"]),
    "ikan_goreng": ("Ikan Goreng", ["ikan goreng", "ikan grg", "ikn goreng"]),
    "dendeng_balado": ("Dendeng Balado", ["dendeng balado", "dendeng", "dendeng bld"]),
    "telur_balado": ("Telur Balado", ["telur balado", "telor balado", "telur", "telor"]),
    "perkedel": ("Perkedel", ["perkedel", "pergedel", "prkdl"]),
    "gulai_nangka": ("Gulai Nangka", ["gulai nangka", "nangka", "sayur nangka"]),
}

ALIAS: dict[str, str] = {a: mid for mid, (_, alias) in MENU.items() for a in alias}
_DAFTAR_ALIAS = list(ALIAS)
PANJANG_ALIAS_MAKS = max(len(a.split()) for a in ALIAS)

BATAS_SKOR = 80


def cari_menu(nama: str, batas: float = BATAS_SKOR) -> tuple[str | None, float]:
    """Nama menu yang ditulis pelapor -> (menu_id, skor 0-100). None kalau tidak yakin."""
    nama = " ".join(nama.lower().split())
    if nama in ALIAS:
        return ALIAS[nama], 100.0
    hasil = process.extractOne(nama, _DAFTAR_ALIAS, scorer=fuzz.ratio, score_cutoff=batas)
    if hasil is None:
        return None, 0.0
    return ALIAS[hasil[0]], float(hasil[1])
