import { useEffect, useState } from 'react'
import { api } from '../api'
import { hariIni } from '../utils/format'

export default function Rencana() {
  const [daftarCabang, setDaftarCabang] = useState([])
  const [cabangId, setCabangId] = useState('2')
  const [tgl, setTgl] = useState(hariIni())
  const [data, setData] = useState(null)
  const [memuat, setMemuat] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    api.cabang()
      .then((res) => {
        const list = Array.isArray(res) ? res : res?.cabang ?? res?.items ?? []
        setDaftarCabang(list)
        if (list.length > 0) {
          setCabangId(String(list[0].id ?? list[0].cabang_id ?? '2'))
        }
      })
      .catch(() => {})
  }, [])

  const muat = () => {
    setMemuat(true)
    setError(false)
    api.rencana(cabangId, tgl)
      .then(setData)
      .catch(() => setError(true))
      .finally(() => setMemuat(false))
  }

  useEffect(() => {
    muat()
  }, [cabangId, tgl])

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

  const daftarRencana = Array.isArray(data)
    ? data
    : data?.items ?? data?.rencana ?? data?.menu ?? data?.data ?? []

  return (
    <div className="flex flex-col gap-3.5">
      <h1 className="m-0 text-[26px] font-bold leading-tight tracking-tight text-[#22302B]">
        Rencana masak
      </h1>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1.5 block font-semibold text-[#22302B]">Cabang</label>
          <select
            value={cabangId}
            onChange={(e) => setCabangId(e.target.value)}
            className="min-h-12 w-full rounded-lg border border-[#8A8477] bg-[#FFFFFF] px-3 text-base text-[#22302B]"
          >
            {daftarCabang.length > 0 ? (
              daftarCabang.map((c, idx) => {
                const val = String(c.id ?? c.cabang_id ?? idx + 1)
                return (
                  <option key={val} value={val}>
                    {c.nama ?? `Cabang ${val}`}
                  </option>
                )
              })
            ) : (
              <>
                <option value="1">Cabang 1</option>
                <option value="2">Cabang 2</option>
                <option value="3">Cabang 3</option>
                <option value="4">Cabang 4</option>
              </>
            )}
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

      {daftarRencana.length === 0 ? (
        <div className="rounded-[10px] border border-[#DDD8CE] bg-[#FFFFFF] p-4">
          <p className="m-0 text-[#5B6B65]">Belum ada rencana masak untuk tanggal ini.</p>
        </div>
      ) : (
        <div className="divide-y divide-[#DDD8CE] rounded-[10px] border border-[#DDD8CE] bg-[#FFFFFF]">
          {daftarRencana.map((item, idx) => {
            const saran = Number(item.saran_porsi ?? item.saran ?? 0)
            const min = Number(item.rentang_min ?? item.min ?? 0)
            const max = Number(item.rentang_max ?? item.max ?? 40)
            const skala = Math.max(40, max + 8)
            const kiri = Math.min(100, Math.max(0, (min / skala) * 100))
            const lebar = Math.min(100 - kiri, Math.max(4, ((max - min) / skala) * 100))
            const posisiSaran = Math.min(98, Math.max(2, (saran / skala) * 100))

            return (
              <div key={item.menu_id ?? item.id ?? idx} className="px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="m-0 font-bold text-[#22302B]">{item.nama}</p>
                    <p className="m-0 text-[#5B6B65]">
                      Rentang {min} sampai {max}
                    </p>
                  </div>
                  <p className="m-0 text-[32px] font-bold leading-[1.1] text-[#2F6F5E]">
                    {saran}
                    <span className="text-base font-medium text-[#5B6B65]"> porsi</span>
                  </p>
                </div>

                <div className="relative mt-3 h-2.5 rounded-[5px] bg-[#ECE8E0]">
                  <i
                    className="absolute inset-y-0 rounded-[5px] bg-[#2F6F5E]/30"
                    style={{ left: `${kiri}%`, width: `${lebar}%` }}
                  />
                  <i
                    className="absolute -top-1 h-[18px] w-1 rounded-sm bg-[#2F6F5E]"
                    style={{ left: `${posisiSaran}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}

      <p className="m-0 text-[#5B6B65]">
        Saran porsi dihitung dari rata-rata hari yang sama dalam 4 minggu terakhir. Garis
        tebal adalah saran, area hijau adalah rentang aman.
      </p>
    </div>
  )
}