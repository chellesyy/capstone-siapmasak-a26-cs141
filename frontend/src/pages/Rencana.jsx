import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Info, Sparkles } from 'lucide-react'
import { api } from '@/api'
import { sessionStore, useMock } from '@/api/client'
import { Button } from '@/components/ui/button'
import { BranchChips, EmptyState, ErrorState, Loadable, PageHeader, useApi } from '@/components/common'
import Photo from '@/components/Photo'
import { RencanaSkeleton } from '@/components/skeletons'
import { categoryOf } from '@/lib/categories'
import { addDays, dateLabel, isoDate } from '@/lib/format'
import { cn } from '@/lib/utils'

function GroupOrder({ branchId, date, rows, onSaved }) {
  const [menuId, setMenuId] = useState(rows[0]?.menuId || '')
  const [portions, setPortions] = useState(null)
  const [status, setStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const reserved = rows.find((row) => row.menuId === menuId)?.reserved ?? 0

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    setStatus('')
    try {
      await api.saveGroupOrder({ branchId, date, menuId, portions: Number(portions ?? reserved) })
      setStatus('Pesanan rombongan tersimpan.')
      setPortions(null)
      onSaved()
    } catch (error) {
      setStatus(error.response?.data?.message || error.response?.data?.error || 'Pesanan belum bisa disimpan.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <details className="card mb-4">
      <summary className="cursor-pointer font-extrabold">Pesanan rombongan</summary>
      <form onSubmit={save} className="mt-3 flex flex-wrap items-end gap-3">
        <label className="min-w-48 flex-1"><span className="label">Menu</span><select className="field" value={menuId} onChange={(event) => { setMenuId(event.target.value); setPortions(null); setStatus('') }} required>{rows.map((r) => <option key={r.menuId} value={r.menuId}>{r.name}</option>)}</select></label>
        <label className="w-36"><span className="label">Total porsi pesanan</span><input className="field" type="number" min="0" max="10000" step="1" required value={portions ?? reserved} onChange={(event) => setPortions(event.target.value)} /></label>
        <Button type="submit" disabled={saving || !menuId}>{saving ? 'Menyimpan…' : 'Simpan pesanan'}</Button>
      </form>
      <p className="mt-2 text-xs text-soft">Jumlah ini ditambahkan ke saran masak. Isi 0 untuk menghapus pesanan menu tersebut.</p>
      {status && <p role="status" className="mt-2 text-sm font-bold">{status}</p>}
    </details>
  )
}

export default function Rencana() {
  const [params] = useSearchParams()
  const owner = sessionStore.get()?.user?.role === 'pemilik'
  const tomorrow = addDays(isoDate(), 1)
  const [branch, setBranch] = useState(params.get('cabang') || ''), [date, setDate] = useState(tomorrow)
  const branches = useApi(() => api.list('branches'), [])
  const active = (branches.data ?? []).filter((b) => b.active)
  const id = active.some((b) => b.id === branch) ? branch : active[0]?.id
  const state = useApi(() => (id && date ? api.recommendations(id, date) : Promise.resolve([])), [id, date])
  return (<>
    <PageHeader title="Rencana Masak" text={owner ? 'Pilih cabang dan tanggal untuk melihat saran porsi tiap menu.' : 'Pilih tanggal untuk melihat saran porsi masak cabang Anda.'} />
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      {owner && <BranchChips branches={active} value={id} onChange={setBranch} />}
      <label className="w-full sm:w-52"><span className="label">Tanggal masak</span><input type="date" className="field" min={isoDate()} value={date} onChange={(e) => setDate(e.target.value || tomorrow)} /></label>
    </div>
    {branches.error ? <ErrorState message={branches.error} onRetry={branches.reload} />
      : branches.loading ? <RencanaSkeleton />
      : !active.length ? <EmptyState title="Belum ada cabang aktif" text="Tambahkan atau aktifkan cabang untuk melihat saran porsi." />
      : <Loadable state={state} skeleton={<RencanaSkeleton />}>{(rows) => {
      const order = owner && !useMock && rows.length > 0 && <GroupOrder key={`${id}:${date}`} branchId={id} date={date} rows={rows} onSaved={state.reload} />
      if (!rows.length || rows.every((row) => !row.result)) return <>{order}<EmptyState title="Belum ada riwayat untuk membuat saran" text="Saran porsi akan muncul setelah tersedia riwayat laporan cabang atau pesanan rombongan." /></>
      const ok = rows.filter((r) => r.result)
      const total = ok.reduce((a, r) => a + r.result.portions, 0)
      return (<>
        {order}
        <section className="relative overflow-hidden rounded-hero bg-gradient-to-br from-lavender via-[#F6EEF9] to-blush p-6 shadow-card md:p-8">
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-[40%] [mask-image:linear-gradient(to_right,transparent,#000_55%)] md:w-[38%]"><Photo name="ingredients" sizes="(min-width:1024px) 30vw, 40vw" /></div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold text-forest"><Sparkles size={14} />Rekomendasi otomatis</span>
          <p className="num mt-4 text-display">{total} <span className="text-xl font-bold">porsi</span></p>
          <p className="mt-1 text-sm font-bold">{dateLabel(date)}</p>
          <p className="mt-1 max-w-[11rem] text-xs text-soft md:max-w-md">Total saran untuk {ok.length} menu aktif di {active.find((b) => b.id === id)?.name}.</p>
        </section>
        <p className="my-4 flex items-start gap-2 text-xs text-soft"><Info size={15} className="mt-px shrink-0" />Saran porsi memakai prediksi LightGBM saat riwayat mencukupi. Jika prediksi belum tersedia, saran memakai rata-rata penjualan dari maksimal 7 laporan terakhir.</p>
        <ul className="grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3">
          {rows.map((r) => {
            const { Icon, solid: tone } = categoryOf(r.category), x = r.result
            const pos = x && x.max > x.min ? ((x.portions - x.min) / (x.max - x.min)) * 100 : 50
            return (<li key={r.menuId} className="card card-hover">
              <div className="flex items-center gap-3"><span className={cn('grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-forest', tone)}><Icon size={22} /></span><h3 className="font-extrabold leading-snug">{r.name}</h3></div>
              {x ? (<>
                <p className="num mt-4 text-5xl font-extrabold tracking-tighter text-forest">{x.portions}<span className="ml-2 text-sm font-bold tracking-normal text-soft">porsi</span></p>
                <div className={cn('relative mt-4 h-3 rounded-full', tone)} aria-hidden="true"><span className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white bg-forest shadow-card" style={{ left: `calc(10px + (100% - 20px) * ${pos / 100})` }} /></div>
                <div className="num mt-2.5 flex justify-between text-xs font-bold text-soft"><span>Min {x.min}</span><span>Maks {x.max}</span></div>
                <p className="mt-2 text-xs text-soft">{x.source === 'lightgbm' ? 'Rentang prediksi LightGBM' : x.source === 'order' ? 'Pesanan yang tercatat' : `Rata-rata dari ${x.samples} laporan`}</p>
                {r.reserved > 0 && <p className="mt-1 text-xs font-bold text-forest">Termasuk {r.reserved} porsi rombongan</p>}
              </>) : <p className="mt-4 rounded-field bg-butter p-4 text-sm font-semibold text-amber">Belum ada riwayat untuk menu ini.</p>}
            </li>)
          })}
        </ul>
      </>)
    }}</Loadable>}
  </>)
}
