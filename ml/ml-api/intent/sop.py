"""Jawaban SOP: cari paragraf SOP yang paling mirip dengan pertanyaan (retrieval TF-IDF, tanpa LLM).

Dokumen SOP disimpan di intent/sop/*.md. Satu paragraf = satu potongan jawaban.
TF-IDF memakai potongan huruf (3-5 huruf) supaya salah ketik dan singkatan tetap cocok.
"""
import re
from pathlib import Path

FOLDER_CONTOH = Path(__file__).parent / "sop"
FOLDER_TIM = Path(__file__).resolve().parents[3] / "ml-api" / "intent" / "sop"
TOPIK = {"penyimpanan": "sop_penyimpanan.md", "jual_besok": "sop_menu_dijual_besok.md"}
SKOR_MIN = 0.12
JAWABAN_KOSONG = "Maaf, pertanyaan ini belum ada di SOP. Silakan tanyakan langsung ke pemilik."


def _bersihkan(teks: str) -> str:
    teks = re.sub(r"^#+\s*", "", teks, flags=re.M)
    teks = re.sub(r"^[-*]\s+", "", teks, flags=re.M)
    return " ".join(teks.replace("**", "").split())


class PencariSOP:
    def __init__(self, folder: Path | None = None):
        from sklearn.feature_extraction.text import TfidfVectorizer

        folder = folder or (FOLDER_TIM if any(FOLDER_TIM.glob("*.md")) else FOLDER_CONTOH)
        self.potongan: list[tuple[str, str, str]] = []
        self.status: dict[str, str] = {}
        for f in sorted(folder.glob("*.md")):
            judul = ""
            teks = f.read_text(encoding="utf-8")
            if re.search(r"^Status:\s*(?:draft|draf)\b", teks, flags=re.M | re.I):
                self.status[f.name] = "draf"
            for blok in re.split(r"\n\s*\n", teks):
                blok = blok.strip()
                if not blok or blok.startswith(">") or blok.lower().startswith("status:"):
                    continue
                if blok.startswith("#") and "\n" not in blok:
                    judul = _bersihkan(blok)
                    continue
                self.potongan.append((f.name, _bersihkan(blok), judul))
        if not self.potongan:
            raise FileNotFoundError(f"Belum ada dokumen SOP di {folder}")
        self.vektor = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True)
        self.matriks = self.vektor.fit_transform([f"{j} {isi}" for _, isi, j in self.potongan])

    def jawab(self, pertanyaan: str, topik: str | None = None, menu: str | None = None) -> dict:
        from sklearn.metrics.pairwise import cosine_similarity

        sumber = TOPIK.get(topik)
        nama_menu = re.findall(r"\w+", menu.lower()) if menu else []
        calon = []
        for i, (nama, isi, _) in enumerate(self.potongan):
            if sumber and nama not in (sumber, "contoh_sop.md"):
                continue
            if nama_menu:
                paragraf = " " + " ".join(re.findall(r"\w+", isi.lower())) + " "
                if " " + " ".join(nama_menu) + " " not in paragraf:
                    continue
            calon.append(i)
        if not calon:
            return {"jawaban": JAWABAN_KOSONG, "sumber": [], "skor": 0.0}

        skor = cosine_similarity(self.vektor.transform([pertanyaan.lower()]), self.matriks[calon])[0]
        terbaik = int(skor.argmax())
        nilai = round(float(skor[terbaik]), 3)
        if skor[terbaik] < SKOR_MIN:
            return {"jawaban": JAWABAN_KOSONG, "sumber": [], "skor": nilai}
        nama, isi, _ = self.potongan[calon[terbaik]]
        return {"jawaban": isi, "sumber": [nama], "skor": nilai, "status_sop": self.status.get(nama)}


_pencari: PencariSOP | None = None


def muat_pencari() -> PencariSOP:
    global _pencari
    if _pencari is None:
        _pencari = PencariSOP()
    return _pencari
