"""Model A (pembanding): pemberi label berbasis aturan / kata kunci.

Tidak belajar dari data. Hanya mengenali nama menu yang PERSIS ada di daftar
alias dan pola kata kunci yang umum. Kelemahannya (salah ketik, urutan aneh)
menjadi alasan kenapa model B (BiLSTM) dibutuhkan.
"""
from .menu import ALIAS, PANJANG_ALIAS_MAKS
from .normalisasi import NL, adalah_angka, tokenisasi
from .pipeline import labels_ke_json

KUNCI_OMZET = {"omzet", "omset", "pendapatan", "penjualan", "pemasukan", "jual"}
KUNCI_BELANJA = {"belanja", "blnj", "pengeluaran", "belanjaan"}
KUNCI_MASAK = {"masak", "msk", "dimasak", "buat", "bikin"}
KUNCI_SISA = {"sisa", "ssa", "sisah", "tinggal"}
KUNCI_HABIS = {"habis", "hbs", "abis", "ludes"}
KUNCI_JAM = {"jam", "jm", "pkl", "pukul"}
KUNCI_KIRIMAN = {"induk", "kiriman", "pusat"}
BAHAN = {"ikan", "ayam", "daging", "cabe", "bawang", "beras", "santan", "telur", "kelapa", "tunjang"}
SATUAN = {"kg", "ekor", "ons", "karung", "liter", "bks", "butir", "papan", "ikat"}
LEWATI = {":", "rp", ".", "=", "-"}


def _baris(tokens):
    awal = 0
    for i, t in enumerate(tokens + [NL]):
        if t == NL:
            yield awal, i
            awal = i + 1


def _angka_berikut(tokens, i, akhir):
    """Indeks angka pertama setelah i (melewati ':' 'rp' dsb), atau None."""
    j = i + 1
    while j < akhir and tokens[j] in LEWATI:
        j += 1
    return j if j < akhir and adalah_angka(tokens[j]) else None


def beri_label(tokens: list[str]) -> list[str]:
    labels = ["O"] * len(tokens)

    def tandai(i, jenis):
        labels[i] = f"B-{jenis}"
        if i + 1 < len(tokens) and tokens[i + 1] in ("ribu", "juta"):
            labels[i + 1] = f"I-{jenis}"

    for awal, akhir in _baris(tokens):
        baris = tokens[awal:akhir]
        if any(t in KUNCI_KIRIMAN for t in baris):
            for i in range(awal, akhir):
                if tokens[i] in BAHAN:
                    labels[i] = "B-BAHAN"
                elif adalah_angka(tokens[i]):
                    labels[i] = "B-JUMLAH"
                elif tokens[i] in SATUAN:
                    labels[i] = "B-SATUAN"
            continue

        # 1. nama menu: cocokkan potongan 3, 2, lalu 1 kata yang persis ada di alias
        i = awal
        while i < akhir:
            for n in range(PANJANG_ALIAS_MAKS, 0, -1):
                if i + n <= akhir and " ".join(tokens[i:i + n]) in ALIAS:
                    labels[i] = "B-MENU"
                    for k in range(i + 1, i + n):
                        labels[k] = "I-MENU"
                    i += n - 1
                    break
            i += 1

        # 2. angka setelah kata kunci
        ada_menu_sebelumnya = False
        for i in range(awal, akhir):
            t = tokens[i]
            if labels[i] == "B-MENU":
                ada_menu_sebelumnya = True
                j = i + 1
                while j < akhir and labels[j] == "I-MENU":
                    j += 1
                if j < akhir and adalah_angka(tokens[j]) and labels[j] == "O":
                    tandai(j, "DIMASAK")  # "rendang 30 ..."
                continue
            j = _angka_berikut(tokens, i, akhir)
            if j is None or labels[j] != "O":
                continue
            if t in KUNCI_OMZET:
                tandai(j, "OMZET")
            elif t in KUNCI_BELANJA:
                tandai(j, "BELANJA")
            elif t in KUNCI_MASAK:
                tandai(j, "DIMASAK")
            elif t in KUNCI_SISA and ada_menu_sebelumnya:
                tandai(j, "SISA")
            elif t in KUNCI_JAM or t in KUNCI_HABIS:
                tandai(j, "JAM")
            elif t == "dari":
                tandai(j, "DIMASAK")

        # "sisa rendang 4": angka langsung setelah menu tapi diawali kata sisa
        for i in range(awal, akhir):
            if tokens[i] in KUNCI_SISA and i + 1 < akhir and labels[i + 1] == "B-MENU":
                j = i + 2
                while j < akhir and labels[j] == "I-MENU":
                    j += 1
                if j < akhir and labels[j] == "B-DIMASAK":
                    labels[j] = "B-SISA"
    return labels


def parse_aturan(teks: str, tanggal=None, cabang_id=None) -> dict:
    tokens = tokenisasi(teks)
    labels = beri_label(tokens)
    return labels_ke_json(tokens, labels, tanggal, cabang_id, keyakinan=1.0)
