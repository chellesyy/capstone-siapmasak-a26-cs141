"""Generator data latih SINTETIS untuk model pembaca laporan.

Setiap pesan dibuat dari potongan-potongan (teks, label). Karena labelnya
ikut dibuat, kita tidak perlu melabeli ribuan pesan dengan tangan.

Jalankan dari folder ml-api:
    python -m parse.generator                    # 800 latih + 200 validasi
    python -m parse.generator --n-latih 2000 --seed 7
"""
import argparse
import datetime as dt
import json
import random
from pathlib import Path

from .menu import MENU, cari_menu
from .normalisasi import NL, tokenisasi, tokenisasi_baris
from .pipeline import labels_ke_json

KATA_MASAK = ["masak", "msk", "dimasak", "buat", "bikin"]
KATA_SISA = ["sisa", "ssa", "sisah", "tinggal"]
# kata kunci yang TIDAK PERNAH dipakai di data latih, khusus untuk set uji_gaya_baru
KATA_MASAK_BARU = ["dibuat", "produksi", "siapkan", "msak"]
KATA_SISA_BARU = ["sisanya", "tersisa", "lebihnya", "sesa"]
KATA_HABIS = ["habis", "hbs", "abis", "ludes"]
KATA_LAKU = ["laku", "terjual", "lk", "keluar"]
KATA_LAKU_BARU = ["laris", "trjual"]  # khusus uji_gaya_baru
TIDAK_TAHU = ["??", "?", "-"]
KATA_JAM = ["jam", "jm", "pkl", "pukul"]
KATA_PORSI = ["porsi", "prs", "ptg", "bks"]
KATA_OMZET = ["omzet", "omset", "omzet hari ini", "pendapatan", "penjualan", "total jual", "pemasukan"]
KATA_BELANJA = ["belanja", "blnj", "belanja pasar", "pengeluaran", "belanjaan", "modal belanja"]
KATA_KIRIMAN = ["kiriman induk", "kiriman dari induk", "dari induk", "kiriman pusat", "terima dari induk", "dikirim induk"]
BAHAN = {
    "ikan": ["kg", "ekor"], "ayam": ["ekor", "kg"], "daging": ["kg"], "cabe": ["kg", "ons"],
    "bawang": ["kg"], "beras": ["kg", "karung"], "santan": ["liter", "bks"], "telur": ["butir", "papan"],
    "kelapa": ["butir"], "tunjang": ["kg"],
}
HARI = ["senin", "selasa", "rabu", "kamis", "jumat", "sabtu", "minggu"]
PENUTUP = ["terima kasih", "trims pak", "mohon dicek", "wassalam", "sekian pak", "makasih"]
SELINGAN = ["hari ini rame", "hujan sepi pembeli", "listrik mati sebentar sore", "ada pesanan nasi kotak 20"]


# ---------- potongan teks ----------
# potongan = (teks, jenis_entitas_atau_None, nempel_ke_kiri)

def P(teks, jenis=None, nempel=False):
    return (teks, jenis, nempel)


def _salah_ketik(rng: random.Random, kata: str) -> str:
    if len(kata) < 4:
        return kata
    i = rng.randrange(1, len(kata) - 1)
    cara = rng.choice(["hapus", "tukar", "dobel"])
    if cara == "hapus":
        return kata[:i] + kata[i + 1:]
    if cara == "tukar":
        return kata[:i] + kata[i + 1] + kata[i] + kata[i + 2:]
    return kata[:i] + kata[i] + kata[i:]


def _nama_menu(rng, menu_id, p_salah):
    nama = rng.choice(MENU[menu_id][1])
    if rng.random() < p_salah:  # kadang salah ketik, asal masih bisa dikenali
        kata = nama.split()
        j = rng.randrange(len(kata))
        kata[j] = _salah_ketik(rng, kata[j])
        coba = " ".join(kata)
        if cari_menu(" ".join(tokenisasi_baris(coba)))[0] == menu_id:
            nama = coba
    return nama


def _uang(rng, nilai, boleh_juta=True):
    pilihan = ["titik", "polos", "rb"]
    if boleh_juta and nilai >= 1_000_000 and nilai % 10_000 == 0:
        pilihan += ["jt"]
    if nilai < 1_000_000:
        pilihan += ["k", "ribu"]
    gaya = rng.choice(pilihan)
    if gaya == "titik":
        return f"{nilai:,}".replace(",", ".")
    if gaya == "polos":
        return str(nilai)
    if gaya == "rb":
        return f"{nilai // 1000}rb"
    if gaya == "k":
        return f"{nilai // 1000}k"
    if gaya == "ribu":
        return f"{nilai // 1000} ribu"
    juta = f"{nilai / 1_000_000:.2f}".rstrip("0").rstrip(".")
    return juta.replace(".", rng.choice([",", "."])) + rng.choice(["jt", "jt", " juta"])


def _jam(rng):
    jam = rng.choice([17, 18, 19, 19, 20, 20, 21])
    menit = rng.choice([0, 0, 15, 30, 30, 45])
    tampil = jam - 12 if rng.random() < 0.6 else jam
    if menit == 0 and rng.random() < 0.5:
        return str(tampil), f"{jam:02d}:00"
    return f"{tampil}{rng.choice(['.', ':'])}{menit:02d}", f"{jam:02d}:{menit:02d}"


def _baris_menu(rng, menu_id, p_salah, gaya_baru=False):
    nama = _nama_menu(rng, menu_id, p_salah)
    d = rng.randint(8, 45)
    habis = rng.random() < 0.25
    s = 0 if habis else rng.randint(0, max(1, d // 3))
    item = {"menu_id": menu_id, "nama_asli": " ".join(tokenisasi_baris(nama)), "dimasak": d, "sisa": s, "laku": None,
            "jam_habis": None}
    M = P(nama, "MENU")
    km = rng.choice(KATA_MASAK_BARU if gaya_baru else KATA_MASAK)
    ks = rng.choice(KATA_SISA_BARU if gaya_baru else KATA_SISA)
    porsi = [P(rng.choice(KATA_PORSI))] if rng.random() < 0.2 else []

    if habis:
        teks_jam, jam = _jam(rng)
        kh, kj = rng.choice(KATA_HABIS), rng.choice(KATA_JAM)
        pola = rng.choice(["h1", "h2", "h3", "h4"])
        if pola == "h3":  # habis tanpa jam
            return [M, P(km), P(str(d), "DIMASAK"), *porsi, P(kh)], item
        item["jam_habis"] = jam
        if pola == "h1":
            return [M, P(km), P(str(d), "DIMASAK"), *porsi, P(kh), P(kj), P(teks_jam, "JAM")], item
        if pola == "h2":
            return [M, P(str(d), "DIMASAK"), P(kh), P(teks_jam, "JAM")], item
        return [M, P(str(d), "DIMASAK"), P(kh), P(kj), P(teks_jam, "JAM")], item

    pola = rng.choice(["t1", "t1", "t2", "t3", "t4", "t5", "t7", "t7", "t8", "t9"] + (["t6", "t6"] if gaya_baru else []))
    kl = rng.choice(KATA_LAKU_BARU if gaya_baru else KATA_LAKU)
    koma = lambda: [P(",", nempel=True)] if rng.random() < 0.7 else []  # noqa: E731
    if pola == "t7":  # gaya form: "Rendang: masak 26, laku 23, sisa 3"
        item["laku"] = d - s
        return [M, P(":", nempel=True), P(km), P(str(d), "DIMASAK"), *koma(), P(kl), P(str(d - s), "LAKU"),
                *koma(), P(ks), P(str(s), "SISA")], item
    if pola == "t8":  # tanpa sisa: sisa dihitung dari masak - laku
        item["laku"] = d - s
        return [M, P(km), P(str(d), "DIMASAK"), *koma(), P(kl), P(str(d - s), "LAKU")], item
    if pola == "t9":  # laku tidak diketahui pelapor
        return [M, P(":", nempel=True), P(km), P(str(d), "DIMASAK"), *koma(), P(kl), P(rng.choice(TIDAK_TAHU)),
                *koma(), P(ks), P(str(s), "SISA")], item
    if pola == "t1":
        return [M, P(km), P(str(d), "DIMASAK"), *porsi, P(ks), P(str(s), "SISA")], item
    if pola == "t2":
        return [M, P(str(d), "DIMASAK"), P(ks), P(str(s), "SISA")], item
    if pola == "t3":
        return [M, P(":", nempel=True), P(km), P(str(d), "DIMASAK"), P(",", nempel=True), P(ks), P(str(s), "SISA")], item
    if pola == "t4":
        return [M, P(ks), P(str(s), "SISA"), P("dari"), P(str(d), "DIMASAK")], item
    if pola == "t6":  # angka di depan nama menu, pola baru
        return [P(str(d), "DIMASAK"), M, P(ks), P(str(s), "SISA")], item
    item["dimasak"] = None  # t5: hanya sisa
    return [P(ks), M, P(str(s), "SISA")], item


def _baris_uang(rng, kata_kunci, jenis, nilai):
    bagian = [P(rng.choice(kata_kunci))]
    if rng.random() < 0.3:
        bagian.append(P(":", nempel=True))
    if rng.random() < 0.3:
        bagian.append(P(rng.choice(["rp", "rp.", "Rp"])))
    bagian.append(P(_uang(rng, nilai), jenis))
    if rng.random() < 0.1:
        bagian += [P(",", nempel=True), P("-", nempel=True)]
    return bagian


def _baris_kiriman(rng):
    bagian = [P(rng.choice(KATA_KIRIMAN))]
    if rng.random() < 0.4:
        bagian.append(P(":", nempel=True))
    daftar = []
    for i, bahan in enumerate(rng.sample(list(BAHAN), rng.randint(1, 3))):
        if i:
            bagian.append(P(rng.choice([",", "&"]), nempel=True))
        satuan = rng.choice(BAHAN[bahan])
        jumlah = rng.choice([1, 2, 3, 5, 5, 10, 10, 15, 20]) if satuan != "ons" else rng.choice([2, 5])
        teks_jml = str(jumlah)
        if satuan == "kg" and rng.random() < 0.15:
            jumlah, teks_jml = jumlah + 0.5, f"{jumlah},5"
        bagian += [P(bahan, "BAHAN"), P(teks_jml, "JUMLAH"), P(satuan, "SATUAN", nempel=rng.random() < 0.3)]
        daftar.append({"bahan": bahan, "jumlah": jumlah, "satuan": satuan})
    return bagian, daftar


def _judul(rng, cabang, tanggal):
    hari = HARI[tanggal.weekday()]
    pola = rng.choice([
        f"laporan cab {cabang} {hari} {tanggal.day}/{tanggal.month}",
        f"lap cabang {cabang} tgl {tanggal.day}-{tanggal.month}-{tanggal.year}",
        "assalamualaikum pak, laporan hari ini",
        "laporan tutup toko",
        f"laporan harian cabang {cabang}",
        f"cab {cabang} {hari}",
    ])
    return [P(pola)]


def _gabung(potongan):
    """Potongan -> (teks baris, token, label)."""
    teks, tokens, labels = "", [], []
    for isi, jenis, nempel in potongan:
        teks += isi if (nempel or not teks) else " " + isi
        tok = tokenisasi_baris(isi)
        tokens += tok
        labels += ["O"] * len(tok) if jenis is None else [f"B-{jenis}"] + [f"I-{jenis}"] * (len(tok) - 1)
    return teks, tokens, labels


def buat_pesan(rng: random.Random, p_salah: float = 0.15, gaya_baru: bool = False) -> dict:
    cabang = rng.randint(1, 4)
    tanggal = dt.date(2026, 7, 1) + dt.timedelta(days=rng.randrange(180))
    target = {"tanggal": tanggal.isoformat(), "cabang_id": cabang, "omzet": None, "belanja": None,
              "items": [], "kiriman_induk": [], "tidak_terbaca": [], "keyakinan": 1.0}

    awal, tengah, akhir = [], [], []
    if rng.random() < 0.8:
        awal.append(_judul(rng, cabang, tanggal))

    if rng.random() < 0.9:
        target["omzet"] = rng.randrange(800_000, 5_000_000, 5_000)
        (awal if rng.random() < 0.7 else akhir).append(_baris_uang(rng, KATA_OMZET, "OMZET", target["omzet"]))
    if rng.random() < 0.8:
        target["belanja"] = rng.randrange(200_000, 1_500_000, 5_000)
        (awal if rng.random() < 0.7 else akhir).append(_baris_uang(rng, KATA_BELANJA, "BELANJA", target["belanja"]))

    menu_dipilih = rng.sample(list(MENU), rng.randint(3, 8))
    i = 0
    while i < len(menu_dipilih):
        bagian, item = _baris_menu(rng, menu_dipilih[i], p_salah, gaya_baru)
        target["items"].append(item)
        i += 1
        if i < len(menu_dipilih) and rng.random() < 0.15:  # dua menu dalam satu baris
            bagian2, item2 = _baris_menu(rng, menu_dipilih[i], p_salah, gaya_baru)
            bagian += [P(",", nempel=True), *bagian2]
            target["items"].append(item2)
            i += 1
        tengah.append(bagian)

    if rng.random() < 0.5:
        bagian, daftar = _baris_kiriman(rng)
        target["kiriman_induk"] = daftar
        akhir.append(bagian)
    if rng.random() < 0.15:
        akhir.insert(0, [P(rng.choice(SELINGAN))])
    if rng.random() < 0.3:
        akhir.append([P(rng.choice(PENUTUP))])

    # gaya penomoran baris menu
    gaya = rng.choice(["polos", "polos", "strip", "nomor", "titik"])
    for n, bagian in enumerate(tengah, 1):
        if gaya == "strip":
            bagian.insert(0, P("-"))
        elif gaya == "nomor":
            bagian.insert(0, P(f"{n}."))
        elif gaya == "titik":
            bagian.insert(0, P("•"))

    teks_baris, tokens, labels = [], [], []
    for bagian in awal + tengah + akhir:
        teks, tok, lab = _gabung(bagian)
        teks_baris.append(teks)
        if tokens:
            tokens.append(NL)
            labels.append("O")
        tokens += tok
        labels += lab

    teks = "\n".join(teks_baris)
    gaya_huruf = rng.random()
    if gaya_huruf < 0.1:
        teks = teks.upper()
    elif gaya_huruf < 0.25:
        teks = teks.title()

    return {"teks": teks, "tokens": tokens, "labels": labels, "target": target}


def buat_dataset(n: int, seed: int, p_salah: float = 0.15, gaya_baru: bool = False) -> list[dict]:
    rng = random.Random(seed)
    data = []
    for _ in range(n):
        contoh = buat_pesan(rng, p_salah, gaya_baru)
        assert tokenisasi(contoh["teks"]) == contoh["tokens"], contoh["teks"]
        data.append(contoh)
    return data


def simpan_jsonl(data, path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        for contoh in data:
            f.write(json.dumps(contoh, ensure_ascii=False) + "\n")


def main():
    ap = argparse.ArgumentParser(description="Buat data latih sintetis pembaca laporan")
    ap.add_argument("--n-latih", type=int, default=800)
    ap.add_argument("--n-validasi", type=int, default=200)
    ap.add_argument("--n-uji", type=int, default=200)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--folder", default="data")
    args = ap.parse_args()

    folder = Path(args.folder)
    latih = buat_dataset(args.n_latih, args.seed)
    validasi = buat_dataset(args.n_validasi, args.seed + 1000)
    simpan_jsonl(latih, folder / "latih.jsonl")
    simpan_jsonl(validasi, folder / "validasi.jsonl")
    # dua set uji, tidak pernah dipakai saat latihan:
    simpan_jsonl(buat_dataset(args.n_uji, args.seed + 2000), folder / "uji_sintetis.jsonl")
    simpan_jsonl(buat_dataset(args.n_uji, args.seed + 3000, p_salah=0.6), folder / "uji_sulit.jsonl")
    simpan_jsonl(buat_dataset(args.n_uji, args.seed + 4000, gaya_baru=True), folder / "uji_gaya_baru.jsonl")

    # cek: label emas + pipeline harus menghasilkan target yang sama persis
    cocok = sum(labels_ke_json(c["tokens"], c["labels"], c["target"]["tanggal"], c["target"]["cabang_id"]) == c["target"]
                for c in latih)
    print(f"latih: {len(latih)}, validasi: {len(validasi)}, uji_sintetis: {args.n_uji}, uji_sulit: {args.n_uji} -> {folder}/")
    print(f"pipeline dari label emas = target: {cocok}/{len(latih)}")
    print("\nContoh pesan:\n" + latih[0]["teks"])


if __name__ == "__main__":
    main()
