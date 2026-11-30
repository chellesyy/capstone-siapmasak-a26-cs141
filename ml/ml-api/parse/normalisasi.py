"""Alat bantu teks: memecah pesan jadi token, mengubah angka uang dan jam.

Tokenisasi ini dipakai di SEMUA tempat (generator, model A, model B, API)
supaya token di data latih sama persis dengan token saat dipakai.
"""
import re

NL = "<nl>"  # penanda pindah baris di dalam pesan

_TOKEN_RE = re.compile(
    r"""
    \d+(?:[.,:]\d+)*(?:rb|ribu|jt|juta|k(?![a-z]))?   # angka: 30, 2.450.000, 7.30, 800rb, 2,45jt, 800k
    | [a-z]+(?:\.[a-z]+)*                              # kata: rendang, a.bakar
    | [^\s\w]                                          # tanda baca satu per satu
    """,
    re.VERBOSE,
)

_PENGALI = {"rb": 1_000, "ribu": 1_000, "k": 1_000, "jt": 1_000_000, "juta": 1_000_000}


def tokenisasi_baris(baris: str) -> list[str]:
    return _TOKEN_RE.findall(baris.lower())


def tokenisasi(teks: str) -> list[str]:
    """Pesan -> token. Baris dipisah dengan token <nl>, baris kosong dibuang."""
    token: list[str] = []
    for baris in teks.splitlines():
        bagian = tokenisasi_baris(baris)
        if not bagian:
            continue
        if token:
            token.append(NL)
        token.extend(bagian)
    return token


def adalah_angka(tok: str) -> bool:
    return tok[:1].isdigit()


def ke_angka(teks: str) -> int | None:
    """'2.450.000' -> 2450000, '800rb' -> 800000, '2,45jt' -> 2450000, '800 ribu' -> 800000."""
    t = teks.lower().replace(" ", "")
    m = re.fullmatch(r"(\d+(?:[.,]\d+)*)(rb|ribu|jt|juta|k)?", t)
    if not m:
        return None
    angka, akhiran = m.groups()
    try:
        if akhiran in ("jt", "juta"):
            return round(float(angka.replace(",", ".")) * _PENGALI[akhiran])
        if akhiran:  # rb, ribu, k: titik = pemisah ribuan, koma = desimal
            return round(float(angka.replace(".", "").replace(",", ".")) * _PENGALI[akhiran])
        return int(angka.replace(".", "").replace(",", ""))
    except ValueError:
        return None


def ke_jumlah(teks: str) -> int | float | None:
    """Jumlah bahan: '10' -> 10, '1,5' -> 1.5."""
    try:
        nilai = float(teks.replace(",", "."))
    except ValueError:
        return None
    return int(nilai) if nilai.is_integer() else nilai


def ke_jam(teks: str) -> str | None:
    """'7.30' -> '19:30', '20.00' -> '20:00', '8' -> '20:00'.

    Rumah makan buka pagi sampai malam, jadi lauk yang habis 'jam 7' artinya 19:00.
    Jam 1-10 dianggap malam (+12).
    """
    m = re.fullmatch(r"(\d{1,2})(?:[.:](\d{1,2}))?", teks.strip())
    if not m:
        return None
    jam, menit = int(m.group(1)), int(m.group(2) or 0)
    if 1 <= jam <= 10:
        jam += 12
    if jam > 23 or menit > 59:
        return None
    return f"{jam:02d}:{menit:02d}"
