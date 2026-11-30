"""Model B (utama): BiLSTM + CNN karakter, dilatih dari nol oleh tim.

Setiap token dibaca dua cara:
- sebagai kata utuh (angka disamarkan jadi bentuknya: '2.450.000' -> '0.000.000'),
- sebagai susunan huruf (CNN karakter), supaya salah ketik seperti 'rendng' tetap dikenali.
Keluaran: satu label BIO per token, lalu diubah jadi JSON oleh pipeline.py.
"""
import json
import os
import re
from pathlib import Path

import numpy as np

from .normalisasi import tokenisasi
from .pipeline import DAFTAR_LABEL, labels_ke_json

FOLDER_MODEL = Path(__file__).parent / "model"
MAKS_KAR = 12  # huruf per token yang dibaca CNN karakter
PAD, UNK = 0, 1


def bentuk_kata(tok: str) -> str:
    """Angka disamarkan supaya model belajar BENTUK angka, bukan menghafal nilainya."""
    return re.sub(r"\d", "0", tok)


class Kamus:
    """Peta token/huruf/label -> angka id."""

    def __init__(self, kata: list[str], karakter: list[str]):
        self.kata = kata
        self.karakter = karakter
        self.id_kata = {k: i for i, k in enumerate(kata)}
        self.id_kar = {k: i for i, k in enumerate(karakter)}
        self.id_label = {l: i for i, l in enumerate(DAFTAR_LABEL)}

    @classmethod
    def dari_data(cls, kumpulan_token: list[list[str]]) -> "Kamus":
        kata = sorted({bentuk_kata(t) for toks in kumpulan_token for t in toks})
        kar = sorted({c for toks in kumpulan_token for t in toks for c in t})
        return cls(["<pad>", "<unk>"] + kata, ["<pad>", "<unk>"] + kar)

    def ubah_token(self, kumpulan_token: list[list[str]], panjang: int | None = None):
        panjang = panjang or max(len(t) for t in kumpulan_token)
        x_kata = np.zeros((len(kumpulan_token), panjang), dtype="int32")
        x_kar = np.zeros((len(kumpulan_token), panjang, MAKS_KAR), dtype="int32")
        for i, toks in enumerate(kumpulan_token):
            for j, t in enumerate(toks[:panjang]):
                x_kata[i, j] = self.id_kata.get(bentuk_kata(t), UNK)
                for k, c in enumerate(t[:MAKS_KAR]):
                    x_kar[i, j, k] = self.id_kar.get(c, UNK)
        return x_kata, x_kar

    def ubah_label(self, kumpulan_label: list[list[str]], panjang: int):
        y = np.zeros((len(kumpulan_label), panjang), dtype="int32")
        for i, labs in enumerate(kumpulan_label):
            for j, l in enumerate(labs[:panjang]):
                y[i, j] = self.id_label[l]
        return y

    def simpan(self, path: Path):
        path.write_text(json.dumps({"kata": self.kata, "karakter": self.karakter, "label": DAFTAR_LABEL},
                                   ensure_ascii=False), encoding="utf-8")

    @classmethod
    def muat(cls, path: Path) -> "Kamus":
        d = json.loads(path.read_text(encoding="utf-8"))
        if d["label"] != DAFTAR_LABEL:
            raise ValueError("Daftar label model berbeda dengan pipeline.py, latih ulang modelnya")
        return cls(d["kata"], d["karakter"])


def bangun_model(n_kata: int, n_kar: int, pakai_karakter: bool = True):
    import keras
    from keras import layers

    kata_in = keras.Input(shape=(None,), dtype="int32", name="kata")
    x = layers.Embedding(n_kata, 64, name="emb_kata")(kata_in)  # padding diabaikan lewat bobot sampel
    masukan = [kata_in]
    if pakai_karakter:
        kar_in = keras.Input(shape=(None, MAKS_KAR), dtype="int32", name="karakter")
        c = layers.Embedding(n_kar, 24, name="emb_karakter")(kar_in)              # (batch, token, huruf, 24)
        # CNN per token: kernel (1, 3) hanya bergeser di sepanjang huruf, tidak antar token
        c = layers.Conv2D(48, (1, 3), padding="same", activation="relu", name="cnn_karakter")(c)
        c = layers.MaxPooling2D(pool_size=(1, MAKS_KAR), name="pool_karakter")(c)  # (batch, token, 1, 48)
        c = layers.Reshape((-1, 48), name="rata_karakter")(c)                      # (batch, token, 48)
        x = layers.Concatenate(name="gabung")([x, c])
        masukan.append(kar_in)
    x = layers.Dropout(0.3)(x)
    x = layers.Bidirectional(layers.LSTM(64, return_sequences=True), name="bilstm")(x)
    x = layers.Dropout(0.3)(x)
    keluaran = layers.Dense(len(DAFTAR_LABEL), activation="softmax", name="label")(x)
    nama = "bilstm_kata_karakter" if pakai_karakter else "bilstm_kata"
    return keras.Model(masukan, keluaran, name=nama)


class PembacaBiLSTM:
    """Memuat model yang sudah dilatih dan membaca laporan."""

    def __init__(self, folder: Path):
        import keras

        cfg = json.loads((folder / "config.json").read_text(encoding="utf-8"))
        self.pakai_karakter = cfg["pakai_karakter"]
        self.kamus = Kamus.muat(folder / "kamus.json")
        self.model = keras.models.load_model(folder / "model.keras", compile=False)

    def beri_label(self, tokens: list[str]) -> tuple[list[str], float]:
        if not tokens:
            return [], 1.0
        x_kata, x_kar = self.kamus.ubah_token([tokens])
        masukan = {"kata": x_kata, "karakter": x_kar} if self.pakai_karakter else {"kata": x_kata}
        peluang = self.model.predict(masukan, verbose=0)[0][: len(tokens)]
        labels = [DAFTAR_LABEL[i] for i in peluang.argmax(-1)]
        return labels, float(peluang.max(-1).mean())

    def parse(self, teks: str, tanggal=None, cabang_id=None) -> dict:
        tokens = tokenisasi(teks)
        labels, yakin = self.beri_label(tokens)
        return labels_ke_json(tokens, labels, tanggal, cabang_id, keyakinan=yakin)


_pembaca: dict[str, PembacaBiLSTM] = {}


def muat_pembaca(varian: str | None = None) -> PembacaBiLSTM:
    varian = varian or os.getenv("PARSE_VARIAN", "kata_karakter")
    if varian not in _pembaca:
        folder = FOLDER_MODEL / varian
        if not (folder / "model.keras").exists():
            raise FileNotFoundError(f"Model belum ada di {folder}. Jalankan: python -m parse.latih_bilstm")
        _pembaca[varian] = PembacaBiLSTM(folder)
    return _pembaca[varian]


def parse_bilstm(teks: str, tanggal=None, cabang_id=None, varian: str | None = None) -> dict:
    return muat_pembaca(varian).parse(teks, tanggal, cabang_id)
