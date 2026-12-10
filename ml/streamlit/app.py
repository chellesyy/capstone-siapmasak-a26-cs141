"""Dashboard analisis SiapMasak (bagian Fadilah / DS). Untuk tim dan penilai, bukan pemilik.

    streamlit run streamlit/app.py      (dari folder siapmasak)

Butuh: data/seed/*.csv (python data/generator_sintetis.py) dan data/hasil/* (python -m forecast.latih).
"""
import json
from pathlib import Path

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

AKAR = Path(__file__).resolve().parents[1]
SEED, EVAL, HASIL = AKAR / "data/seed", AKAR / "data/evaluasi", AKAR / "data/hasil"
HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
MERAH, ABU, BIRU = "#d1495b", "#8d99ae", "#2e86ab"

st.set_page_config(page_title="SiapMasak · Analisis", page_icon="🍛", layout="wide")


def rp(n) -> str:
    return "Rp" + f"{n:,.0f}".replace(",", ".")


@st.cache_data
def muat():
    laporan = pd.read_csv(SEED / "laporan.csv", parse_dates=["tanggal"])
    item = pd.read_csv(SEED / "laporan_item.csv")
    menu = pd.read_csv(SEED / "menu.csv")
    cabang = pd.read_csv(SEED / "cabang.csv")
    df = (item.merge(laporan, left_on="laporan_id", right_on="id")
              .merge(menu, left_on="menu_id", right_on="id", suffixes=("", "_menu")))
    df["terjual"] = df["dimasak"] - df["sisa"]
    df["habis"] = df["jam_habis"].notna()
    df["uang_terbuang"] = (df["sisa"] * df["modal_per_porsi"]).where(~df["boleh_dijual_besok"], 0)
    df["hari"] = df["tanggal"].dt.dayofweek.map(dict(enumerate(HARI)))
    df["gajian"] = df["tanggal"].dt.day.map(lambda d: "Awal/akhir bulan" if d <= 5 or d >= 26 else "Tengah bulan")
    if (EVAL / "cuaca.csv").exists():
        cuaca = pd.read_csv(EVAL / "cuaca.csv", parse_dates=["tanggal"])
        df = df.merge(cuaca, on="tanggal", how="left")
    df["nama_cabang"] = df["cabang_id"].map(dict(zip(cabang["id"], cabang["nama"])))
    metrik = json.loads((HASIL / "metrik.json").read_text(encoding="utf-8")) if (HASIL / "metrik.json").exists() else None
    backtest = pd.read_csv(HASIL / "backtest.csv", parse_dates=["tanggal"]) if (HASIL / "backtest.csv").exists() else None
    return df, menu, cabang, metrik, backtest


if not (SEED / "laporan.csv").exists():
    st.error("Data belum ada. Jalankan dulu: python data/generator_sintetis.py")
    st.stop()

df, menu, cabang, metrik, backtest = muat()
st.warning("Semua angka di halaman ini adalah **DATA SINTETIS** buatan tim, bukan data asli rumah makan.")

halaman = st.sidebar.radio("Halaman", ["Ringkasan data", "Analisis (EDA)", "Perbandingan model", "Simulasi saran masak"])
pilih_cabang = st.sidebar.multiselect("Cabang", cabang["nama"].tolist(), default=cabang["nama"].tolist())
d = df[df["nama_cabang"].isin(pilih_cabang)]

if halaman == "Ringkasan data":
    st.title("Ringkasan data")
    k = st.columns(4)
    k[0].metric("Hari", d["tanggal"].nunique())
    k[1].metric("Cabang", d["cabang_id"].nunique())
    k[2].metric("Menu", d["menu_id"].nunique())
    k[3].metric("Uang terbuang (total)", rp(d["uang_terbuang"].sum()))
    st.markdown(f"""
**Periode:** {d['tanggal'].min().date()} s/d {d['tanggal'].max().date()}

**Cara data dibuat** (`data/generator_sintetis.py`):
- Permintaan pembeli dibuat dulu: akhir pekan lebih ramai, awal/akhir bulan (gajian) lebih ramai,
  hari hujan lebih sepi, cabang kampung lebih kecil dengan hari pasar hari Kamis.
- Pola tahunan (rentang 1 tahun): Ramadan siang sepi dan ramai jelang berbuka, Idul Fitri dan Idul Adha
  jauh lebih sepi, libur nasional sepi di kota, musim hujan (Nov-Mar) lebih sering hujan. Besar efeknya = asumsi tim.
- Porsi yang dimasak meniru **kebiasaan sekarang**: hampir sama setiap hari (hanya dikurangi saat Ramadan dan hari raya).
- Kalau permintaan lebih besar dari yang dimasak, lauk habis. Jam habis dihitung dari pola ramai siang dan malam.
- Uang terbuang = sisa x modal per porsi, hanya untuk menu yang tidak boleh dijual besok.
""")
    st.subheader("Contoh 10 baris")
    st.dataframe(d[["tanggal", "nama_cabang", "nama", "dimasak", "sisa", "jam_habis", "uang_terbuang"]].head(10),
                 hide_index=True, width="stretch")

elif halaman == "Analisis (EDA)":
    st.title("Analisis data")
    per_menu = d.groupby("nama", as_index=False).agg(uang_terbuang=("uang_terbuang", "sum"), sisa=("sisa", "sum")) \
                .sort_values("uang_terbuang")
    st.subheader("Menu mana yang paling banyak membuang uang?")
    fig = px.bar(per_menu, x="uang_terbuang", y="nama", orientation="h", labels={"uang_terbuang": "Uang terbuang (Rp)", "nama": ""},
                 color_discrete_sequence=[MERAH])
    st.plotly_chart(fig, width="stretch")

    c1, c2 = st.columns(2)
    per_hari = d.groupby("hari", as_index=False).agg(sisa=("sisa", "mean"), habis=("habis", "mean"))
    per_hari["hari"] = pd.Categorical(per_hari["hari"], HARI, ordered=True)
    per_hari = per_hari.sort_values("hari")
    with c1:
        st.subheader("Sisa rata-rata per menu, per hari")
        st.plotly_chart(px.bar(per_hari, x="hari", y="sisa", labels={"sisa": "Porsi sisa", "hari": ""},
                               color_discrete_sequence=[MERAH]), width="stretch")
    with c2:
        st.subheader("Seberapa sering lauk habis duluan")
        st.plotly_chart(px.bar(per_hari.assign(habis=per_hari["habis"] * 100), x="hari", y="habis",
                               labels={"habis": "% baris menu yang habis", "hari": ""},
                               color_discrete_sequence=[BIRU]), width="stretch")
    st.caption("Pola kebiasaan sekarang: hari biasa banyak sisa, akhir pekan sering habis. Porsi yang sama setiap hari tidak cocok.")

    c3, c4 = st.columns(2)
    with c3:
        st.subheader("Uang terbuang per cabang")
        pc = d.groupby("nama_cabang", as_index=False)["uang_terbuang"].sum()
        st.plotly_chart(px.bar(pc, x="nama_cabang", y="uang_terbuang", labels={"uang_terbuang": "Rp", "nama_cabang": ""},
                               color_discrete_sequence=[MERAH]), width="stretch")
    with c4:
        st.subheader("Efek gajian dan hujan pada penjualan")
        efek = d.groupby(["tanggal", "gajian"] + (["hujan"] if "hujan" in d else []), as_index=False)["terjual"].sum()
        kol = "hujan" if "hujan" in efek else None
        st.plotly_chart(px.box(efek, x="gajian", y="terjual", color=kol, labels={"terjual": "Porsi terjual per hari", "gajian": ""}),
                        width="stretch")

elif halaman == "Perbandingan model":
    st.title("Perbandingan model prediksi")
    if metrik is None:
        st.info("Belum ada hasil. Jalankan: python -m forecast.latih (dari folder ml-api)")
        st.stop()
    st.markdown(f"Uji mundur **{metrik['hari_uji']} hari terakhir** (mulai {metrik['awal_uji']}). "
                "Setiap hari model hanya memakai data sampai kemarin. Ukuran: **WAPE** (makin kecil makin bagus).")
    tabel = pd.DataFrame(metrik["wape"])
    st.dataframe(tabel.style.format({c: "{:.1%}" for c in tabel.columns if c.startswith("wape")}),
                 hide_index=True, width="stretch")
    if metrik.get("koreksi_jam_habis"):
        k = metrik["koreksi_jam_habis"]
        st.caption(f"Koreksi jam habis: pada {k['baris_habis']} baris yang habis duluan, selisih ke permintaan asli turun "
                   f"dari {k['wape_terjual_mentah']:.1%} (pakai angka terjual) menjadi {k['wape_setelah_koreksi']:.1%}.")

    if backtest is not None:
        c1, c2 = st.columns(2)
        cab = c1.selectbox("Cabang", sorted(backtest["cabang_id"].unique()))
        nama_menu = dict(zip(menu["id"], menu["nama"]))
        mid = c2.selectbox("Menu", sorted(backtest["menu_id"].unique()), format_func=nama_menu.get)
        b = backtest[(backtest["cabang_id"] == cab) & (backtest["menu_id"] == mid)]
        acuan = "permintaan" if "permintaan" in b else "permintaan_est"
        fig = go.Figure()
        fig.add_trace(go.Scatter(x=b["tanggal"], y=b["pred_q90"], line=dict(width=0), showlegend=False, hoverinfo="skip"))
        fig.add_trace(go.Scatter(x=b["tanggal"], y=b["pred_q20"], fill="tonexty", line=dict(width=0),
                                 fillcolor="rgba(46,134,171,0.15)", name="Rentang (q20-q90)"))
        fig.add_trace(go.Scatter(x=b["tanggal"], y=b[acuan], name="Permintaan asli", line=dict(color="black")))
        fig.add_trace(go.Scatter(x=b["tanggal"], y=b["pred_lgbm"], name="LightGBM (median)", line=dict(color=BIRU)))
        fig.add_trace(go.Scatter(x=b["tanggal"], y=b["pred_baseline"], name="Baseline", line=dict(color=ABU, dash="dot")))
        fig.add_trace(go.Scatter(x=b["tanggal"], y=b["dimasak"], name="Dimasak (kebiasaan)", line=dict(color=MERAH, dash="dash")))
        fig.update_layout(yaxis_title="Porsi", hovermode="x unified", legend=dict(orientation="h", y=-0.2))
        st.plotly_chart(fig, width="stretch")

else:
    st.title("Simulasi: kalau masak sesuai saran")
    if metrik is None or backtest is None:
        st.info("Belum ada hasil. Jalankan: python -m forecast.latih (dari folder ml-api)")
        st.stop()
    sim = pd.DataFrame(metrik["simulasi"])
    mode = st.radio("Mode saran", ["hemat", "seimbang"], horizontal=True,
                    help="hemat = utamakan bahan tidak terbuang; seimbang = total rugi (terbuang + untung hilang) paling kecil")
    awal = sim.iloc[0]
    saran = sim[sim["kebijakan"] == f"Saran SiapMasak ({mode})"].iloc[0]
    k = st.columns(3)
    k[0].metric("Uang terbuang", rp(saran["uang_terbuang"]),
                f"{(saran['uang_terbuang'] / awal['uang_terbuang'] - 1):.0%} dibanding kebiasaan", delta_color="inverse")
    k[1].metric("Porsi kurang (pembeli tidak kebagian)", f"{saran['porsi_kurang']:,}".replace(",", "."),
                f"{saran['porsi_kurang'] - awal['porsi_kurang']:+,}".replace(",", "."), delta_color="inverse")
    k[2].metric("Total rugi (terbuang + untung hilang)", rp(saran["total_rugi"]),
                f"{(saran['total_rugi'] / awal['total_rugi'] - 1):.0%}", delta_color="inverse")
    st.caption(f"Masa uji {metrik['hari_uji']} hari, semua cabang, DATA SINTETIS.")
    st.dataframe(sim.rename(columns={"kebijakan": "Kebijakan", "porsi_dimasak": "Porsi dimasak", "porsi_sisa": "Porsi sisa",
                                     "uang_terbuang": "Uang terbuang", "porsi_kurang": "Porsi kurang",
                                     "untung_hilang": "Untung hilang", "total_rugi": "Total rugi"}),
                 hide_index=True, width="stretch")
    panjang = sim.melt(id_vars="kebijakan", value_vars=["uang_terbuang", "untung_hilang"], var_name="jenis", value_name="rp")
    panjang["jenis"] = panjang["jenis"].map({"uang_terbuang": "Uang terbuang (sisa)", "untung_hilang": "Untung hilang (kehabisan)"})
    st.plotly_chart(px.bar(panjang, x="kebijakan", y="rp", color="jenis", barmode="stack",
                           color_discrete_map={"Uang terbuang (sisa)": MERAH, "Untung hilang (kehabisan)": ABU},
                           labels={"rp": "Rp", "kebijakan": "", "jenis": ""}), width="stretch")
    st.markdown("**Kuantil saran per menu.** Mode seimbang dihitung dari untung-rugi tiap menu (modal murah atau boleh "
                "dijual besok -> masak lebih berani). Mode hemat memakai angka yang sama tapi paling tinggi median (0.5).")
    st.dataframe(pd.DataFrame(metrik["kuantil_menu"]).rename_axis("menu").reset_index(), hide_index=True)
    st.caption("Harga yang dibayar: lauk lebih sering habis duluan. Keputusan mode ada di pemilik.")
