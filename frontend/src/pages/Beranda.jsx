import { useEffect, useState } from 'react'
import { api } from '../api'
import { hariIni, rupiah, tanggal } from '../utils/format'
import KartuCabang from '../components/KartuCabang'

function geserTanggal(tglStr, selisihHari) {
  const dasar = new Date(`${tglStr}T00:00:00`)
  const d = Number.isNaN(dasar.getTime()) ? new Date() : dasar
  d.setDate(d.getDate() + selisihHari)
  return d.toISOString().slice(0, 10)
}

export default function Beranda() {
  const [tgl, setTgl] = useState(hariIni())
  const [data, setData] = useState(null)
  const [memuat, setMemuat] = useState(true)
  const [error, setError] = useState(false)

  const muat = () => {
    setMemuat(true)
    setError(false)
    api.rekapHarian(tgl)
      .then(setData)
      .catch(() => setError(true))
      .finally(() => setMemuat(false))
  }

  useEffect(() => {
    muat()
  }, [tgl])

  return (
    <div className="flex flex-col gap-3.5">
      <h1 className="m-0 text-[26px] font-bold leading-tight tracking-tight text-[#22302B]">
        Beranda
      </h1>

      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Hari sebelumnya"
          onClick={() => setTgl((prev) => geserTanggal(prev, -1))}
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#BDB6A8] bg-[#FFFFFF] p-0 text-[#22302B]"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="h-5 w-5 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
          >
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>

        <b className="font-semibold text-[#22302B]">{tanggal(tgl)}</b>

        <button
          type="button"
          aria-label="Hari berikutnya"
          onClick={() => setTgl((prev) => geserTanggal(prev, 1))}
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#BDB6A8] bg-[#FFFFFF] p-0 text-[#22302B]"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="h-5 w-5 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
          >
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {memuat && <p className="m-0 text-[#5B6B65]">Memuat...</p>}

      {error && (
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
      )}

      {!memuat && !error && (!data || !data.cabang || data.cabang.length === 0) && (
        <div className="rounded-[10px] border border-[#DDD8CE] bg-[#FFFFFF] p-4">
          <p className="m-0 text-[#5B6B65]">Belum ada laporan untuk tanggal ini.</p>
        </div>
      )}

      {!memuat && !error && data && data.cabang && data.cabang.length > 0 && (
        <>
          <div className="rounded-[10px] border border-[#DDD8CE] bg-[#FFFFFF] p-4">
            <p className="m-0 font-semibold text-[#5B6B65]">Uang terbuang hari ini</p>
            <p className="my-1 mb-3 text-[40px] font-bold leading-[1.1] tracking-tight text-[#B4443A]">
              {rupiah(data.total_rupiah_terbuang)}
            </p>
            <div className="flex gap-1.5">
              {data.cabang.map((c, idx) => (
                <i
                  key={c.cabang_id ?? idx}
                  className={`h-2 flex-1 rounded ${
                    c.sudah_lapor ? 'bg-[#2F6F5E]' : 'bg-[#DDD8CE]'
                  }`}
                />
              ))}
            </div>
            <p className="mt-2 mb-0 text-[#5B6B65]">
              {data.cabang.filter((c) => c.sudah_lapor).length} dari {data.cabang.length} cabang sudah lapor
            </p>
          </div>

          <p className="mt-1 mb-0 font-semibold text-[#5B6B65]">Per cabang</p>

          <div className="divide-y divide-[#DDD8CE] rounded-[10px] border border-[#DDD8CE] bg-[#FFFFFF]">
            {data.cabang.map((c) => (
              <KartuCabang key={c.cabang_id} c={c} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}