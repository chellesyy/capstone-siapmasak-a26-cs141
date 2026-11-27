import { useState } from 'react'
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '@/api'
import { BranchChips, Loadable, PageHeader, Segmented, useApi } from '@/components/common'
import { Chart } from '@/components/art'
import { dateLabel, rupiah, short } from '@/lib/format'

function Tip({ active, payload, label, dates }) {
  if (!active || !payload?.length) return null
  return <div className="rounded-field bg-forest px-4 py-3 text-white shadow-float"><p className="text-xs text-mint">{dates ? dateLabel(label, { weekday: 'short', day: 'numeric', month: 'short' }) : label}</p>{payload.filter((p) => p.type !== 'none').map((p) => <p key={p.dataKey} className="num text-sm font-bold">{p.name}: {rupiah(p.value)}</p>)}</div>
}
const axis = { tickLine: false, axisLine: false, tick: { fontSize: 11, fill: '#5F6A63' } }
const day = (d) => dateLabel(d, { day: 'numeric', month: 'short' })

function Trend({ data, dataKey, name, color, id }) {
  return (
    <div className="h-56 md:h-64"><ResponsiveContainer>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor={color} stopOpacity=".22" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        <CartesianGrid vertical={false} stroke="#174C3C" strokeOpacity=".08" />
        <XAxis dataKey="date" tickFormatter={day} minTickGap={24} {...axis} />
        <YAxis width={58} tickFormatter={(v) => short(v).replace('Rp', '')} {...axis} />
        <Tooltip content={<Tip dates />} />
        <Area dataKey={dataKey} type="monotone" stroke="none" fill={`url(#${id})`} tooltipType="none" />
        <Line dataKey={dataKey} name={name} type="monotone" stroke={color} strokeWidth={3} dot={false} activeDot={{ r: 6, stroke: '#fff', strokeWidth: 3 }} />
      </ComposedChart>
    </ResponsiveContainer></div>
  )
}

export default function Grafik() {
  const [days, setDays] = useState(7), [branch, setBranch] = useState('')
  const branches = useApi(() => api.list('branches'), [])
  const state = useApi(() => api.analytics(days, branch || undefined), [days, branch])
  return (<>
    <PageHeader title="Grafik" text="Lihat arah omzet dan lauk terbuang, lalu temukan menu yang paling banyak merugikan.">
      <Segmented label="Rentang waktu" value={days} onChange={setDays} options={[[7, '7 hari'], [30, '30 hari']]} />
    </PageHeader>
    <div className="mb-4"><BranchChips all branches={(branches.data ?? []).filter((b) => b.active)} value={branch} onChange={setBranch} /></div>
    <Loadable state={state}>{(d) => {
      const share = d.total.revenue ? (d.total.waste / d.total.revenue) * 100 : 0
      const top = d.byMenu[0]
      const full = d.series.filter((s) => s.reports)
      const worst = full.reduce((a, b) => (!a || b.waste > a.waste ? b : a), null)
      if (!full.length) return <div className="card text-center"><Chart className="mx-auto w-40" /><p className="font-bold">Belum ada laporan pada rentang ini.</p></div>
      return (<div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="relative overflow-hidden rounded-hero bg-gradient-to-br from-forest to-emerald p-6 text-white shadow-card lg:col-span-12">
          <Chart className="pointer-events-none absolute -right-3 bottom-0 hidden w-48 sm:block" />
          <h2 className="max-w-xl text-xl font-extrabold leading-snug md:text-2xl">Dari setiap Rp100 omzet, lauk terbuang senilai Rp{share.toLocaleString('id-ID', { maximumFractionDigits: 1 })}.</h2>
          <p className="mt-2 max-w-lg text-sm text-mint">{top.name} penyumbang terbesar ({rupiah(top.waste)}). Hari dengan kerugian tertinggi: {dateLabel(worst.date, { weekday: 'long', day: 'numeric', month: 'long' })}.</p>
          <dl className="mt-5 grid max-w-2xl gap-2 sm:grid-cols-3">{[['Total omzet', rupiah(d.total.revenue)], ['Nilai terbuang', rupiah(d.total.waste)], ['Sisa porsi', d.total.leftover.toLocaleString('id-ID')]].map(([k, v]) => <div key={k} className="rounded-field bg-white/10 px-4 py-3"><dt className="text-xs text-mint">{k}</dt><dd className="num text-xl font-extrabold">{v}</dd></div>)}</dl>
        </section>
        <section className="rounded-hero bg-sage p-4 shadow-card md:p-6 lg:col-span-6"><h2 className="font-extrabold">Omzet harian</h2><p className="mb-4 text-xs text-soft">{days} hari terakhir. Hari ini bisa belum lengkap.</p><Trend id="rev" data={d.series} dataKey="revenue" name="Omzet" color="#28745B" /></section>
        <section className="rounded-hero bg-[#FFF0E9] p-4 shadow-card md:p-6 lg:col-span-6"><h2 className="font-extrabold">Nilai lauk terbuang</h2><p className="mb-4 text-xs text-soft">Hari ini bisa belum lengkap bila ada cabang belum lapor</p><Trend id="waste" data={d.series} dataKey="waste" name="Terbuang" color="#C94F3D" /></section>
        <section className="card lg:col-span-12"><h2 className="font-extrabold">Kerugian per menu</h2><p className="mb-3 text-xs text-soft">Diurutkan dari yang terbesar</p>
          <div style={{ height: d.byMenu.length * 48 + 8 }}><ResponsiveContainer>
            <BarChart data={d.byMenu} layout="vertical" margin={{ left: 0, right: 12 }}>
              <XAxis type="number" hide /><YAxis type="category" dataKey="name" width={138} {...axis} tick={{ fontSize: 12, fill: '#202923', fontWeight: 600 }} />
              <Tooltip cursor={{ fill: '#EDF4EC' }} content={<Tip />} />
              <Bar dataKey="waste" name="Terbuang" fill="#C94F3D" background={{ fill: '#FFF0E9', radius: 12 }} radius={12} barSize={22} />
            </BarChart>
          </ResponsiveContainer></div>
        </section>
      </div>)
    }}</Loadable>
  </>)
}
