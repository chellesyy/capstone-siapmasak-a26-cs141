"""Cek data_intent.csv lalu bagi 70% latih, 15% validasi, 15% uji."""
from pathlib import Path

import pandas as pd
from sklearn.model_selection import train_test_split

INTENT = ["laporan", "tanya_angka", "tanya_sop", "lapor_masalah", "di_luar_topik"]
FOLDER = Path(__file__).parent

df = pd.read_csv(FOLDER / "data_intent.csv", encoding="utf-8-sig")
df = df.dropna(subset=["teks", "intent"])
df["teks"] = df["teks"].str.strip()
df["intent"] = df["intent"].str.strip()
df = df[df["teks"] != ""]

salah = df[~df["intent"].isin(INTENT)]
if not salah.empty:
    raise SystemExit(f"Nama intent salah:\n{salah}")

# duplikat dicek tanpa membedakan huruf besar/kecil dan spasi ganda
df["kunci"] = df["teks"].str.lower().str.split().str.join(" ")
bentrok = df[df.groupby("kunci")["intent"].transform("nunique") > 1]
if not bentrok.empty:
    raise SystemExit(f"Kalimat sama tetapi intent berbeda:\n{bentrok[['teks', 'intent']]}")

sebelum = len(df)
df = df.drop_duplicates("kunci").drop(columns="kunci")
print(f"Duplikat dibuang: {sebelum - len(df)}")

jumlah = df["intent"].value_counts().reindex(INTENT, fill_value=0)
for nama, n in jumlah.items():
    print(f"{nama:15} {n:4}  {'OK' if n >= 150 else f'kurang {150 - n}'}")
if jumlah.min() < 10:
    raise SystemExit("Isi minimal 10 kalimat per intent sebelum dibagi.")

df["is_sintetis"] = True  # semua kalimat buatan sendiri wajib berlabel sintetis

latih, sisa = train_test_split(df, test_size=0.30, stratify=df["intent"], random_state=42)
validasi, uji = train_test_split(sisa, test_size=0.50, stratify=sisa["intent"], random_state=42)

for nama, bagian in [("latih", latih), ("validasi", validasi), ("uji", uji)]:
    bagian.to_csv(FOLDER / f"{nama}.csv", index=False, encoding="utf-8")
    print(f"{nama}.csv: {len(bagian)} baris")