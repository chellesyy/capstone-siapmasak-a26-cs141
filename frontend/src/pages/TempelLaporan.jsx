import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '../api'
import { hariIni } from '../utils/format'

export default function TempelLaporan() {
  const [cabangId, setCabangId] = useState('2')
  const [tgl, setTgl] = useState(hariIni())
  const [teks, setTeks] = useState('')
  const [laporanId, setLaporanId] = useState(null)
  const [omzet, setOmzet] = useState('Rp2.450.000')
  const [belanja, setBelanja] = useState('Rp800.000')
  const [baris, setBaris] = useState([])
  const [sudahBaca, setSudahBaca] = useState(false)
  const [memproses, setMemproses] = useState(false)
  const [menyimpan, setMenyimpan] = useState(false)

  const adaSisaLebih = baris.some((b) => Number(b.sisa) > Number(b.dimasak))
  const adaBelumTerbaca = baris.some((b) => Boolean(b.belum_terbaca))

  async function bacaLaporan() {
    if (!teks.trim()) return
    setMemproses(true)
    try {
      const hasil = await api.draft({
        cabang_id: cabangId,
        tanggal: tgl,
        teks,
      })
      setLaporanId(hasil.laporan_id ?? 1)
      setOmzet(hasil.omzet ?? '')
      setBelanja(hasil.belanja ?? '')
      setBaris(hasil.items ?? hasil.menu ?? [])
      setSudahBaca(true)
    } catch {
      toast.error('Gagal memuat. Coba lagi.')
    } finally {
      setMemproses(false)
    }
  }

  function ubahBaris(index, field, nilai) {
    setBaris((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: nilai } : item))
    )
  }

  async function simpanLaporan() {
    if (adaSisaLebih) return
    setMenyimpan(true)
    try {
      const payload = {
        cabang_id: cabangId,
        tanggal: tgl,
        omzet,
        belanja,
        items: baris,
      }
      if (laporanId) {
        await api.ubahLaporan(laporanId, payload)
        await api.konfirmasi(laporanId)
      }
      toast.success(`Laporan Cabang ${cabangId} tersimpan`)
    } catch {
      toast.error('Gagal memuat. Coba lagi.')
    } finally {
      setMenyimpan(false)
    }
  }

  return (
    <div className="flex flex-col gap-3.5">
      <h1 className="m-0 text-[26px] font-bold leading-tight tracking-tight text-[#22302B]">
        Tempel laporan
      </h1>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1.5 block font-semibold text-[#22302B]">Cabang</label>
          <select
            value={cabangId}
            onChange={(e) => setCabangId(e.target.value)}
            className="min-h-12 w-full rounded-lg border border-[#8A8477] bg-[#FFFFFF] px-3 text-base text-[#22302B]"
          >
            <option value="1">Cabang 1</option>
            <option value="2">Cabang 2</option>
            <option value="3">Cabang 3</option>
            <option value="4">Cabang 4</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block font-semibold text-[#22302B]">Tanggal</label>
          <input
            type="date"
            value={tgl}
            onChange={(e) => setTgl(e.target.value)}
            className="min-h-12 w-full rounded-lg border border-[#8A8477] bg-[#FFFFFF] px-3 text-base text-[#22302B]"
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block font-semibold text-[#22302B]">Teks laporan</label>
        <textarea
          rows={7}
          value={teks}
          onChange={(e) => setTeks(e.target.value)}
          className="w-full resize-none rounded-lg border border-[#8A8477] bg-[#FFFFFF] p-3 text-base leading-[1.55] text-[#22302B]"
        />
      </div>

      <button
        type="button"
        onClick={bacaLaporan}
        disabled={memproses}
        className="min-h-12 w-full rounded-lg border-0 bg-[#2F6F5E] text-base font-semibold text-white"
      >
        {memproses ? 'Memuat...' : 'Baca laporan'}
      </button>

      <p className="mt-1.5 mb-0 font-semibold text-[#5B6B65]">Hasil bacaan</p>

      <div className="-mt-1.5 flex flex-col gap-3 rounded-[10px] border border-[#DDD8CE] bg-[#FFFFFF] p-4">
        <p className="m-0 text-[#5B6B65]">Periksa dulu. Semua angka bisa diubah.</p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block font-semibold text-[#22302B]">Omzet</label>
            <input
              value={omzet}
              onChange={(e) => setOmzet(e.target.value)}
              className="min-h-12 w-full rounded-lg border border-[#8A8477] bg-[#FFFFFF] px-3 text-base text-[#22302B]"
            />
          </div>
          <div>
            <label className="mb-1.5 block font-semibold text-[#22302B]">Belanja</label>
            <input
              value={belanja}
              onChange={(e) => setBelanja(e.target.value)}
              className="min-h-12 w-full rounded-lg border border-[#8A8477] bg-[#FFFFFF] px-3 text-base text-[#22302B]"
            />
          </div>
        </div>

        <div className="grid grid-cols-[100px_52px_52px_1fr] items-center gap-1.5 font-semibold text-[#5B6B65]">
          <span>Menu</span>
          <span>Masak</span>
          <span>Sisa</span>
          <span>Habis</span>
        </div>

        {sudahBaca &&
          baris.map((b, idx) => {
            const sisaSalah = Number(b.sisa) > Number(b.dimasak)
            return (
              <div
                key={b.menu_id ?? idx}
                className="grid grid-cols-[100px_52px_52px_1fr] items-center gap-1.5"
              >
                <input
                  aria-label="Menu"
                  value={b.nama ?? ''}
                  onChange={(e) => ubahBaris(idx, 'nama', e.target.value)}
                  className="min-h-11 w-full rounded-lg border border-[#8A8477] bg-[#FFFFFF] px-2 text-base text-[#22302B]"
                />
                <input
                  aria-label="Dimasak"
                  value={b.dimasak ?? 0}
                  onChange={(e) => ubahBaris(idx, 'dimasak', e.target.value)}
                  className="min-h-11 w-full rounded-lg border border-[#8A8477] bg-[#FFFFFF] px-2 text-center text-base text-[#22302B]"
                />
                <input
                  aria-label="Sisa"
                  value={b.sisa ?? 0}
                  onChange={(e) => ubahBaris(idx, 'sisa', e.target.value)}
                  className={`min-h-11 w-full rounded-lg border bg-[#FFFFFF] px-2 text-center text-base ${
                    sisaSalah
                      ? 'border-[#B4443A] font-semibold text-[#B4443A]'
                      : 'border-[#8A8477] text-[#22302B]'
                  }`}
                />
                <input
                  aria-label="Jam habis"
                  value={b.habis_jam ?? ''}
                  onChange={(e) => ubahBaris(idx, 'habis_jam', e.target.value)}
                  className="min-h-11 w-full rounded-lg border border-[#8A8477] bg-[#FFFFFF] px-2 text-center text-base text-[#22302B]"
                />
              </div>
            )
          })}

        {adaBelumTerbaca && (
          <div className="rounded-lg border border-[#E2C57F] bg-[#FBF1D9] px-3 py-2.5 font-semibold text-[#22302B]">
            Baris ini belum terbaca, mohon isi manual.
          </div>
        )}

        <p
          className={`m-0 ${
            adaSisaLebih ? 'font-semibold text-[#B4443A]' : 'text-[#5B6B65]'
          }`}
        >
          Sisa tidak boleh lebih besar dari jumlah dimasak.
        </p>

        <button
          type="button"
          onClick={simpanLaporan}
          disabled={menyimpan || adaSisaLebih}
          className="min-h-12 w-full rounded-lg border-0 bg-[#2F6F5E] text-base font-semibold text-white disabled:opacity-50"
        >
          {menyimpan ? 'Memuat...' : 'Simpan laporan'}
        </button>
      </div>
    </div>
  )
}