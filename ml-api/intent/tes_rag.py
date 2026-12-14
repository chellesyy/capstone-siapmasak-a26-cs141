import time
import rag

PERTANYAAN = [
    "Apakah gulai boleh dijual besok?",
    "Apakah rendang boleh dijual besok?",
    "Bagaimana cara melapor stok?",
    "Apa saja yang harus ada di laporan?",
    "Kalau laporan salah, bagaimana memperbaikinya?",
    "Bagaimana kiriman dari dapur induk dicatat?",
    "Kompor rusak, apa yang harus dilakukan?",
    "Sisa gulai disimpan bagaimana?",
    "Rendang tahan berapa hari?",
    "Harga rendang berapa?",
]

koleksi = rag.db().get_collection("sop")

for no, tanya in enumerate(PERTANYAAN, 1):
    jarak = koleksi.query(query_embeddings=rag.embed([tanya]), n_results=1)["distances"][0][0]
    hasil = rag.jawab(tanya)
    print(f"\n[{no}] {tanya}")
    print(f"    jarak terdekat : {jarak:.3f} (batas {rag.JARAK_MAKS})")
    print(f"    jawaban        : {hasil['jawaban']}")
    print(f"    sumber         : {hasil['sumber']}")
    time.sleep(2)