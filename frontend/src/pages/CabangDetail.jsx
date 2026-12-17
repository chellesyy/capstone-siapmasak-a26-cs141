import CategoryIcon from '@/components/CategoryIcon'
/** Pemantauan satu cabang: ringkasan operasional, rincian produksi per menu, dan rincian lauk terbuang. */
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarX2, ChefHat, ClipboardPaste, Clock, Info, MapPin, UserRound } from 'lucide-react'
import { api } from '@/api'
import { Badge, EmptyState, ErrorState, Loadable, Segmented, Sk, useApi } from '@/components/common'
import { BranchDetailSkeleton } from '@/components/skeletons'
import { Button } from '@/components/ui/button'
import { categoryLabel, categoryOf } from '@/lib/categories'
import { addDays, dateLabel, isoDate, number, percent, rangeLabel, rupiah } from '@/lib/format'
import { cn } from '@/lib/utils'

const PERIODS = [['today', 'Hari ini'], ['7', '7 hari terakhir'], ['30', '30 hari terakhir'], ['custom', 'Rentang tanggal']]
const WASTE_PAGE = 10
const shortDate = (d) => dateLabel(d, { day: 'numeric', month: 'short', year: 'numeric' })

function rangeFor(period) {
  const today = isoDate()
  return period === 'today' ? { from: today, to: today } : { from: addDays(today, -(Number(period) - 1)), to: today }
}
const MenuThumb = ({ category }) => <span className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-sage ring-1 ring-black/5"><CategoryIcon category={category} className="h-full w-full" /></span>
const Th = ({ children, right }) => <th scope="col" className={cn('whitespace-nowrap px-4 py-3 text-xs font-bold text-soft', right ? 'text-right' : 'text-left')}>{children}</th>
const Section = ({ title, text, children }) => <section className="mt-8"><h2 className="text-lg font-extrabold">{title}</h2>{text && <p className="mb-3 mt-0.5 text-xs text-soft">{text}</p>}{children}</section>

function Stat({ label, value, sub, tone }) {
  return <div className={cn('rounded-card p-4 shadow-card md:p-5', tone)}><p className="text-xs font-semibold text-soft">{label}</p><p className="num mt-2 whitespace-nowrap text-xl font-extrabold tracking-tight md:text-[1.35rem]">{value}</p>{sub && <p className="mt-1 text-xs text-soft">{sub}</p>}</div>
}

function Report({ d, branch }) {
  const [showAll, setShowAll] = useState(false)
  const { status, summary, menus, waste, range } = d
  const today = isoDate()
  const isToday = range.from === today && range.to === today

  if (!status.hasReports) {
    return <EmptyState visual={<span className="grid h-16 w-16 place-items-center rounded-full bg-butter text-amber"><CalendarX2 size={30} aria-hidden="true" /></span>}
      title="Belum ada laporan" text={isToday ? `${branch?.name ?? 'Cabang ini'} belum mengirim laporan hari ini. Rincian produksi dan lauk terbuang belum tersedia.` : `Tidak ada laporan untuk ${branch?.name ?? 'cabang ini'} pada ${rangeLabel(range.from, range.to)}. Rincian produksi dan lauk terbuang belum tersedia.`}>
      {branch?.active && <Button asChild><Link to={`/tempel?cabang=${d.branch.id}`}><ClipboardPaste size={18} />Tempel laporan</Link></Button>}
    </EmptyState>
  }

  const missing = status.missingDates
  const wasteRows = showAll ? waste : waste.slice(0, WASTE_PAGE)
  return (<>
    {missing.length > 0 && <div role="status" className="mb-4 flex items-start gap-3 rounded-card bg-butter p-4">
      <Info size={19} className="mt-0.5 shrink-0 text-amber" aria-hidden="true" />
      <div className="min-w-0"><p className="text-sm font-extrabold text-amber">Data belum lengkap: laporan tersedia untuk {status.reportedDays} dari {status.totalDays} hari</p>
        <p className="mt-1 break-words text-xs text-[#6b4a00]">Belum ada laporan: {missing.slice(0, 8).map((m) => rangeLabel(m, m)).join(', ')}{missing.length > 8 ? `, dan ${missing.length - 8} hari lainnya` : ''}. Angka di bawah hanya dihitung dari hari yang sudah dilaporkan.</p></div>
    </div>}

    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-5">
      <Stat label="Porsi dimasak" value={number(summary.cooked)} sub={`${percent(summary.sellThrough, 0)} terjual`} tone="bg-sage" />
      <Stat label="Porsi terjual" value={number(summary.sold)} sub={`Omzet ${rupiah(summary.revenue)}`} tone="bg-sky" />
      <Stat label="Porsi sisa (terbuang)" value={number(summary.leftover)} sub="Sisa dihitung terbuang" tone="bg-butter" />
      <Stat label="Total kerugian" value={rupiah(summary.waste)} sub={summary.wasteShare != null ? `${percent(summary.wasteShare)} dari omzet` : null} tone="bg-coral-soft [&_p:first-child]:!text-[#8C3425] [&_p:nth-child(2)]:text-[#9E3424]" />
      <div className="col-span-2 md:col-span-1"><Stat label="Omzet" value={rupiah(summary.revenue)} sub={`${status.reportedDays} hari dilaporkan`} tone="bg-gradient-to-br from-forest to-emerald text-white [&_p]:!text-white/90" /></div>
    </div>

    <Section title="Rincian makanan yang dimasak" text={`Per menu, ${rangeLabel(range.from, range.to)}. Porsi sisa dianggap terbuang, sesuai definisi di SiapMasak.`}>
      <div className="card hidden overflow-x-auto !p-0 md:block">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="border-b border-forest/10 bg-sage/60"><tr><Th>Menu</Th><Th>Kategori</Th><Th right>Dimasak</Th><Th right>Terjual</Th><Th right>Sisa / terbuang</Th><Th right>Kerugian</Th></tr></thead>
          <tbody>{menus.map((m) => <tr key={m.menuId} className="border-b border-forest/5 last:border-0">
            <td className="px-4 py-3"><div className="flex items-center gap-3"><MenuThumb category={m.category} /><span className="font-bold">{m.name}</span></div></td>
            <td className="px-4 py-3 text-soft">{categoryLabel(m.category)}</td>
            <td className="num px-4 py-3 text-right">{number(m.cooked)}</td><td className="num px-4 py-3 text-right">{number(m.sold)}</td>
            <td className="num px-4 py-3 text-right font-bold">{number(m.leftover)}</td><td className={cn('num px-4 py-3 text-right font-bold', m.waste ? 'text-[#9E3424]' : 'text-soft')}>{rupiah(m.waste)}</td></tr>)}</tbody>
          <tfoot><tr className="border-t border-forest/10 bg-sage/40 font-extrabold"><td className="px-4 py-3" colSpan={2}>Total</td><td className="num px-4 py-3 text-right">{number(summary.cooked)}</td><td className="num px-4 py-3 text-right">{number(summary.sold)}</td><td className="num px-4 py-3 text-right">{number(summary.leftover)}</td><td className="num px-4 py-3 text-right text-[#9E3424]">{rupiah(summary.waste)}</td></tr></tfoot>
        </table>
      </div>
      <ul className="grid gap-3 md:hidden">{menus.map((m) => <li key={m.menuId} className="card !p-4">
        <div className="flex items-center gap-3"><MenuThumb category={m.category} /><div className="min-w-0 flex-1"><p className="font-extrabold leading-snug">{m.name}</p><p className="text-xs text-soft">{categoryLabel(m.category)}</p></div></div>
        <dl className="num mt-3 grid grid-cols-3 gap-2 text-center text-xs"><div className="rounded-field bg-sage p-2"><dt className="text-soft">Dimasak</dt><dd className="text-base font-extrabold">{number(m.cooked)}</dd></div><div className="rounded-field bg-sky p-2"><dt className="text-soft">Terjual</dt><dd className="text-base font-extrabold">{number(m.sold)}</dd></div><div className="rounded-field bg-butter p-2"><dt className="text-soft">Sisa</dt><dd className="text-base font-extrabold">{number(m.leftover)}</dd></div></dl>
        <p className="num mt-2 text-right text-xs font-bold text-[#9E3424]">Kerugian {rupiah(m.waste)}</p></li>)}</ul>
    </Section>

    <Section title="Rincian makanan yang terbuang" text="Kerugian = porsi terbuang × modal per porsi pada tanggal laporan.">
      {waste.length === 0
        ? <EmptyState className="!py-8" title="Tidak ada lauk terbuang" text="Seluruh porsi yang dimasak terjual pada periode ini." />
        : <>
          <div className="card hidden overflow-x-auto !p-0 md:block">
            <table className="w-full min-w-[36rem] text-sm">
              <thead className="border-b border-forest/10 bg-sage/60"><tr><Th>Tanggal laporan</Th><Th>Menu</Th><Th right>Porsi terbuang</Th><Th right>Modal per porsi</Th><Th right>Total kerugian</Th></tr></thead>
              <tbody>{wasteRows.map((w) => <tr key={w.date + w.menuId} className="border-b border-forest/5 last:border-0"><td className="whitespace-nowrap px-4 py-3 text-soft">{shortDate(w.date)}</td><td className="px-4 py-3"><div className="flex items-center gap-3"><MenuThumb category={w.category} /><span className="font-bold">{w.name}</span></div></td><td className="num px-4 py-3 text-right">{number(w.leftover)} porsi</td><td className="num px-4 py-3 text-right">{rupiah(w.unitCost)}</td><td className="num px-4 py-3 text-right font-bold text-[#9E3424]">{rupiah(w.waste)}</td></tr>)}</tbody>
              <tfoot><tr className="border-t border-forest/10 bg-sage/40 font-extrabold"><td className="px-4 py-3" colSpan={2}>Total ({waste.length} baris)</td><td className="num px-4 py-3 text-right">{number(summary.leftover)} porsi</td><td className="px-4 py-3" /><td className="num px-4 py-3 text-right text-[#9E3424]">{rupiah(summary.waste)}</td></tr></tfoot>
            </table>
          </div>
          <ul className="grid gap-3 md:hidden">{wasteRows.map((w) => <li key={w.date + w.menuId} className="card !p-4">
            <div className="flex items-center gap-3"><MenuThumb category={w.category} /><div className="min-w-0 flex-1"><p className="font-extrabold leading-snug">{w.name}</p><p className="text-xs text-soft">{shortDate(w.date)}</p></div><p className="num text-right text-base font-extrabold text-[#9E3424]">{rupiah(w.waste)}</p></div>
            <p className="num mt-2 text-xs text-soft">{number(w.leftover)} porsi × {rupiah(w.unitCost)} per porsi</p></li>)}
            <li className="card !p-4"><div className="flex justify-between font-extrabold"><span>Total</span><span className="num text-[#9E3424]">{rupiah(summary.waste)}</span></div><p className="num mt-1 text-xs text-soft">{number(summary.leftover)} porsi terbuang</p></li></ul>
          {waste.length > WASTE_PAGE && <Button variant="soft" className="mt-3 w-full sm:w-auto" onClick={() => setShowAll(!showAll)}>{showAll ? 'Tampilkan lebih sedikit' : `Tampilkan semua (${waste.length} baris)`}</Button>}
        </>}
    </Section>
  </>)
}

export default function CabangDetail({ idOverride, hideBack = false, hideFilters = false, rangeOverride = null, hideActions = false }) {
  const params = useParams()
  const id = idOverride || params.id
  const [period, setPeriod] = useState('today')
  const [draft, setDraft] = useState({ from: addDays(isoDate(), -6), to: isoDate() })
  const [applied, setApplied] = useState(null), [rangeError, setRangeError] = useState('')
  const waiting = !rangeOverride && period === 'custom' && !applied
  const { from, to } = rangeOverride || (period === 'custom' ? applied ?? draft : rangeFor(period))
  const branches = useApi(() => api.list('branches'), [])
  const branch = branches.data?.find((b) => b.id === id)
  const state = useApi(() => (waiting ? new Promise(() => {}) : api.branchMonitoring(id, from, to)), [id, from, to, waiting])

  function applyRange() {
    const today = isoDate()
    if (!draft.from || !draft.to) return setRangeError('Isi tanggal mulai dan tanggal akhir.')
    if (draft.from > draft.to) return setRangeError('Tanggal mulai tidak boleh setelah tanggal akhir.')
    if (draft.to > today) return setRangeError('Tanggal akhir tidak boleh di masa depan.')
    if ((new Date(draft.to) - new Date(draft.from)) / 86400000 > 365) return setRangeError('Rentang maksimal 366 hari.')
    setRangeError(''); setApplied({ ...draft })
  }

  const back = hideBack ? null : <Link to="/rincian-cabang" className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-emerald"><ArrowLeft size={17} />Pantauan cabang</Link>
  if (branches.error) return <>{back}<ErrorState message={branches.error} onRetry={branches.reload} /></>
  if (branches.data && !branch) return <>{back}<EmptyState title="Cabang tidak ditemukan" text="Cabang ini mungkin sudah tidak ada." className="mt-2"><Button asChild><Link to="/beranda">Kembali ke Beranda</Link></Button></EmptyState></>

  return (<>
    {back}
    <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
      {branch ? <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3"><h1 className="text-title">{branch.name}</h1><Badge tone={branch.active ? 'good' : 'off'}>{branch.active ? 'Aktif' : 'Nonaktif'}</Badge></div>
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">{[[MapPin, branch.address], [UserRound, branch.manager], [Clock, `Tutup ${branch.closing.replace(':', '.')}`]].map(([Icon, t], n) => <li key={n} className="flex items-center gap-1.5"><Icon size={15} className="text-emerald" aria-hidden="true" />{t}</li>)}</ul>
      </div> : <div role="status" aria-busy="true" aria-label="Memuat" className="min-w-0 max-w-full"><Sk className="h-9 w-64 max-w-full rounded-full" /><Sk className="mt-3 h-4 w-80 max-w-full rounded-full" /></div>}
      {!hideActions && branch?.active && <div className="flex flex-wrap gap-2"><Button variant="soft" asChild><Link to={`/rencana?cabang=${branch.id}`}><ChefHat size={17} />Rencana masak</Link></Button><Button asChild><Link to={`/tempel?cabang=${branch.id}`}><ClipboardPaste size={17} />Tempel laporan</Link></Button></div>}
    </header>

    {!hideFilters && <div className="mb-5 grid gap-3">
      <Segmented label="Periode laporan" value={period} onChange={(p) => { setPeriod(p); setRangeError('') }} options={PERIODS} />
      {period === 'custom' && <div className="card grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label><span className="label">Dari tanggal</span><input type="date" className="field" max={isoDate()} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></label>
        <label><span className="label">Sampai tanggal</span><input type="date" className="field" max={isoDate()} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></label>
        <Button onClick={applyRange} className="w-full sm:w-auto">Terapkan</Button>
        {rangeError && <p role="alert" className="text-sm font-bold text-coral sm:col-span-3">{rangeError}</p>}
      </div>}
      {!waiting && <p className="text-xs font-semibold text-soft">Periode: {from === to ? dateLabel(from) : `${shortDate(from)} – ${shortDate(to)}`}</p>}
    </div>}

    {waiting ? <EmptyState title="Pilih rentang tanggal" text="Tentukan tanggal mulai dan akhir, lalu tekan Terapkan." />
      : <Loadable state={state} skeleton={<BranchDetailSkeleton />}>{(d) => <Report key={`${from}${to}`} d={d} branch={branch} />}</Loadable>}
  </>)
}
