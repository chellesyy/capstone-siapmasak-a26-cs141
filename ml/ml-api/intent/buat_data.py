"""Lengkapi data intent sampai 150 per intent dari pola kalimat + daftar kata (data sintetis)."""
import csv, random
from pathlib import Path

random.seed(42)
F = Path(__file__).parent
TARGET = 150
c = random.choice

def menu(): return c(["rendang","gulai ikan","ayam goreng","ayam gulai","ayam bakar","ikan bakar","randang","rndg","gulai lauak","aym bakar"])
def waktu(): return c(["hari ini","kemarin","minggu ini","bulan ini","tadi","patang","kini","hr ini","kmrn"])
def cab(): return c(["cabang 1","cabang 2","cabang 3","cabang kampung","cab 1","cab 4"])
def sapa(): return c(["","","","pak ","bu ","min, ","maaf, ","permisi ","da "])
def akhir(): return c(["",""," ya"," dong"," pak","?"," yo"," min"])
def tanya(): return c(["berapa","brp","bara","berapo"])
def bahan(): return c(["sawi","bawang","cabai","cabe","tomat","daun singkong","santan","jeruk nipis"])
def rb(): return f"{random.randrange(10,250,5)}{c(['rb','ribu','.000'])}"
def omzet():
    n = random.randrange(8,45)
    return c([f"{n/10:g}jt".replace('.',','), f"{n//10}.{n%10}00.000", f"{n*100000}"])
def item():
    m = random.randint(10,40); s = random.randint(1,9)
    return c([f"{menu()} masak {m} sisa {s}", f"{menu()} msk {m} ssa {s}", f"{menu()} {m} porsi habis jam {random.randint(17,21)}",
              f"{menu()} dimasak {m}, tinggal {s}", f"{menu()} masak {m} abih"])

def bungkus(t):
    return sapa() + t if random.random() < .5 else t + akhir()

def laporan():
    kepala = c(["","laporan ","lapor pak, ",f"laporan {cab()} ",f"{cab()} tutup, ","malam pak, "])
    isi = [item() for _ in range(random.randint(1,2))]
    if random.random() < .6: isi.append(c(["omzet ","omset ","uang masuk "]) + omzet())
    if random.random() < .4: isi.append(c([f"belanja {bahan()} {rb()}", f"beli {bahan()} {rb()}", f"kiriman induk ikan {random.randint(4,20)} kg"]))
    random.shuffle(isi)
    return kepala + c([", "," ",". "]).join(isi)

def tanya_angka():
    return bungkus(c([
        f"sisa {menu()} {waktu()} {tanya()}", f"{tanya()} sisa {menu()} {cab()}", f"omzet {cab()} {waktu()} {tanya()}",
        f"{menu()} laku {tanya()} porsi {waktu()}", f"total belanja {waktu()} {tanya()}", f"cek sisa {menu()} {waktu()}",
        f"uang terbuang {cab()} {waktu()}", f"rekap {cab()} {waktu()}", f"{waktu()} {menu()} dimasak {tanya()}",
        f"jam berapa {menu()} habis {waktu()}", f"menu paling banyak sisa {waktu()} apa", f"pendapatan {waktu()} {tanya()}",
        f"mau lihat penjualan {menu()} {waktu()}", f"{tanya()} kg ikan dikirim induk {waktu()}"]))

def tanya_sop():
    lauk = lambda: c([menu(), "lauk sisa", "ikan mentah", "ayam mentah", "bumbu", "santan", "sambal", "nasi"])
    hal = lambda: c(["laporan harian","kiriman induk","belanja bahan","lauk sisa","menu yang habis","laporan yang salah","foto buku laporan"])
    return bungkus(c([
        f"{lauk()} boleh dijual besok", f"{lauk()} disimpan dimana", f"gimana cara simpan {lauk()}", f"{lauk()} tahan berapa lama",
        f"{lauk()} bisa dipanaskan lagi ndak", f"cara memanaskan {lauk()} gimana", f"aturan {hal()} apa", f"cara catat {hal()} gimana",
        f"baa caro manyimpan {lauk()}", f"{menu()} kalau basi diapakan", f"{hal()} harus dilaporkan kemana",
        f"prosedur {hal()} seperti apa", f"{lauk()} buliah dijua isuak ndak", f"kapan {hal()} harus dicek"]))

def lapor_masalah():
    alat = lambda: c(["kompor","kulkas","freezer","lampu dapur","kipas","blender","keran air","panggangan","cctv","mesin kasir","rice cooker","pompa air","exhaust","meja makan"])
    barang = lambda: c(["ikan","ayam","bumbu","gas","arang","beras","santan","sawi","cabe","minyak goreng","es batu"])
    return bungkus(c([
        f"{alat()} rusak", f"{alat()} mati dari {c(['pagi','siang','tadi'])}", f"{alat()} bermasalah di {cab()}", f"{alat()} ndak bisa dipakai",
        f"{barang()} habis", f"stok {barang()} tinggal sedikit", f"kiriman {barang()} belum datang", f"{barang()} alun tibo",
        f"{barang()} yang dikirim kurang {random.randint(1,6)} kg", f"{c(['ikan','ayam','santan'])} kiriman sudah bau", f"{cab()} kehabisan {barang()}",
        c(["keran air bocor","pompa air macet","kompor keluar asap","panggangan patah","saluran cuci piring macet","exhaust keluar asap","atap dapur bocor"]), f"kiriman {barang()} salah", f"{alat()} kami rusak lagi"]))

def di_luar_topik():
    hal = lambda: c(["film","lagu","hp","motor","tiket pesawat","baju","sepatu","laptop","pulsa","kos"])
    tempat = lambda: c(["Bukittinggi","Pariaman","pantai Padang","Jakarta","Solok","bandara","Transmart"])
    org = lambda: c(["bang","kak","bro","uni","uda","boss"])
    return c([
        f"rekomendasi {hal()} yang bagus", f"harga {hal()} sekarang berapa", f"mau jual {hal()} bekas", f"cuaca di {tempat()} gimana",
        f"jalan ke {tempat()} macet ndak", f"jarak ke {tempat()} berapa km", f"halo {org()}", f"apa kabar {org()}",
        f"pinjam uang dulu {org()}", f"lagi sibuk apa {org()}", f"bantu kerjakan PR {c(['matematika','bahasa inggris','fisika'])}",
        f"ceritakan lelucon tentang {c(['kucing','sekolah','kantor'])}", f"siapa juara {c(['liga inggris','badminton','motogp'])}",
        f"bilo {org()} pai ka {tempat()}", f"ado {hal()} murah ndak"]) + c(["",""," ya"," dong","?"])

with open(F / "data_intent.csv", encoding="utf-8-sig", newline="") as f:
    data = [r for r in csv.DictReader(f) if r["teks"]]
kunci = lambda t: " ".join(t.lower().split())
ada = {kunci(r["teks"]) for r in data}
for nama, buat in [("laporan",laporan),("tanya_angka",tanya_angka),("tanya_sop",tanya_sop),
                   ("lapor_masalah",lapor_masalah),("di_luar_topik",di_luar_topik)]:
    n = sum(r["intent"] == nama for r in data)
    while n < TARGET:
        t = " ".join(buat().split()).replace("??","?")
        if kunci(t) not in ada:
            ada.add(kunci(t)); data.append({"teks": t, "intent": nama}); n += 1
with open(F / "data_intent.csv", "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=["teks","intent"], extrasaction="ignore"); w.writeheader(); w.writerows(data)
print("Total baris:", len(data))
