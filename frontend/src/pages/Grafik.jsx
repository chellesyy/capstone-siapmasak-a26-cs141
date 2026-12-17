import CategoryIcon from '@/components/CategoryIcon'
import { useMemo, useState } from 'react'
import { BarChart3, Info } from 'lucide-react'
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '@/api'
import { BranchChips, Loadable, PageHeader, Segmented, Sk, useApi } from '@/components/common'
import { GrafikSkeleton } from '@/components/skeletons'
import { categoryLabel, categoryOf } from '@/lib/categories'
import { addDays, dateLabel, isoDate, number, percent, rangeLabel, rupiah, rupiahExact, short } from '@/lib/format'

const axis = { tickLine: false, axisLine: false, tick: { fontSize: 11, fill: '#5F6A63' } }
const day = (d) => dateLabel(d, { day: 'numeric', month: 'short' })
const longDay = (d) => dateLabel(d, { day: 'numeric', month: 'short', year: 'numeric' })
const REV = '#28745B', WASTE = '#C94F3D'

/* ---------- tooltip: tanggal, nilai, dan jumlah laporan; hari tanpa laporan tidak diberi angka ---------- */
const TipBox = ({ title, children }) => <div className="min-w-[11rem] rounded-field bg-forest px-4 py-3 text-white shadow-float"><p className="text-xs font-semibold text-mint">{title}</p>{children}</div>
const Row = ({ k, v }) => <p className="num mt-1 flex justify-between gap-4 text-sm"><span className="text-mint">{k}</span><span className="font-bold">{v}</span></p>

function DayTip({ active, payload, kind }) {
  if (!active || !payload?.length) return null
  const r = payload[0].payload
  return <TipBox title={dateLabel(r.date, { weekday: 'long', day: 'numeric', month: 'long' })}>
    {!r.reports ? <p className="mt-1 text-sm font-bold">Belum ada laporan</p> : kind === 'revenue'
      ? <><Row k="Omzet" v={rupiah(r.revenue)} /><Row k="Porsi terjual" v={number(r.sold)} /></>
      : <><Row k="Terbuang" v={rupiah(r.waste)} /><Row k="Porsi sisa" v={number(r.leftover)} /></>}
    {r.reports > 0 && <p className="mt-1.5 text-xs text-mint">{r.reports} laporan cabang</p>}
  </TipBox>
}
function WeekTip({ active, payload, kind }) {
  if (!active || !payload?.length) return null
  const w = payload[0].payload
  return <TipBox title={`${w.label} · ${rangeLabel(w.from, w.to)}`}>
    <p className="mt-0.5 text-xs text-mint">{longDay(w.from)} – {longDay(w.to)}</p>
    {!w.reports ? <p className="mt-1.5 text-sm font-bold">Belum ada laporan pada interval ini</p> : <>
      {kind === 'revenue' ? <><Row k="Omzet" v={rupiah(w.revenue)} /><Row k="Rata-rata per hari lapor" v={rupiah(w.revenue / w.reportedDays)} /><Row k="Porsi terjual" v={number(w.sold)} /></>
        : <><Row k="Terbuang" v={rupiah(w.waste)} /><Row k="Rata-rata per hari lapor" v={rupiah(w.waste / w.reportedDays)} /><Row k="Porsi sisa" v={number(w.leftover)} /></>}
      <p className="mt-1.5 text-xs text-mint">{w.reports} laporan pada {w.reportedDays} dari {w.days} hari{w.partial ? ' (interval parsial)' : ''}</p></>}
  </TipBox>
}

/* ---------- grafik ---------- */
function Trend({ data, dataKey, name, color, id, kind }) {
  return (
    <div className="h-56 md:h-64"><ResponsiveContainer>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor={color} stopOpacity=".24" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        <CartesianGrid vertical={false} stroke="#174C3C" strokeOpacity=".08" />
        <XAxis dataKey="date" tickFormatter={day} minTickGap={24} {...axis} />
        <YAxis width={58} tickFormatter={(v) => short(v).replace('Rp', '')} {...axis} />
        <Tooltip content={<DayTip kind={kind} />} cursor={{ stroke: color, strokeOpacity: 0.25 }} />
        <Area dataKey={dataKey} type="monotone" stroke="none" fill={`url(#${id})`} tooltipType="none" animationDuration={900} />
        <Line dataKey={dataKey} name={name} type="monotone" stroke={color} strokeWidth={3} dot={{ r: 3, strokeWidth: 0, fill: color }} activeDot={{ r: 6, stroke: '#fff', strokeWidth: 3 }} animationDuration={900} animationEasing="ease-out" />
      </ComposedChart>
    </ResponsiveContainer></div>
  )
}
function WeekTick({ x, y, payload, weeks }) {
  const w = weeks.find((d) => d.label === payload.value)
  return <g transform={`translate(${x},${y})`}><text textAnchor="middle" y={14} fontSize={10.5} fontWeight={700} fill="#202923">{payload.value}</text><text textAnchor="middle" y={27} fontSize={9.5} fill="#5F6A63">{w ? rangeLabel(w.from, w.to) : ''}</text></g>
}
function WeeklyBars({ weeks, dataKey, name, color, kind }) {
  return (
    <div className="h-60 md:h-64"><ResponsiveContainer>
      <BarChart data={weeks} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#174C3C" strokeOpacity=".08" />
        <XAxis dataKey="label" interval={0} height={40} tick={<WeekTick weeks={weeks} />} tickLine={false} axisLine={false} />
        <YAxis width={46} tickFormatter={(v) => short(v).replace('Rp', '')} {...axis} />
        <Tooltip content={<WeekTip kind={kind} />} cursor={{ fill: color, fillOpacity: 0.08 }} />
        <Bar dataKey={dataKey} name={name} radius={[10, 10, 0, 0]} maxBarSize={46} animationDuration={800} animationEasing="ease-out">
          {weeks.map((w) => <Cell key={w.label} fill={color} fillOpacity={w.partial ? 0.5 : 1} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer></div>
  )
}

const MenuChip = ({ prefix, menu, unit }) => menu && <span className="inline-flex min-w-0 max-w-full items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 text-xs font-bold shadow-card"><CategoryIcon category={menu.category} className="h-7 w-7 shrink-0 rounded-full" /><span className="min-w-0 whitespace-normal break-words"><span className="font-semibold text-soft">{prefix}</span> {menu.name}<span className="num font-semibold text-soft"> · {number(menu[unit])} porsi</span></span></span>

/* ---------- informasi kerugian ---------- */
function LossHero({ d }) {
  const { total, byMenu, range } = d
  const share = total.revenue ? total.waste / total.revenue : null // rasio nyata dari data, bukan angka tulisan tangan
  const perHundred = share == null ? null : share * 100
  const top = byMenu.find((m) => m.waste > 0)
  return (
    <section className="relative overflow-hidden rounded-hero bg-gradient-to-br from-forest to-emerald p-6 text-white shadow-card md:p-8 lg:col-span-12">
      <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-7">
          <p className="text-xs font-bold uppercase tracking-wider text-mint">Kerugian akibat lauk terbuang · {rangeLabel(range.from, range.to)}</p>
          <div className="mt-4 flex flex-wrap items-end gap-x-5 gap-y-3">
            <div><p className="text-xs font-semibold text-mint">Dasar perhitungan</p><p className="num text-xl font-extrabold md:text-2xl">Rp100 omzet</p></div>
            <div><p className="text-xs font-semibold text-mint">Kerugian</p><p className="num text-display leading-none">{rupiahExact(perHundred)}</p></div>
            {share != null && <span className="mb-1 rounded-full bg-white/15 px-3 py-1.5 text-sm font-extrabold">{percent(share)} dari omzet</span>}
          </div>
          {perHundred != null ? <>
            <p className="mt-5 max-w-xl text-base font-bold leading-snug md:text-lg">Setiap Rp100 omzet menghasilkan kerugian {rupiahExact(perHundred)} akibat lauk yang terbuang.</p>
            <div className="mt-4 max-w-xl">
              <div role="img" aria-label={`Dari Rp100 omzet, ${rupiahExact(perHundred)} menjadi kerugian`} className="flex h-3 overflow-hidden rounded-full bg-white/15"><span className="h-full rounded-full bg-[#FF9C86]" style={{ width: `${Math.min(100, Math.max(perHundred, 1.5))}%` }} /></div>
              <div className="num mt-1.5 flex justify-between text-[11px] font-semibold text-mint"><span>Rp0</span><span>Rp100 omzet</span></div>
            </div>
          </> : <p className="mt-5 max-w-xl text-sm font-semibold text-mint">Omzet belum tercatat pada periode ini, sehingga persentase kerugian belum dapat dihitung.</p>}
          <p className="mt-4 max-w-xl text-xs leading-relaxed text-mint">Lauk terbuang = porsi yang dimasak tetapi tidak terjual (sisa) × modal per porsi, dihitung dari laporan harian {longDay(range.from)} – {longDay(range.to)}.</p>
        </div>
        <div className="grid content-start gap-3 lg:col-span-5">
          <dl className="grid gap-2">{[['Total omzet', rupiah(total.revenue), 'Dasar perhitungan'], ['Nilai terbuang', rupiah(total.waste), 'Nominal kerugian'], ['Porsi sisa', `${number(total.leftover)} porsi`, `dari ${number(total.cooked)} porsi dimasak`]].map(([k, v, s]) => <div key={k} className="flex items-center justify-between gap-3 rounded-field bg-white/10 px-4 py-3"><div className="min-w-0"><dt className="text-xs font-semibold text-mint">{k}</dt><p className="text-[11px] text-mint/80">{s}</p></div><dd className="num shrink-0 text-lg font-extrabold">{v}</dd></div>)}</dl>
          {top && <div className="flex items-center gap-3 rounded-field bg-white/10 p-3"><CategoryIcon category={top.category} className="h-14 w-14 shrink-0 rounded-2xl ring-2 ring-white/40" /><div className="min-w-0"><p className="text-xs text-mint">Penyumbang kerugian terbesar</p><p className="truncate font-extrabold">{top.name}</p><p className="num text-xs text-mint">{number(top.leftover)} porsi terbuang · {rupiah(top.waste)}</p></div></div>}
        </div>
      </div>
    </section>
  )
}

/* ---------- kerugian per menu ---------- */
function MenuLoss({ d }) {
  const { byMenu, total, range } = d
  const max = Math.max(...byMenu.map((m) => m.waste), 1)
  return (
    <section className="card lg:col-span-12">
      <h2 className="font-extrabold">Kerugian per menu</h2>
      <p className="mb-4 text-xs text-soft">Diurutkan dari yang terbesar, {rangeLabel(range.from, range.to)}. Total kerugian = porsi terbuang × modal per porsi (dari laporan).</p>
      <ul className="grid gap-3">
        {byMenu.map((m, i) => (
          <li key={m.id} className="min-w-0 rounded-card bg-ivory p-3 ring-1 ring-forest/5 md:p-4">
            <div className="flex items-center gap-3">
              <CategoryIcon category={m.category} className="h-12 w-12 shrink-0 rounded-2xl shadow-card" />
              <div className="min-w-0 flex-1"><p className="truncate font-extrabold">{m.name}</p><p className="text-xs text-soft">{categoryLabel(m.category)}</p></div>
              {total.waste > 0 && <span className="num shrink-0 rounded-full bg-coral-soft px-2.5 py-1 text-xs font-bold text-[#9E3424]">{percent(m.waste / total.waste, 0)} dari total</span>}
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-coral-soft" aria-hidden="true"><div className="h-full origin-left rounded-full bg-coral [animation:grow_.7s_ease-out_both]" style={{ width: `${(m.waste / max) * 100}%`, animationDelay: `${i * 60}ms` }} /></div>
            <dl className="num mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
              <div><dt className="text-soft">Porsi terbuang</dt><dd className="mt-0.5 text-sm font-extrabold">{number(m.leftover)} porsi</dd></div>
              <div><dt className="text-soft">Modal per porsi</dt><dd className="mt-0.5 text-sm font-extrabold">{m.unitCost == null ? '—' : rupiah(m.unitCost)}</dd></div>
              <div className="text-right"><dt className="text-soft">Total kerugian</dt><dd className="mt-0.5 text-sm font-extrabold text-[#9E3424]">{rupiah(m.waste)}</dd></div>
            </dl>
          </li>
        ))}
      </ul>
      <div className="num mt-4 flex flex-wrap justify-between gap-2 border-t border-forest/10 pt-3 text-sm font-extrabold"><span>Total {number(total.leftover)} porsi terbuang</span><span className="text-[#9E3424]">{rupiah(total.waste)}</span></div>
    </section>
  )
}

export default function Grafik() {
  const [days, setDays] = useState(7), [branch, setBranch] = useState('')
  const [menuId, setMenuId] = useState('')
  const [dates, setDates] = useState(() => ({ from: addDays(isoDate(), -6), to: isoDate() }))
  const [range, setRange] = useState(null)
  const branches = useApi(() => api.list('branches'), [])
  const menus = useApi(() => api.list('menus'), [])
  const state = useApi(() => api.analytics(days, branch || undefined, { ...range, menuId: menuId || undefined }), [days, branch, range, menuId])
  return (<>
    <PageHeader title="Grafik" text="Lihat arah omzet dan lauk terbuang, lalu temukan menu yang paling banyak merugikan.">
      <Segmented label="Rentang waktu" value={range ? null : days} onChange={(value) => { setDays(value); setRange(null) }} options={[[7, '7 hari'], [30, '30 hari']]} />
    </PageHeader>
    <div className="mb-4">{branches.loading ? <div role="status" aria-busy="true" aria-label="Memuat" className="flex gap-2">{[28, 24, 24, 24, 24].map((w, i) => <Sk key={i} className="h-11 !rounded-full" style={{ width: `${w * 4}px` }} />)}</div> : <BranchChips all branches={(branches.data ?? []).filter((b) => b.active)} value={branch} onChange={setBranch} />}</div>
    <form className="mb-4 flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); setRange(dates) }}>
      <label className="min-w-44 flex-1 sm:flex-none"><span className="label">Menu</span><select className="field" value={menuId} onChange={(event) => setMenuId(event.target.value)} disabled={menus.loading || !!menus.error}><option value="">Semua menu</option>{(menus.data ?? []).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
      <label><span className="label">Dari tanggal</span><input className="field" type="date" max={dates.to || isoDate()} required value={dates.from} onChange={(event) => setDates({ ...dates, from: event.target.value })} /></label>
      <label><span className="label">Sampai tanggal</span><input className="field" type="date" min={dates.from} max={isoDate()} required value={dates.to} onChange={(event) => setDates({ ...dates, to: event.target.value })} /></label>
      <button type="submit" className="min-h-11 rounded-field bg-forest px-4 text-sm font-bold text-white">Terapkan tanggal</button>
    </form>
    {menuId && <p className="mb-4 text-xs text-soft">Omzet untuk satu menu dihitung dari porsi terjual × harga per porsi.</p>}
    <Loadable state={state} skeleton={<GrafikSkeleton />}>{(d) => {
      const full = d.series.filter((s) => s.reports)
      if (!full.length) return <div className="card py-10 text-center"><BarChart3 size={36} className="mx-auto mb-3 text-emerald" aria-hidden="true" /><p className="font-bold">Belum ada laporan pada rentang ini.</p><p className="mt-1 text-sm text-soft">Grafik muncul setelah ada laporan harian yang tersimpan.</p></div>
      const weekly = !range && days === 30
      const bestSeller = [...d.byMenu].sort((a, b) => b.sold - a.sold)[0]
      const mostWasted = d.byMenu.find((m) => m.waste > 0)
      const worst = full.reduce((a, b) => (!a || b.waste > a.waste ? b : a), null)
      return (<div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <LossHero d={d} />
        {weekly && <section aria-label="Interval minggu" className="card lg:col-span-12">
          <div className="flex items-start gap-2"><Info size={16} className="mt-0.5 shrink-0 text-emerald" aria-hidden="true" /><p className="text-xs text-soft">Data 30 hari ({longDay(d.range.from)} – {longDay(d.range.to)}) dijumlahkan per interval 7 hari. Interval terakhir lebih pendek, jadi batangnya dibuat lebih pudar.</p></div>
          <ul className="mt-3 flex flex-wrap gap-2">{d.weeks.map((w) => <li key={w.label} className="rounded-full bg-sage px-3 py-1.5 text-xs font-bold text-forest">{w.label}<span className="font-semibold text-soft"> · {rangeLabel(w.from, w.to)}{w.reports ? '' : ' · belum ada laporan'}</span></li>)}</ul>
        </section>}
        <section className="rounded-hero bg-sage p-4 shadow-card md:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1"><h2 className="font-extrabold">{weekly ? 'Omzet mingguan' : 'Omzet harian'}</h2><p className="mb-4 text-xs text-soft">{weekly ? '30 hari terakhir, per interval 7 hari.' : range ? rangeLabel(d.range.from, d.range.to) + '.' : `${days} hari terakhir.`} {d.range.to === isoDate() && 'Data hari ini bisa belum lengkap.'}</p></div><MenuChip prefix="Terlaris:" menu={bestSeller} unit="sold" /></div>
          {weekly ? <WeeklyBars weeks={d.weeks} dataKey="revenue" name="Omzet" color={REV} kind="revenue" /> : <Trend id="rev" data={d.series} dataKey="revenue" name="Omzet" color={REV} kind="revenue" />}
        </section>
        <section className="rounded-hero bg-[#FFF0E9] p-4 shadow-card md:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1"><h2 className="font-extrabold">{weekly ? 'Nilai lauk terbuang mingguan' : 'Nilai lauk terbuang'}</h2><p className="mb-4 text-xs text-soft">Hari ini bisa belum lengkap bila ada cabang belum lapor. Hari tertinggi: {dateLabel(worst.date, { day: 'numeric', month: 'short' })}.</p></div><MenuChip prefix="Terbanyak:" menu={mostWasted} unit="leftover" /></div>
          {weekly ? <WeeklyBars weeks={d.weeks} dataKey="waste" name="Terbuang" color={WASTE} kind="waste" /> : <Trend id="waste" data={d.series} dataKey="waste" name="Terbuang" color={WASTE} kind="waste" />}
        </section>
        <MenuLoss d={d} />
      </div>)
    }}</Loadable>
  </>)
}
