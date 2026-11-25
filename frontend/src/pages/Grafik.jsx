import { useEffect, useState } from 'react'
import { api } from '../api'
import { hariIni, rupiah } from '../utils/format'

function hitungDari(jumlahHari) {
  const dasar = new Date(`${hariIni()}T00:00:00`)
  const tgl = Number.isNaN(dasar.getTime()) ? new Date() : dasar
  tgl.setDate(tgl.getDate() - (jumlahHari - 1))
  return tgl.toISOString().slice(0, 10)
}

export default function Grafik() {
  const [rentang, setRentang] = useState(7)
  const [daftarCabang, setDaftarCabang] = useState([])
  const [cabangId, setCabangId] = useState('semua')
  const [data, setData] = useState(null)
  const [memuat, setMemuat] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    api.cabang()
      .then((res) => {
        const list = Array.isArray(res) ? res : res?.cabang ?? res?.items ?? []
        setDaftarCabang(list)
      })
      .catch(() => {})
  }, [])

  const muat = () => {
    setMemuat(true)
    setError(false)
    api.rekapTerbuang(hitungDari(rentang), hariIni())
      .then(setData)
      .catch(() => setError(true))
      .finally(() => setMemuat(false))
  }

  useEffect(() => {
    muat()
  }, [rentang, cabangId])

  if (memuat) return <p className="m-0 text-[#5B6B65]">Memuat...</p>

  if (error) {
    return (
      <div className="space-y-3 rounded-[10px] border border-[#DDD8CE] bg-[#FFFFFF] p-4">
        <p className="m-0 text-[#B4443A]">Gagal memuat. Coba lagi.</p>
        <button
          type="button"
          onClick={muat}
          className="min-h-12 w-full rounded-lg border-0 bg-[#2F6F5E] font-semibold text-white"
        >
          Coba lagi
        </button>
      </div>
    )
  }

  const perMenu = data?.per_menu ?? []
  const perHari = data?.per_hari ?? []
  const maxMenu = Math.max(1, ...perMenu.map((m) => Number(m.rupiah_terbuang) || 0))
  const maxHari = Math.max(1, ...perHari.map((h) => Number(h.rupiah_terbuang) || 0))

  return (
    <div className="flex flex-col gap-3.5">
      <h1 className="m-0 text-[26px] font-bold leading-tight tracking-tight text-[#22302B]">
        Grafik
      </h1>

      <div className="flex rounded-lg border border-[#BDB6A8] bg-[#FFFFFF] p-[3px]">
        {[7, 30].map((hari) => (
          <button
            key={hari}
            type="button"
            onClick={() => setRentang(hari)}
            className={`min-h-11 flex-1 rounded-[6px] border-0 text-base ${
              rentang === hari
                ? 'bg-[#2F6F5E] font-semibold text-white'
                : 'bg-transparent font-medium text-[#5B6B65]'
            }`}
          >
            {hari} hari
          </button>
        ))}
      </div>

      <div>
        <label className="mb-1.5 block font-semibold text-[#22302B]">Cabang</label>
        <select
          value={cabangId}
          onChange={(e) => setCabangId(e.target.value)}
          className="min-h-12 w-full rounded-lg border border-[#8A8477] bg-[#FFFFFF] px-3 text-base text-[#22302B]"
        >
          <option value="semua">Semua cabang</option>
          {daftarCabang.map((c, idx) => {
            const val = String(c.id ?? c.cabang_id ?? idx + 1)
            return (
              <option key={val} value={val}>
                {c.nama ?? `Cabang ${val}`}
              </option>
            )
          })}
        </select>
      </div>

      <div className="rounded-[10px] border border-[#DDD8CE] bg-[#FFFFFF] p-4">
        <p className="m-0 font-semibold text-[#5B6B65]">Uang terbuang per menu</p>
        {perMenu.map((m, idx) => {
          const nilai = Number(m.rupiah_terbuang) || 0
          const lebar = Math.round((nilai / maxMenu) * 100)
          return (
            <div key={m.menu_id ?? idx} className="mt-3.5">
              <div className="flex items-start justify-between gap-3">
                <span>{m.nama}</span>
                <span className="font-bold text-[#B4443A]">{rupiah(nilai)}</span>
              </div>
              <div className="mt-2 h-2.5 rounded-[5px] bg-[#ECE8E0]">
                <i
                  className="block h-full rounded-[5px] bg-[#D9776C]"
                  style={{ width: `${lebar}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>

      <div className="rounded-[10px] border border-[#DDD8CE] bg-[#FFFFFF] p-4">
        <p className="m-0 font-semibold text-[#5B6B65]">Uang terbuang per hari</p>
        <p className="mt-0 mb-2 text-[#5B6B65]">Tanggal, November 2026</p>

        <svg
          viewBox="0 0 288 156"
          width="100%"
          role="img"
          aria-label="Uang terbuang per hari"
        >
          <path d="M0 74H288M0 24H288" stroke="#DDD8CE" />
          <path d="M0 124.5H288" stroke="#8A8477" />
          <text x="0" y="68" fontSize="16" fill="#5B6B65" fontFamily="Inter,sans-serif">
            100 rb
          </text>
          <text x="0" y="18" fontSize="16" fill="#5B6B65" fontFamily="Inter,sans-serif">
            200 rb
          </text>
          {perHari.slice(0, 7).map((h, idx) => {
            const nilai = Number(h.rupiah_terbuang) || 0
            const tinggi = Math.max(6, Math.round((nilai / maxHari) * 120))
            const y = 124 - tinggi
            const x = 4 + idx * 40
            const labelTgl = String(h.tanggal ?? '').slice(-2)
            return (
              <g key={h.tanggal ?? idx}>
                <rect
                  x={x}
                  y={y}
                  width="28"
                  height={tinggi}
                  rx="3"
                  fill="#D9776C"
                />
                <text
                  x={x + 14}
                  y="148"
                  textAnchor="middle"
                  fontSize="16"
                  fill="#5B6B65"
                  fontFamily="Inter,sans-serif"
                >
                  {labelTgl}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}