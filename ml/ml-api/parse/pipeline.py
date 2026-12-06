"""Token + label (BIO) -> JSON format 1 (lihat docs/kontrak-api.md).

Dipakai oleh model A (aturan), model B (BiLSTM), dan evaluasi, supaya cara
mengubah label jadi angka sama untuk semua model.
"""
from .menu import cari_menu
from .normalisasi import NL, ke_angka, ke_jam, ke_jumlah

JENIS = ["MENU", "DIMASAK", "SISA", "JAM", "OMZET", "BELANJA", "BAHAN", "JUMLAH", "SATUAN", "LAKU"]
DAFTAR_LABEL = ["O"] + [f"{p}-{j}" for j in JENIS for p in ("B", "I")]

KATA_HABIS = {"habis", "hbs", "abis", "ludes"}


def _span_per_baris(tokens: list[str], labels: list[str]):
    """Kelompokkan token per baris, lalu per entitas. Hasil: list baris, tiap baris
    berisi urutan ('ENT', jenis, teks) atau ('TOK', None, token) untuk token berlabel O."""
    baris, sekarang = [], []
    jenis_aktif, isi = None, []

    def tutup():
        nonlocal jenis_aktif, isi
        if jenis_aktif:
            sambung = "" if jenis_aktif in ("OMZET", "BELANJA") else " "
            sekarang.append(("ENT", jenis_aktif, sambung.join(isi)))
        jenis_aktif, isi = None, []

    for tok, lab in zip(tokens, labels):
        if tok == NL:
            tutup()
            baris.append(sekarang)
            sekarang = []
            continue
        if lab.startswith("I-") and jenis_aktif == lab[2:]:
            isi.append(tok)
            continue
        tutup()
        if lab == "O":
            sekarang.append(("TOK", None, tok))
        else:  # B-X, atau I-X tanpa B (dianggap awal entitas baru)
            jenis_aktif, isi = lab[2:], [tok]
    tutup()
    baris.append(sekarang)
    return baris


def _lengkapi_dari_laku(item: dict) -> None:
    """masak = laku + sisa. Kalau salah satu tidak ditulis, hitung dari dua yang lain."""
    d, s, l = item["dimasak"], item["sisa"], item["laku"]
    if s is None and d is not None and l is not None and d >= l:
        item["sisa"] = d - l
    elif d is None and s is not None and l is not None:
        item["dimasak"] = l + s


def labels_ke_json(tokens, labels, tanggal=None, cabang_id=None, keyakinan=1.0) -> dict:
    hasil = {
        "tanggal": tanggal,
        "cabang_id": cabang_id,
        "omzet": None,
        "belanja": None,
        "items": [],
        "kiriman_induk": [],
        "tidak_terbaca": [],
        "keyakinan": round(float(keyakinan), 3),
    }
    items: dict[str, dict] = {}  # menu_id -> item (menu yang sama ditulis dua kali digabung)

    for baris in _span_per_baris(tokens, labels):
        teks_baris = " ".join(isi for _, _, isi in baris)
        item = None
        tunda: dict = {}  # angka yang muncul sebelum nama menu, contoh "sisa rendang 4"
        kiriman = None

        for jenis_bagian, jenis, isi in baris:
            if jenis_bagian == "TOK":
                if isi in KATA_HABIS:
                    if item is not None:
                        item["_habis"] = True
                    else:
                        tunda["_habis"] = True
                continue

            if jenis == "MENU":
                item = {"nama_asli": isi, "dimasak": None, "sisa": None, "laku": None, "jam_habis": None,
                        "_baris": teks_baris}
                for k, v in tunda.items():
                    item[k] = v
                tunda = {}
                hasil["items"].append(item)
            elif jenis in ("DIMASAK", "SISA", "LAKU", "JAM"):
                kunci = {"DIMASAK": "dimasak", "SISA": "sisa", "LAKU": "laku", "JAM": "jam_habis"}[jenis]
                nilai = ke_jam(isi) if jenis == "JAM" else ke_angka(isi)
                if item is not None and item.get(kunci) is None:
                    item[kunci] = nilai
                else:
                    tunda[kunci] = nilai
            elif jenis in ("OMZET", "BELANJA"):
                kunci = jenis.lower()
                if hasil[kunci] is None:
                    hasil[kunci] = ke_angka(isi)
            elif jenis == "BAHAN":
                kiriman = {"bahan": isi, "jumlah": None, "satuan": None}
                hasil["kiriman_induk"].append(kiriman)
            elif jenis in ("JUMLAH", "SATUAN") and kiriman is not None:
                kunci = jenis.lower()
                if kiriman[kunci] is None:
                    kiriman[kunci] = ke_jumlah(isi) if jenis == "JUMLAH" else isi

    for item in hasil["items"]:
        if item["sisa"] is None and item.pop("_habis", False):
            item["sisa"] = 0
        item.pop("_habis", None)
        _lengkapi_dari_laku(item)
        menu_id, _ = cari_menu(item["nama_asli"])
        baris_asli = item.pop("_baris")
        if menu_id is None or (item["dimasak"] is None and item["sisa"] is None and item["laku"] is None):
            if baris_asli not in hasil["tidak_terbaca"]:
                hasil["tidak_terbaca"].append(baris_asli)
            continue
        lama = items.get(menu_id)
        baru = {"menu_id": menu_id, **item}
        if lama:  # menu sama muncul lagi: isi yang kosong dari yang lama
            for k in ("dimasak", "sisa", "laku", "jam_habis"):
                if baru[k] is None:
                    baru[k] = lama[k]
        items[menu_id] = baru

    hasil["items"] = list(items.values())
    return hasil
