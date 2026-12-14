import os
import re
from pathlib import Path

import chromadb
from dotenv import load_dotenv
from google import genai

FOLDER = Path(__file__).parent
load_dotenv(FOLDER / ".env")
JARAK_MAKS = 0.5   # nilai awal; disesuaikan setelah uji
TIDAK_ADA = "Belum ada di SOP, tanyakan ke pemilik."


_klien = None


def klien():
    global _klien
    if _klien is None:
        _klien = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
    return _klien

def embed(daftar):
    hasil = klien().models.embed_content(
        model=os.environ.get("GEMINI_EMBED_MODEL", "gemini-embedding-001"), contents=daftar)
    return [e.values for e in hasil.embeddings]


def potong():
    """Satu potongan = satu paragraf, diawali judul dokumen."""
    for berkas in sorted((FOLDER / "sop").glob("*.md")):
        paragraf = [p.strip() for p in re.split(r"\n\s*\n", berkas.read_text(encoding="utf-8"))]
        judul = paragraf[0].lstrip("# ").strip()
        for i, p in enumerate(paragraf[1:], 1):
            if p and not p.startswith("Status:"):
                yield f"{berkas.name}-{i}", f"{judul}. {p}", berkas.name


def db():
    return chromadb.PersistentClient(path=str(FOLDER / "chroma_db"))


def bangun_indeks():
    try:
        db().delete_collection("sop")
    except Exception:
        pass
    kol = db().create_collection("sop", metadata={"hnsw:space": "cosine"})
    data = list(potong())
    kol.add(ids=[d[0] for d in data], documents=[d[1] for d in data],
            embeddings=embed([d[1] for d in data]), metadatas=[{"sumber": d[2]} for d in data])
    return len(data)


def jawab(pertanyaan):
    try:
        hasil = db().get_collection("sop").query(query_embeddings=embed([pertanyaan]), n_results=3)
        cocok = [(d, m["sumber"]) for d, j, m in
                 zip(hasil["documents"][0], hasil["distances"][0], hasil["metadatas"][0])
                 if j <= JARAK_MAKS]
        if not cocok:
            return {"jawaban": TIDAK_ADA, "sumber": []}
        konteks = "\n".join(f"- {d}" for d, _ in cocok)
        prompt = ("Jawab pertanyaan hanya dari dokumen SOP di bawah, singkat, dalam bahasa Indonesia. "
                  "Anggap kata yang maknanya berdekatan (misalnya stok, sisa, sisa menu, laporan harian) "
                  "sebagai topik yang sama dengan isi dokumen, selama dokumen memang membahas hal itu. "
                  "Jika jawabannya tidak ada di dokumen, jawab persis: " + TIDAK_ADA +
                  " Jika dokumen menyebut 'perlu dicek', katakan bahwa aturan itu belum dikonfirmasi pemilik.\n\n"
                  f"Dokumen:\n{konteks}\n\nPertanyaan: {pertanyaan}")
        teks = klien().models.generate_content(
            model=os.environ["GEMINI_MODEL"], contents=prompt).text.strip()
        if teks.lower().startswith("belum ada di sop"):
            return {"jawaban": TIDAK_ADA, "sumber": []}
        return {"jawaban": teks, "sumber": sorted({s for _, s in cocok})}
    except Exception as e:
        print("RAG error:", type(e).__name__, str(e)[:300])
        return {"jawaban": "Maaf, sistem sedang gangguan. Coba lagi nanti.", "sumber": []}