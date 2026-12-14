"""Model intent (Reins): BiLSTM yang dilatih di latih_intent.ipynb.

File yang dipakai:
- model_intent.keras : model (Embedding 64 -> BiLSTM 32 -> Dropout -> Dense softmax 5 intent)
- kosakata.json      : kosakata TextVectorization (max 3000 token, panjang 40)

Kalau skor tertinggi di bawah ambang (bawaan 0,6), pesan dianggap di_luar_topik,
sama seperti aturan di notebook.
"""
import json
import os
from pathlib import Path

FOLDER = Path(__file__).parent
LABEL = ["laporan", "tanya_angka", "tanya_sop", "lapor_masalah", "di_luar_topik"]
PANJANG = 40
MAKS_TOKEN = 3000


class PembacaIntent:
    def __init__(self, folder: Path = FOLDER):
        import keras
        import tensorflow as tf

        kosakata = json.loads((folder / "kosakata.json").read_text(encoding="utf-8"))
        if kosakata[:2] == ["", "[UNK]"]:  # token padding dan UNK dibuat otomatis oleh TextVectorization
            kosakata = kosakata[2:]
        self._tf = tf
        self.vektor = tf.keras.layers.TextVectorization(
            max_tokens=MAKS_TOKEN, output_sequence_length=PANJANG, vocabulary=kosakata)
        self.model = keras.models.load_model(folder / "model_intent.keras", compile=False)

    def tebak(self, teks: str, ambang: float | None = None) -> tuple[str, float]:
        """-> (intent, skor). Skor = peluang tertinggi dari model."""
        ambang = float(os.getenv("INTENT_AMBANG", "0.6")) if ambang is None else ambang
        peluang = self.model.predict(self.vektor(self._tf.constant([teks])), verbose=0)[0]
        i = int(peluang.argmax())
        skor = float(peluang[i])
        return (LABEL[i] if skor >= ambang else "di_luar_topik"), skor


_pembaca: PembacaIntent | None = None


def muat_pembaca() -> PembacaIntent:
    global _pembaca
    if _pembaca is None:
        if not (FOLDER / "model_intent.keras").exists():
            raise FileNotFoundError(f"Model intent belum ada di {FOLDER}. Jalankan latih_intent.ipynb")
        _pembaca = PembacaIntent()
    return _pembaca
