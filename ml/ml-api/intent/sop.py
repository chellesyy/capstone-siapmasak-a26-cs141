"""Jawaban SOP: cari paragraf SOP yang paling mirip dengan pertanyaan (retrieval TF-IDF, tanpa LLM).

Dokumen SOP disimpan di intent/sop/*.md. Satu paragraf = satu potongan jawaban.
TF-IDF memakai potongan huruf (3-5 huruf) supaya salah ketik dan singkatan tetap cocok.
"""
import re
from pathlib import Path

FOLDER_SOP = Path(__file__).parent / "sop"
SKOR_MIN = 0.12
JAWABAN_KOSONG = "Maaf, pertanyaan ini belum ada di SOP. Silakan tanyakan langsung ke pemilik."


def _bersihkan(teks: str) -> str:
    teks = re.sub(r"^#+\s*", "", teks, flags=re.M)
    teks = re.sub(r"^[-*]\s+", "", teks, flags=re.M)
    return " ".join(teks.replace("**", "").split())


class PencariSOP:
    def __init__(self, folder: Path = FOLDER_SOP):
        from sklearn.feature_extraction.text import TfidfVectorizer

        self.potongan: list[tuple[str, str, str]] = []  # (nama file, isi, judul bagian)
        for f in sorted(folder.glob("*.md")):
            judul = ""
            for blok in re.split(r"\n\s*\n", f.read_text(encoding="utf-8")):
                blok = blok.strip()
                if not blok or blok.startswith(">"):  # catatan untuk tim, bukan isi SOP
                    continue
                if blok.startswith("#") and "\n" not in blok:
                    judul = _bersihkan(blok)
                    continue
                self.potongan.append((f.name, _bersihkan(blok), judul))
        if not self.potongan:
            raise FileNotFoundError(f"Belum ada dokumen SOP di {folder}")
        self.vektor = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True)
        self.matriks = self.vektor.fit_transform([f"{j} {isi}" for _, isi, j in self.potongan])

    def jawab(self, pertanyaan: str) -> dict:
        from sklearn.metrics.pairwise import cosine_similarity

        skor = cosine_similarity(self.vektor.transform([pertanyaan.lower()]), self.matriks)[0]
        i = int(skor.argmax())
        if skor[i] < SKOR_MIN:
            return {"jawaban": JAWABAN_KOSONG, "sumber": [], "skor": round(float(skor[i]), 3)}
        nama, isi, _ = self.potongan[i]
        return {"jawaban": isi, "sumber": [nama], "skor": round(float(skor[i]), 3)}


_pencari: PencariSOP | None = None


def muat_pencari() -> PencariSOP:
    global _pencari
    if _pencari is None:
        _pencari = PencariSOP()
    return _pencari
