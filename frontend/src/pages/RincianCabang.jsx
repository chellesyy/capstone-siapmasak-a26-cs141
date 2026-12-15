import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, CalendarDays, MapPin, Store, UserRound } from 'lucide-react'
import { api } from '@/api'
import { sessionStore } from '@/api/client'
import { Badge, EmptyState, ErrorState, PageHeader, Segmented } from '@/components/common'
import { BranchDetailSkeleton } from '@/components/skeletons'
import { Button } from '@/components/ui/button'
import { addDays, isoDate, number, rupiah } from '@/lib/format'
import CabangDetail from './CabangDetail'

const PERIODS = [
  ['today', 'Hari ini'],
  ['7', '7 hari terakhir'],
  ['30', '30 hari terakhir'],
  ['custom', 'Rentang tanggal'],
]

function periodRange(period) {
  const to = isoDate()
  if (period === 'today') return { from: to, to }
  return { from: addDays(to, -(Number(period) - 1)), to }
}

export default function RincianCabang() {
  const session = sessionStore.get()
  const [searchParams, setSearchParams] = useSearchParams()
  const [branches, setBranches] = useState([])
  const [selected, setSelected] = useState('')
  const [period, setPeriod] = useState('today')
  const [draft, setDraft] = useState({ from: addDays(isoDate(), -6), to: isoDate() })
  const [applied, setApplied] = useState(null)
  const [rangeError, setRangeError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [details, setDetails] = useState([])
  const [reloadKey, setReloadKey] = useState(0)

  const ownBranchId = session?.user?.role === 'kepala_cabang' ? String(session.user.cabang_id || '') : ''
  const requestedBranchId = searchParams.get('cabang')

  useEffect(() => {
    let live = true
    setLoading(true)
    setError('')
    api.list('branches').then((list) => {
      if (!live) return
      const active = (list || []).filter((b) => b.active)
      const visible = ownBranchId ? active.filter((b) => String(b.id) === ownBranchId) : active
      setBranches(visible)
      const requestedVisible = requestedBranchId && visible.some((b) => String(b.id) === String(requestedBranchId))
      setSelected(ownBranchId || (requestedVisible ? String(requestedBranchId) : ''))
    }).catch((err) => live && setError(err.response?.data?.message || err.response?.data?.error || 'Gagal memuat daftar cabang.'))
      .finally(() => live && setLoading(false))
    return () => { live = false }
  }, [ownBranchId, requestedBranchId, reloadKey])

  useEffect(() => {
    let live = true
    if (!branches.length) return
    setLoading(true)
    setError('')
    if (period === 'custom' && !applied) { setLoading(false); return }
    const range = period === 'custom' ? applied : periodRange(period)
    const ids = selected ? [selected] : branches.map((b) => b.id)
    Promise.all(ids.map((id) => api.branchMonitoring(id, range.from, range.to).then((data) => ({ id, data }))))
      .then((rows) => live && setDetails(rows))
      .catch((err) => live && setError(err.response?.data?.message || 'Gagal memuat rincian cabang.'))
      .finally(() => live && setLoading(false))
    return () => { live = false }
  }, [branches, selected, period, applied, reloadKey])

  function applyRange() {
    if (!draft.from || !draft.to) return setRangeError('Isi tanggal mulai dan tanggal akhir.')
    if (draft.from > draft.to) return setRangeError('Tanggal mulai tidak boleh setelah tanggal akhir.')
    if (draft.to > isoDate()) return setRangeError('Tanggal akhir tidak boleh di masa depan.')
    setRangeError('')
    setApplied({ ...draft })
  }

  const aggregate = details.reduce((acc, row) => {
    const s = row.data?.summary
    if (!s) return acc
    acc.revenue += s.revenue || 0
    acc.cooked += s.cooked || 0
    acc.sold += s.sold || 0
    acc.leftover += s.leftover || 0
    acc.waste += s.waste || 0
    return acc
  }, { revenue: 0, cooked: 0, sold: 0, leftover: 0, waste: 0 })
  const activeRange = period === 'custom'
    ? applied
    : periodRange(period)

  return <>
    <PageHeader title="Rincian Cabang" text="Pantau penjualan, produksi, food waste, dan laporan setiap cabang." />

    <div className="mb-5 grid gap-3">
      <label className="grid max-w-md gap-2">
        <span className="label !mb-0">Pilih cabang</span>
        <select className="field" value={selected} disabled={Boolean(ownBranchId)} onChange={(e) => {
          const value = e.target.value
          setSelected(value)
          if (value) setSearchParams({ cabang: value })
          else setSearchParams({})
        }}>
          {!ownBranchId && <option value="">Seluruh cabang</option>}
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </label>
      <Segmented label="Periode laporan" value={period} onChange={(value) => { setPeriod(value); setRangeError('') }} options={PERIODS} />
      {period === 'custom' && <div className="card grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label><span className="label">Dari tanggal</span><input type="date" className="field" max={isoDate()} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></label>
        <label><span className="label">Sampai tanggal</span><input type="date" className="field" max={isoDate()} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></label>
        <Button onClick={applyRange}>Terapkan</Button>
        {rangeError && <p role="alert" className="text-sm font-bold text-coral sm:col-span-3">{rangeError}</p>}
      </div>}
    </div>

    {loading ? <BranchDetailSkeleton />
      : period === 'custom' && !applied ? <EmptyState title="Pilih rentang tanggal" text="Tentukan tanggal mulai dan tanggal akhir, lalu tekan Terapkan." />
      : error ? <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} />
      : !branches.length ? <EmptyState title="Tidak ada cabang" text="Cabang aktif belum tersedia." />
      : <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-card bg-gradient-to-br from-forest to-emerald p-4 text-white shadow-card"><p className="text-xs text-mint">Omzet</p><p className="num mt-2 text-xl font-extrabold">{rupiah(aggregate.revenue)}</p></div>
          <div className="rounded-card bg-sage p-4 shadow-card"><p className="text-xs text-soft">Dimasak</p><p className="num mt-2 text-xl font-extrabold">{number(aggregate.cooked)} porsi</p></div>
          <div className="rounded-card bg-sky p-4 shadow-card"><p className="text-xs text-soft">Terjual</p><p className="num mt-2 text-xl font-extrabold">{number(aggregate.sold)} porsi</p></div>
          <div className="rounded-card bg-butter p-4 shadow-card"><p className="text-xs text-soft">Food waste</p><p className="num mt-2 text-xl font-extrabold">{rupiah(aggregate.waste)}</p></div>
        </div>

        {selected && activeRange && <div className="mt-6">
          <CabangDetail
            idOverride={selected}
            hideBack
            hideFilters
            hideActions
            rangeOverride={activeRange}
          />
        </div>}
        {!selected && <div className="mt-6 grid gap-3 md:grid-cols-2">
          {details.map(({ id, data }) => {
            const branch = branches.find((b) => String(b.id) === String(id))
            if (!branch) return null
            const s = data.summary || { revenue: 0, cooked: 0, sold: 0, leftover: 0, waste: 0 }
            const status = data.status || { reportedDays: 0, totalDays: 0 }
            return <article key={id} className="card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold">{branch.name}</h2>
                  <Badge tone={branch.active ? 'good' : 'off'}>{branch.active ? 'Aktif' : 'Nonaktif'}</Badge>
                </div>
                <Store className="text-emerald" size={22} />
              </div>
              <ul className="mt-3 grid gap-1.5 text-xs text-soft">
                <li className="flex items-center gap-2"><MapPin size={14} />{branch.address || 'Alamat belum diisi'}</li>
                <li className="flex items-center gap-2"><UserRound size={14} />{branch.manager || 'Penanggung jawab belum diisi'}</li>
                <li className="flex items-center gap-2"><CalendarDays size={14} />{status.reportedDays} dari {status.totalDays} hari dilaporkan</li>
              </ul>
              <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-field bg-sage p-3"><dt className="text-xs text-soft">Omzet</dt><dd className="num mt-1 font-extrabold">{rupiah(s.revenue)}</dd></div>
                <div className="rounded-field bg-sky p-3"><dt className="text-xs text-soft">Terjual</dt><dd className="num mt-1 font-extrabold">{number(s.sold)} porsi</dd></div>
                <div className="rounded-field bg-butter p-3"><dt className="text-xs text-soft">Sisa</dt><dd className="num mt-1 font-extrabold">{number(s.leftover)} porsi</dd></div>
                <div className="rounded-field bg-coral-soft p-3"><dt className="text-xs text-[#8C3425]">Kerugian</dt><dd className="num mt-1 font-extrabold text-[#9E3424]">{rupiah(s.waste)}</dd></div>
              </dl>
              <Button variant="soft" className="mt-4 w-full" onClick={() => {
                setSelected(String(id))
                setSearchParams({ cabang: String(id) })
              }}>Lihat laporan lengkap <ArrowRight size={17} /></Button>
            </article>
          })}
        </div>}
      </>
    }
  </>
}
