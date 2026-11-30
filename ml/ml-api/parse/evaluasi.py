"""Evaluasi model pembaca laporan pada file jsonl (punya 'teks' dan 'target').

    python -m parse.evaluasi data/validasi.jsonl
    python -m parse.evaluasi data/uji_manusia.jsonl --tampilkan-salah 5

Ukuran yang dipakai:
- field benar  : persen field emas (omzet, belanja, dimasak, sisa, jam habis, kiriman) yang tepat
- menu lebih   : jumlah menu yang ditebak padahal tidak ada di laporan
- laporan benar: persen laporan yang SEMUA field-nya tepat
"""
import argparse
import json
from pathlib import Path

from .aturan import parse_aturan

def _bilstm(varian):
    def jalankan(teks, tanggal=None, cabang_id=None):
        from .bilstm import parse_bilstm  # TensorFlow hanya dimuat kalau dipakai
        return parse_bilstm(teks, tanggal, cabang_id, varian)
    return jalankan


MODEL = {"aturan": parse_aturan, "bilstm": _bilstm("kata_karakter"), "bilstm_kata": _bilstm("kata")}


def bandingkan(pred: dict, emas: dict) -> tuple[int, int, int]:
    """-> (field benar, total field emas, menu lebih)."""
    benar = total = 0
    for k in ("omzet", "belanja"):
        if emas[k] is not None:
            total += 1
            benar += pred.get(k) == emas[k]

    item_pred = {i["menu_id"]: i for i in pred.get("items", [])}
    for item in emas["items"]:
        p = item_pred.get(item["menu_id"], {})
        for k in ("dimasak", "sisa", "jam_habis"):
            if item[k] is not None:
                total += 1
                benar += p.get(k) == item[k]
    lebih = len(set(item_pred) - {i["menu_id"] for i in emas["items"]})

    kir_pred = {(k["bahan"], k["jumlah"], k["satuan"]) for k in pred.get("kiriman_induk", [])}
    for k in emas["kiriman_induk"]:
        total += 1
        benar += (k["bahan"], k["jumlah"], k["satuan"]) in kir_pred
    return benar, total, lebih


def evaluasi(path: Path, nama_model: str, tampilkan_salah: int = 0) -> dict:
    fungsi = MODEL[nama_model]
    benar = total = lebih = laporan_benar = n = 0
    contoh_salah = []
    for baris in path.read_text(encoding="utf-8").splitlines():
        c = json.loads(baris)
        emas = c["target"]
        pred = fungsi(c["teks"], emas["tanggal"], emas["cabang_id"])
        b, t, l = bandingkan(pred, emas)
        benar, total, lebih, n = benar + b, total + t, lebih + l, n + 1
        if b == t and l == 0:
            laporan_benar += 1
        elif len(contoh_salah) < tampilkan_salah:
            contoh_salah.append((c["teks"], pred, emas))

    hasil = {
        "model": nama_model,
        "jumlah_laporan": n,
        "field_benar_persen": round(100 * benar / max(total, 1), 1),
        "menu_lebih": lebih,
        "laporan_benar_persen": round(100 * laporan_benar / max(n, 1), 1),
    }
    for teks, pred, emas in contoh_salah:
        print("-" * 60 + f"\n{teks}\n  tebakan: {json.dumps(pred['items'], ensure_ascii=False)}"
              f"\n  benar  : {json.dumps(emas['items'], ensure_ascii=False)}")
    return hasil


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("file", type=Path)
    ap.add_argument("--model", default="aturan", choices=list(MODEL))
    ap.add_argument("--tampilkan-salah", type=int, default=0)
    args = ap.parse_args()
    hasil = evaluasi(args.file, args.model, args.tampilkan_salah)
    print("\n| Model | Laporan | Field benar | Menu lebih | Laporan benar semua |")
    print("| --- | --- | --- | --- | --- |")
    print(f"| {hasil['model']} | {hasil['jumlah_laporan']} | {hasil['field_benar_persen']}% "
          f"| {hasil['menu_lebih']} | {hasil['laporan_benar_persen']}% |")


if __name__ == "__main__":
    main()
