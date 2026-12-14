import json
import re
from pathlib import Path

import tensorflow as tf

FOLDER = Path(__file__).parent
AMBANG = 0.6

LABEL = json.loads((FOLDER / "label.json").read_text(encoding="utf-8"))
KOSAKATA = json.loads((FOLDER / "kosakata.json").read_text(encoding="utf-8"))

_vektor = tf.keras.layers.TextVectorization(max_tokens=3000, output_sequence_length=40)
_vektor.set_vocabulary(KOSAKATA)
_model = tf.keras.models.load_model(FOLDER / "model_intent.keras")

# Kata kunci untuk slot (hanya untuk tanya_angka). SESUAIKAN dengan kontrak tim.
MENU = {"rendang": "rendang", "gulai": "ayam_gulai"}
WAKTU = {"hari ini": "hari_ini", "kemarin": "kemarin", "minggu ini": "minggu_ini", "bulan ini": "bulan_ini"}


def _slot(teks):
    t = teks.lower()
    menu = next((v for k, v in MENU.items() if k in t), None)
    waktu = next((v for k, v in WAKTU.items() if k in t), None)
    cabang = re.search(r"cabang\s*(\d+)", t)
    return {"menu_id": menu, "waktu": waktu, "cabang_id": cabang.group(1) if cabang else None}


def klasifikasi(teks):
    prob = _model.predict(_vektor(tf.constant([teks])), verbose=0)[0]
    skor = float(prob.max())
    intent = LABEL[int(prob.argmax())]
    if skor < AMBANG:
        intent = "di_luar_topik"
    slot = _slot(teks) if intent == "tanya_angka" else None
    return {"intent": intent, "skor": round(skor, 3), "slot": slot}