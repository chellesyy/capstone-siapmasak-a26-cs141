import json
from pathlib import Path

import pandas as pd
import tensorflow as tf
from sklearn.metrics import classification_report, f1_score

FOLDER = Path(__file__).parent

kosakata = json.loads((FOLDER / "kosakata.json").read_text(encoding="utf-8"))
if isinstance(kosakata, dict):
    kosakata = kosakata.get("kosakata", list(kosakata))
print("jumlah kosakata:", len(kosakata))

vektor = tf.keras.layers.TextVectorization(max_tokens=3000, output_sequence_length=40)
vektor.set_vocabulary(kosakata)
model = tf.keras.models.load_model(FOLDER / "model_intent.keras")

latih = pd.read_csv(FOLDER / "latih.csv")
uji = pd.read_csv(FOLDER / "uji.csv")
label = sorted(latih["intent"].unique())
print("urutan label:", label)

prob = model.predict(vektor(tf.constant(uji["teks"].tolist())), verbose=0)
tebakan = [label[i] for i in prob.argmax(axis=1)]

print("F1 macro uji:", round(f1_score(uji["intent"], tebakan, average="macro"), 3))
print(classification_report(uji["intent"], tebakan))