import json
from collections import Counter
from pathlib import Path

import pandas as pd
import tensorflow as tf
from sklearn.metrics import f1_score

FOLDER = Path(__file__).parent

kosakata = json.loads((FOLDER / "kosakata.json").read_text(encoding="utf-8"))
vektor = tf.keras.layers.TextVectorization(max_tokens=3000, output_sequence_length=40)
vektor.set_vocabulary(kosakata)
model = tf.keras.models.load_model(FOLDER / "model_intent.keras")

uji = pd.read_csv(FOLDER / "uji.csv")
indeks = model.predict(vektor(tf.constant(uji["teks"].tolist())), verbose=0).argmax(axis=1)

# untuk tiap label asli, indeks keluaran model yang paling sering muncul
peta = {}
for nama in sorted(uji["intent"].unique()):
    hitung = Counter(indeks[uji["intent"] == nama])
    peta[nama] = int(hitung.most_common(1)[0][0])
    print(nama, "-> indeks", peta[nama], dict(hitung))

urutan = [None] * 5
for nama, i in peta.items():
    urutan[i] = nama
print("\nurutan label usulan:", urutan)

if None not in urutan:
    tebakan = [urutan[i] for i in indeks]
    print("F1 macro uji:", round(f1_score(uji["intent"], tebakan, average="macro"), 3))
    if round(f1_score(uji["intent"], tebakan, average="macro"), 3) > 0.9:
        (FOLDER / "label.json").write_text(json.dumps(urutan, ensure_ascii=False), encoding="utf-8")
        print("label.json disimpan")