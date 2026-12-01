# Perbandingan model intent

| Model | F1 macro validasi | F1 macro uji |
|---|---|---|
| TF-IDF + LogReg (tanpa ambang) | 0,982 | 0,938 |
| TF-IDF + LogReg (ambang 0,6) | 0,702 | tidak diukur |
| BiLSTM (ambang 0,6) | 0,982 | 0,956 |

Model dipilih: BiLSTM, karena tetap yakin saat ambang 0,6 dipakai.

Batasan: data sintetis berbantuan AI. Kalimat latih dan uji berasal dari
pola yang mirip, sehingga skor pada chat asli bisa jauh lebih rendah.
