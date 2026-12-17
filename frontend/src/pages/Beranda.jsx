import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Bell, Soup, Store, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { api } from '@/api'
import { sessionStore } from '@/api/client'
import { Badge, Loadable, useApi } from '@/components/common'
import { BerandaSkeleton } from '@/components/skeletons'
import { PhotoFrame } from '@/components/Photo'
import heroImage from '@/assets/beranda-hero.webp'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { dateLabel, greeting, isoDate, number, rupiah } from '@/lib/format'
import { cn } from '@/lib/utils'

function Spark({ values }) {
  const max = Math.max(...values.map((v) => v ?? 0), 1)
  return <div className="flex h-10 items-end gap-1" role="img" aria-label="Omzet 7 hari terakhir">{values.map((v, i) => <span key={i} className={cn('w-2 rounded-full', i === 6 ? 'bg-forest' : 'bg-forest/25')} style={{ height: v == null ? 4 : `${Math.max(12, (v / max) * 100)}%` }} />)}</div>
}
const surfaces = ['bg-gradient-to-br from-white to-sage', 'bg-gradient-to-br from-white to-sky', 'bg-gradient-to-br from-white to-lavender', 'bg-gradient-to-br from-white to-butter']

export default function Beranda() {
  const [date, setDate] = useState(isoDate())
  const state = useApi(() => api.dashboard(date), [date])
  const [bell, setBell] = useState(false)
  const user = sessionStore.get()?.user
  const branchManager = user?.role === 'kepala_cabang'
  const missing = state.data?.branches.filter((b) => !b.reported) ?? []
  return (<>
    <header className="mb-5 flex items-center gap-3">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-butter to-peach text-base font-extrabold text-forest ring-4 ring-white" aria-hidden="true">{user?.name.split(' ').pop()[0]}</span>
      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-extrabold leading-tight tracking-tight md:text-3xl">{greeting()}, {user?.name}</h1>
        <p className="text-xs text-soft md:text-sm">{dateLabel(isoDate())}</p>
      </div>
      <button onClick={() => setBell(true)} aria-label={`Notifikasi, ${missing.length} baru`} className="relative grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white shadow-card"><Bell size={20} />{missing.length > 0 && <span className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full bg-coral ring-2 ring-white" />}</button>
    </header>
    {!branchManager && <Link to="/operasional" className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-forest hover:underline">Ringkasan mingguan dan keluhan cabang <ArrowRight size={16} /></Link>}
    <label className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-card bg-white p-3 shadow-card">
      <span className="font-bold">Tanggal laporan</span>
      <input aria-label="Pilih tanggal laporan" type="date" className="field max-w-52" max={isoDate()} value={date} onChange={(e) => setDate(e.target.value || isoDate())} />
    </label>
    <Loadable state={state} skeleton={<BerandaSkeleton />}>{(d) => {
      const diff = d.previousWaste ? Math.round(((d.waste - d.previousWaste) / d.previousWaste) * 100) : null
      const waiting = d.branchCount - d.reportedCount
      return (<>
        <p role="status" className="mb-4 text-sm text-soft">{branchManager
          ? d.reportedCount ? 'Laporan cabang Anda sudah diterima hari ini.' : 'Laporan cabang Anda belum diterima hari ini.'
          : !d.reportedCount ? 'Belum ada laporan untuk tanggal ini.'
            : waiting ? `Menunggu laporan dari ${waiting} cabang. Angka hari ini masih sementara.` : 'Semua cabang sudah melapor hari ini.'}</p>
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-12">
          <section className="relative col-span-2 overflow-hidden rounded-hero bg-gradient-to-br from-[#FFEDE2] via-peach to-[#FFC9B8] p-6 shadow-card lg:col-span-7 lg:row-span-2 lg:p-8">
            <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-[44%] [mask-image:linear-gradient(to_right,transparent,#000_55%)] md:w-[46%]"><img src={heroImage} alt="" decoding="async" className="h-full w-full object-cover object-center" /></div>
            <div className="relative flex h-full flex-col items-start">
              <h2 className="text-sm font-bold text-[#8C3425]">Nilai Lauk Terbuang Hari Ini</h2>
              <p className="num mt-2 text-display text-[#6F2418]">{d.reportedCount ? rupiah(d.waste) : '—'}</p>
              {diff !== null && <p className={cn('mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold', diff > 0 ? 'text-[#9E3424]' : 'text-forest')}>{diff > 0 ? <TrendingUp size={15} /> : <TrendingDown size={15} />}{diff === 0 ? 'Sama dengan kemarin' : `${Math.abs(diff)}% ${diff > 0 ? 'lebih tinggi' : 'lebih rendah'} dari kemarin`}</p>}
              <p className="mt-2 max-w-[13rem] text-xs text-[#7A3A2C] md:max-w-xs">Dihitung dari porsi sisa × modal, untuk {d.reportedCount} cabang yang sudah lapor.</p>
              <Button asChild className="mt-6 lg:mt-auto"><Link to={branchManager ? '/rincian-cabang' : '/grafik'}>{branchManager ? 'Lihat laporan' : 'Lihat grafik'} <ArrowRight size={17} /></Link></Button>
            </div>
          </section>
          <section className="col-span-2 rounded-card bg-gradient-to-br from-forest to-emerald p-5 text-white shadow-card lg:col-span-5">
            <div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-mint">Total omzet</h2><span className="grid h-10 w-10 place-items-center rounded-2xl bg-white/15"><Wallet size={19} /></span></div>
            <p className="num mt-2 text-[2rem] font-extrabold tracking-tight">{rupiah(d.revenue)}</p>
            <p className="text-xs text-mint">{number(d.sold)} porsi terjual</p>
          </section>
          <section className="rounded-card bg-sky p-4 shadow-card md:p-5 lg:col-span-2">
            <Store size={20} className="text-forest" />
            <p className="num mt-3 text-kpi">{d.reportedCount}<span className="text-base text-soft">/{d.branchCount}</span></p>
            <h2 className="text-xs font-semibold text-soft">Cabang sudah lapor</h2>
            <div className="mt-3 flex gap-1" aria-hidden="true">{d.branches.map((b) => <span key={b.id} className={cn('h-1.5 flex-1 rounded-full', b.reported ? 'bg-forest' : 'bg-white')} />)}</div>
          </section>
          <section className="rounded-card bg-butter p-4 shadow-card md:p-5 lg:col-span-3">
            <Soup size={20} className="text-forest" />
            <p className="num mt-3 text-kpi">{d.leftover}</p>
            <h2 className="text-xs font-semibold text-soft">Total sisa porsi</h2>
            <p className="mt-2 text-xs text-soft">dari {d.cooked} porsi dimasak</p>
          </section>
        </div>
        <div className="mb-3 mt-8 flex items-center justify-between gap-3"><h2 className="text-lg font-extrabold">{branchManager ? 'Pantauan cabang Anda' : 'Pantauan cabang'}</h2>{!branchManager && <Link to="/data-master/cabang" className="flex min-h-11 items-center text-sm font-bold text-emerald">Kelola cabang</Link>}</div>
        <div className="grid gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-4">
          {d.branches.map((b, i) => {
            const rate = b.cooked ? Math.round((b.sold / b.cooked) * 100) : 0
            return (
              <Link key={b.id} to={`/rincian-cabang?cabang=${encodeURIComponent(b.id)}`} aria-label={`Lihat rincian ${b.name}`} className={cn('card card-hover flex flex-col text-left', surfaces[i % 4])}>
                <div className="flex items-start justify-between gap-2"><h3 className="font-extrabold leading-snug">{b.name}</h3><Badge tone={b.reported ? 'good' : 'warn'}>{b.reported ? 'Sudah lapor' : 'Belum lapor'}</Badge></div>
                {b.reported ? (<>
                  <div className="mt-4 flex items-end justify-between gap-2"><div className="min-w-0"><p className="text-xs text-soft">Omzet</p><p className="num text-lg font-extrabold tracking-tight">{rupiah(b.revenue)}</p></div><Spark values={b.trend} /></div>
                  <div className="mt-4 flex justify-between text-xs font-semibold text-soft"><span>Porsi terjual</span><span className="num">{rate}%</span></div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-emerald" style={{ width: `${rate}%` }} /></div>
                  <dl className="mt-4 grid grid-cols-2 gap-2 text-sm"><div className="rounded-field bg-white/80 p-2.5"><dt className="text-xs text-soft">Sisa</dt><dd className="num text-sm font-extrabold">{b.leftover} porsi</dd></div><div className="min-w-0 rounded-field bg-coral-soft p-2.5"><dt className="text-xs text-[#8C3425]">Terbuang</dt><dd className="num text-sm font-extrabold text-[#9E3424]">{rupiah(b.waste)}</dd></div></dl>
                </>) : (<div className="mt-2 flex flex-1 flex-col items-center justify-end text-center"><PhotoFrame name="restaurant" className="h-24 w-32" /><p className="mb-3 text-xs text-soft">Belum ada laporan. Omzet, sisa, dan nilai terbuang belum tersedia.</p><span className="flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-forest shadow-card">Lihat rincian cabang <ArrowRight size={16} /></span></div>)}
              </Link>
            )
          })}
        </div>
      </>)
    }}</Loadable>
    <Modal open={bell} onClose={() => setBell(false)} title="Notifikasi" description="Hal yang perlu perhatian hari ini.">
      {missing.length ? <ul className="grid gap-2">{missing.map((b) => <li key={b.id}><Link to={`/tempel?cabang=${b.id}`} className="flex items-center justify-between gap-3 rounded-field bg-butter p-4 text-sm font-bold">{b.name} belum mengirim laporan<ArrowRight size={17} /></Link></li>)}</ul> : <p className="rounded-field bg-mint p-4 text-sm font-bold text-forest">Tidak ada notifikasi baru.</p>}
    </Modal>
  </>)
}
