import { useEffect, useState } from 'react'
import { api } from '../api'
import { rupiah } from '../utils/format'

export default function DataMenu() {
  const [daftarMenu, setDaftarMenu] = useState([])
  const [memuat, setMemuat] = useState(true)
  const [error, setError] = useState(false)
  const [bukaForm, setBukaForm] = useState(false)
  const [nama, setNama] = useState('')
  const [modal, setModal] = useState('')
  const [hargaJual, setHargaJual] = useState('')
  const [bolehBesok, setBolehBesok] = useState(true)

  const muat = () => {
    setMemuat(true)
    setError(false)
    api.menu()
      .then((res) => setDaftarMenu(Array.isArray(res) ? res : res?.items ?? res?.menu ?? []))
      .catch(() => setError(true))
      .finally(() => setMemuat(false))
  }

  useEffect(() => {
    muat()
  }, [])

  async function tambahMenu(e) {
    e.preventDefault()
    if (!nama.trim()) return
    const payload = {
      baru: true,
      nama: nama.trim(),
      modal: Number(modal) || 0,
      harga_jual: Number(hargaJual) || 0,
      boleh_dijual_besok: bolehBesok,
    }
    const hasil = await api.simpanMenu(payload)
    setDaftarMenu((prev) => [
      ...prev,
      hasil && hasil.nama ? hasil : { ...payload, id: Date.now() },
    ])
    setNama('')
    setModal('')
    setHargaJual('')
    setBolehBesok(true)
    setBukaForm(false)
  }

  async function toggleBesok(menu) {
    const nilaiBaru = !(menu.boleh_dijual_besok ?? menu.boleh_besok)
    const diperbarui = {
      ...menu,
      baru: false,
      boleh_dijual_besok: nilaiBaru,
      boleh_besok: nilaiBaru,
    }
    setDaftarMenu((prev) =>
      prev.map((m) => (m.id === menu.id ? diperbarui : m))
    )
    await api.simpanMenu(diperbarui)
  }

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

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="m-0 text-[26px] font-bold leading-tight tracking-tight text-[#22302B]">
          Data menu
        </h1>
        <button
          type="button"
          onClick={() => setBukaForm((v) => !v)}
          className="min-h-12 rounded-lg border-[1.5px] border-[#2F6F5E] bg-[#FFFFFF] px-4 text-base font-semibold text-[#2F6F5E]"
        >
          {bukaForm ? 'Batal' : 'Tambah'}
        </button>
      </div>

      {bukaForm && (
        <form
          onSubmit={tambahMenu}
          className="space-y-3 rounded-[10px] border border-[#DDD8CE] bg-[#FFFFFF] p-4"
        >
          <input
            placeholder="Nama menu"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            required
            className="min-h-12 w-full rounded-lg border border-[#8A8477] bg-[#FFFFFF] px-3 text-base text-[#22302B]"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              placeholder="Modal"
              value={modal}
              onChange={(e) => setModal(e.target.value)}
              className="min-h-12 w-full rounded-lg border border-[#8A8477] bg-[#FFFFFF] px-3 text-base text-[#22302B]"
            />
            <input
              type="number"
              placeholder="Harga jual"
              value={hargaJual}
              onChange={(e) => setHargaJual(e.target.value)}
              className="min-h-12 w-full rounded-lg border border-[#8A8477] bg-[#FFFFFF] px-3 text-base text-[#22302B]"
            />
          </div>
          <label className="flex min-h-11 items-center gap-2 text-[#22302B]">
            <input
              type="checkbox"
              checked={bolehBesok}
              onChange={(e) => setBolehBesok(e.target.checked)}
              className="h-5 w-5 accent-[#2F6F5E]"
            />
            Boleh dijual besok
          </label>
          <button
            type="submit"
            className="min-h-12 w-full rounded-lg border-0 bg-[#2F6F5E] text-base font-semibold text-white"
          >
            Simpan menu
          </button>
        </form>
      )}

      {daftarMenu.length === 0 ? (
        <div className="rounded-[10px] border border-[#DDD8CE] bg-[#FFFFFF] p-4">
          <p className="m-0 text-[#5B6B65]">Belum ada data menu.</p>
        </div>
      ) : (
        <div className="divide-y divide-[#DDD8CE] rounded-[10px] border border-[#DDD8CE] bg-[#FFFFFF]">
          {daftarMenu.map((menu, idx) => {
            const aktifBesok = Boolean(menu.boleh_dijual_besok ?? menu.boleh_besok)
            return (
              <div key={menu.id ?? menu.menu_id ?? idx} className="px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <b className="font-bold text-[#22302B]">{menu.nama}</b>
                  <span className="text-[#5B6B65]">Modal {rupiah(menu.modal)}</span>
                </div>
                <p className="m-0 text-[#5B6B65]">
                  Harga jual {rupiah(menu.harga_jual ?? menu.harga)}
                </p>
                <div className="mt-2.5 flex items-center justify-between gap-3">
                  <span>Boleh dijual besok</span>
                  <button
                    type="button"
                    aria-label={`Boleh dijual besok: ${aktifBesok ? 'ya' : 'tidak'}`}
                    onClick={() => toggleBesok(menu)}
                    className={`relative h-7 w-12 shrink-0 rounded-full border-0 p-0 transition-colors ${
                      aktifBesok ? 'bg-[#2F6F5E]' : 'bg-[#8A8477]'
                    }`}
                  >
                    <span
                      className={`block h-[22px] w-[22px] rounded-full bg-white transition-transform ${
                        aktifBesok ? 'translate-x-[23px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}