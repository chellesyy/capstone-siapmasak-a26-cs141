"""Latih model B (BiLSTM) pembaca laporan.

    python -m parse.latih_bilstm                         # varian kata_karakter (utama)
    python -m parse.latih_bilstm --varian kata           # pembanding tanpa CNN karakter

Hasil disimpan di parse/model/<varian>/ (model.keras, kamus.json, config.json, riwayat.json).
Folder model TIDAK di-push ke GitHub; upload ke Google Drive.
"""
import argparse
import json
import time
from pathlib import Path

import numpy as np

from .bilstm import FOLDER_MODEL, UNK, Kamus, PembacaBiLSTM, bangun_model


def baca_jsonl(path: Path) -> list[dict]:
    return [json.loads(b) for b in path.read_text(encoding="utf-8").splitlines() if b.strip()]


def buat_dataset_keras(x_kata, x_kar, y, batch, pakai_karakter, p_unk, acak, seed):
    import keras

    class Data(keras.utils.PyDataset):
        def __init__(self):
            super().__init__()
            self.rng = np.random.default_rng(seed)
            self.urutan = np.arange(len(y))
            self.on_epoch_end()

        def __len__(self):
            return int(np.ceil(len(y) / batch))

        def on_epoch_end(self):
            if acak:
                self.rng.shuffle(self.urutan)

        def __getitem__(self, i):
            idx = self.urutan[i * batch:(i + 1) * batch]
            kata = x_kata[idx].copy()
            if p_unk:  # sembunyikan sebagian kata supaya model belajar dari huruf dan konteks
                sembunyi = (self.rng.random(kata.shape) < p_unk) & (kata > UNK)
                kata[sembunyi] = UNK
            masukan = {"kata": kata, "karakter": x_kar[idx]} if pakai_karakter else {"kata": kata}
            bobot = (x_kata[idx] != 0).astype("float32")  # token padding tidak dihitung
            return masukan, y[idx], bobot

    return Data()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--varian", default="kata_karakter", choices=["kata_karakter", "kata"])
    ap.add_argument("--latih", type=Path, default=Path("data/latih.jsonl"))
    ap.add_argument("--validasi", type=Path, default=Path("data/validasi.jsonl"))
    ap.add_argument("--epoch", type=int, default=40)
    ap.add_argument("--batch", type=int, default=32)
    ap.add_argument("--p-unk", type=float, default=0.1)
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()

    import keras

    keras.utils.set_random_seed(args.seed)
    pakai_karakter = args.varian == "kata_karakter"
    latih, validasi = baca_jsonl(args.latih), baca_jsonl(args.validasi)

    kamus = Kamus.dari_data([c["tokens"] for c in latih])
    panjang = max(len(c["tokens"]) for c in latih + validasi)
    xk_l, xc_l = kamus.ubah_token([c["tokens"] for c in latih], panjang)
    xk_v, xc_v = kamus.ubah_token([c["tokens"] for c in validasi], panjang)
    y_l = kamus.ubah_label([c["labels"] for c in latih], panjang)
    y_v = kamus.ubah_label([c["labels"] for c in validasi], panjang)

    model = bangun_model(len(kamus.kata), len(kamus.karakter), pakai_karakter)
    model.compile(optimizer=keras.optimizers.Adam(2e-3), loss="sparse_categorical_crossentropy",
                  weighted_metrics=["accuracy"])
    model.summary()

    mulai = time.time()
    riwayat = model.fit(
        buat_dataset_keras(xk_l, xc_l, y_l, args.batch, pakai_karakter, args.p_unk, True, args.seed),
        validation_data=buat_dataset_keras(xk_v, xc_v, y_v, args.batch, pakai_karakter, 0.0, False, args.seed),
        epochs=args.epoch,
        callbacks=[keras.callbacks.EarlyStopping(monitor="val_loss", patience=4, restore_best_weights=True)],
        verbose=2,
    )
    lama = time.time() - mulai

    folder = FOLDER_MODEL / args.varian
    folder.mkdir(parents=True, exist_ok=True)
    model.save(folder / "model.keras")
    kamus.simpan(folder / "kamus.json")
    (folder / "config.json").write_text(json.dumps({
        "varian": args.varian, "pakai_karakter": pakai_karakter, "epoch_dijalankan": len(riwayat.history["loss"]),
        "n_latih": len(latih), "n_kata": len(kamus.kata), "n_karakter": len(kamus.karakter),
        "p_unk": args.p_unk, "seed": args.seed, "detik_latih": round(lama, 1),
        "parameter": int(model.count_params()),
    }, indent=2), encoding="utf-8")
    (folder / "riwayat.json").write_text(json.dumps(
        {k: [float(v) for v in vs] for k, vs in riwayat.history.items()}, indent=2), encoding="utf-8")

    # evaluasi tingkat entitas (seqeval) di data validasi
    from seqeval.metrics import classification_report

    pembaca = PembacaBiLSTM(folder)
    tebak = [pembaca.beri_label(c["tokens"])[0] for c in validasi]
    print("\nEvaluasi per entitas (data validasi):")
    print(classification_report([c["labels"] for c in validasi], tebak, digits=3))
    print(f"Model disimpan di {folder} ({lama:.0f} detik latihan)")


if __name__ == "__main__":
    main()
