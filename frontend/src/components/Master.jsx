/** Shared scaffold for the two Data Master pages: tabs, search, filter, cards, edit dialog. */
import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { api } from '@/api'
import { Loadable, PageHeader, Segmented, useApi } from './common'
import { Button } from './ui/button'
import { Modal } from './ui/dialog'
import { Bowl, Stall } from './art'
import { cn } from '@/lib/utils'

export default function Master({ resource, title, text, noun, fields, blank, validate, searchKeys, renderCard }) {
  const state = useApi(() => api.list(resource), [resource])
  const [q, setQ] = useState(''), [filter, setFilter] = useState('all')
  const [form, setForm] = useState(null), [errors, setErrors] = useState({}), [busy, setBusy] = useState(false), [toast, setToast] = useState('')
  const open = (v) => { setErrors({}); setForm({ ...v }) }
  const Art = resource === 'menus' ? Bowl : Stall
  async function submit(e) {
    e.preventDefault()
    const clean = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]))
    const errs = validate(clean, state.data)
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      for (const f of fields) if (f.type === 'number') clean[f.key] = Number(clean[f.key])
      await api.save(resource, clean)
      setForm(null); setToast(`${clean.name} disimpan.`); state.reload()
    } catch (err) { setErrors({ form: err.response?.data?.message || 'Gagal menyimpan.' }) }
    setBusy(false)
  }
  return (<>
    <nav aria-label="Data Master" className="mb-5 inline-flex rounded-full bg-sage p-1">
      {[['menu', 'Menu'], ['cabang', 'Cabang']].map(([p, t]) => <NavLink key={p} to={`/data-master/${p}`} className={({ isActive }) => cn('flex h-11 items-center rounded-full px-7 text-sm font-bold transition', isActive ? 'bg-white text-forest shadow-card' : 'text-soft')}>{t}</NavLink>)}
    </nav>
    <PageHeader title={title} text={text}><Button className="w-full sm:w-auto" onClick={() => open(blank)}><Plus size={18} />Tambah {noun}</Button></PageHeader>
    <div className="mb-4 flex flex-wrap gap-3">
      <label className="relative min-w-0 flex-1 basis-64"><span className="sr-only">Cari {noun}</span><Search size={18} className="pointer-events-none absolute left-4 top-[15px] text-soft" /><input className="field !rounded-full pl-11 shadow-card" placeholder={`Cari ${noun.toLowerCase()}…`} value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <Segmented label="Filter status" value={filter} onChange={setFilter} options={[['all', 'Semua'], ['on', 'Aktif'], ['off', 'Nonaktif']]} />
    </div>
    <p role="status" className={cn('mb-3 rounded-field bg-mint px-4 py-3 text-sm font-bold text-forest', !toast && 'sr-only')}>{toast}</p>
    <Loadable state={state}>{(list) => {
      const shown = list.filter((x) => searchKeys.some((k) => String(x[k]).toLowerCase().includes(q.toLowerCase())) && (filter === 'all' || x.active === (filter === 'on')))
      return shown.length
        ? <ul className="grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3">{shown.map((x, i) => <li key={x.id} className={cn('card card-hover flex flex-col', !x.active && '!bg-[#EFEEEA] !shadow-none ring-1 ring-black/5')}>{renderCard(x, i, () => open(x))}</li>)}</ul>
        : <div className="card py-8 text-center"><Art className="mx-auto w-36" /><p className="mt-2 font-extrabold">Tidak ada {noun.toLowerCase()} yang cocok</p><Button variant="soft" className="mt-4" onClick={() => { setQ(''); setFilter('all') }}>Hapus pencarian</Button></div>
    }}</Loadable>
    <Modal open={!!form} onClose={() => setForm(null)} title={`${form?.id ? 'Ubah' : 'Tambah'} ${noun}`} description="Semua kolom wajib diisi.">
      {form && <form onSubmit={submit} noValidate className="grid gap-3">
        {fields.map((f) => <label key={f.key}><span className="label">{f.label}</span>
          {f.options ? <select className="field" value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}>{f.options.map((o) => <option key={o} value={o}>{o[0].toUpperCase() + o.slice(1)}</option>)}</select>
            : <input className="field" type={f.type || 'text'} inputMode={f.type === 'number' ? 'numeric' : undefined} aria-invalid={!!errors[f.key]} value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />}
          {errors[f.key] && <span role="alert" className="mt-1 block text-xs font-bold text-coral">{errors[f.key]}</span>}</label>)}
        <label className="flex min-h-14 cursor-pointer items-center justify-between rounded-field bg-white px-4 text-sm font-bold">Aktif<input type="checkbox" role="switch" className="h-6 w-6 accent-forest" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /></label>
        {errors.form && <p role="alert" className="text-sm font-bold text-coral">{errors.form}</p>}
        <Button type="submit" size="lg" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</Button>
      </form>}
    </Modal>
  </>)
}
