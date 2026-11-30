"""Alat bantu melabeli data uji dari manusia (pesan yang ditulis teman).

1) Kumpulkan pesan di data/pesan_uji.txt, pisahkan tiap pesan dengan baris '---'.
2) Buat file CSV untuk dilabeli (label awal diisi otomatis oleh model A, tinggal dikoreksi):
       python -m parse.alat_label template data/pesan_uji.txt data/uji_manusia_label.csv
3) Buka CSV di Excel, betulkan kolom 'label'. Label yang boleh: lihat DAFTAR_LABEL di pipeline.py.
4) Ubah jadi jsonl untuk evaluasi:
       python -m parse.alat_label jsonl data/pesan_uji.txt data/uji_manusia_label.csv data/uji_manusia.jsonl
"""
import csv
import json
import sys
from pathlib import Path

from .aturan import beri_label
from .normalisasi import tokenisasi
from .pipeline import DAFTAR_LABEL, labels_ke_json

KOLOM = ["pesan_id", "no", "token", "label"]


def baca_pesan(path: Path) -> list[str]:
    isi = path.read_text(encoding="utf-8")
    return [p.strip() for p in isi.split("\n---") if p.strip().strip("-").strip()]


def buat_template(path_pesan: Path, path_csv: Path):
    pesan = baca_pesan(path_pesan)
    with path_csv.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(KOLOM)
        for pid, teks in enumerate(pesan, 1):
            tokens = tokenisasi(teks)
            for no, (tok, lab) in enumerate(zip(tokens, beri_label(tokens)), 1):
                w.writerow([pid, no, tok, lab])
    print(f"{len(pesan)} pesan -> {path_csv}. Buka di Excel dan koreksi kolom 'label'.")


def ke_jsonl(path_pesan: Path, path_csv: Path, path_keluar: Path):
    pesan = baca_pesan(path_pesan)
    label_per_pesan: dict[int, list[tuple[str, str]]] = {}
    with path_csv.open(encoding="utf-8-sig") as f:
        for baris in csv.DictReader(f, delimiter=";"):
            lab = baris["label"].strip().upper() or "O"
            if lab not in DAFTAR_LABEL:
                sys.exit(f"Label tidak dikenal di pesan {baris['pesan_id']} no {baris['no']}: '{lab}'")
            label_per_pesan.setdefault(int(baris["pesan_id"]), []).append((baris["token"], lab))

    with path_keluar.open("w", encoding="utf-8") as f:
        for pid, teks in enumerate(pesan, 1):
            tokens = tokenisasi(teks)
            pasangan = label_per_pesan.get(pid, [])
            if [t for t, _ in pasangan] != tokens:
                sys.exit(f"Token pesan {pid} di CSV tidak sama dengan teks. Jangan ubah kolom 'token'.")
            labels = [l for _, l in pasangan]
            target = labels_ke_json(tokens, labels)
            f.write(json.dumps({"teks": teks, "tokens": tokens, "labels": labels, "target": target},
                               ensure_ascii=False) + "\n")
    print(f"{len(pesan)} pesan -> {path_keluar}")


if __name__ == "__main__":
    perintah, *arg = sys.argv[1:] or ["bantuan"]
    if perintah == "template" and len(arg) == 2:
        buat_template(Path(arg[0]), Path(arg[1]))
    elif perintah == "jsonl" and len(arg) == 3:
        ke_jsonl(Path(arg[0]), Path(arg[1]), Path(arg[2]))
    else:
        print(__doc__)
