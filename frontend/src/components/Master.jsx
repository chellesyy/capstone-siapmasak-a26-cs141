/** Shared scaffold for the two Data Master pages: tabs Aktif/Nonaktif, search, cards, edit dialog, permanent delete. */
import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { api } from '@/api'
import { EmptyState, Loadable, PageHeader, Segmented, useApi } from './common'
import { CardGridSkeleton } from './skeletons'
import { Button } from './ui/button'
import { ConfirmModal } from './ui/confirm'
import { Modal } from './ui/dialog'
import ImageField from './ImageField'
import { cn } from '@/lib/utils'

const errMsg = (err, fallback) => err.response?.data?.message || fallback

export default function Master({ resource, title, text, noun, fields, blank, validate, searchKeys, renderCard, emptyOff, onDelete, extra, skeleton, withImage }) {
  const state = useApi(() => api.list(resource), [resource])
  const [q, setQ] = useState(''), [tab, setTab] = useState('on')
  const [form, setForm] = useState(null), [errors, setErrors] = useState({}), [busy, setBusy] = useState(false), [toast, setToast] = useState('')
  const [del, setDel] = useState(null), [delBusy, setDelBusy] = useState(false), [delError, setDelError] = useState('')
  const [busyId, setBusyId] = useState('')
  const open = (v) => { setErrors({}); setForm({ ...v }) }
  const lower = noun.toLowerCase()

  async function submit(e) {
    e.preventDefault()
    const clean = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]))
    const errs = validate(clean, state.data)
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      for (const f of fields) if (f.type === 'number') clean[f.key] = Number(clean[f.key])
      // Hanya kolom yang diedit yang dikirim; kolom turunan (mis. usageCount, imageUrl) tidak ikut.
      const payload = { id: clean.id, active: clean.active, ...Object.fromEntries(fields.map((f) => [f.key, clean[f.key]])) }
      const before = state.data?.find((x) => x.id === clean.id)
      const saved = await api.save(resource, payload)
      if (withImage && form.file !== undefined) {
        try {
          if (form.file) await api.uploadMenuImage(saved.id, form.file)
          else if (form.imageUrl) await api.removeMenuImage(saved.id)
        } catch (err) {
          // Data sudah tersimpan: simpan id agar percobaan ulang tidak membuat menu ganda.
          setForm((v) => ({ ...v, id: saved.id }))
          state.reload()
          throw err
        }
      }
      const moved = before && before.active !== clean.active
      setForm(null)
      setToast(`${clean.name} disimpan${moved ? ` dan dipindahkan ke tab ${clean.active ? 'Aktif' : 'Nonaktif'}` : ''}.`)
      state.reload()
    } catch (err) { setErrors({ form: errMsg(err, 'Gagal menyimpan.') }) }
    setBusy(false)
  }

  async function activate(x) {
    setBusyId(x.id)
    try { await api.save(resource, { id: x.id, active: true }); setToast(`${x.name} diaktifkan kembali dan dipindahkan ke tab Aktif.`); state.reload() }
    catch (err) { setToast(errMsg(err, 'Gagal mengaktifkan kembali.')) }
    setBusyId('')
  }

  async function confirmDelete() {
    setDelBusy(true); setDelError('')
    try {
      const r = await api.remove(resource, del.id)
      setToast(onDelete?.(r, del) ?? `${del.name} dihapus.`)
      setDel(null); state.reload()
    } catch (err) { setDelError(errMsg(err, 'Gagal menghapus.')) }
    setDelBusy(false)
  }

  const ctx = { reload: state.reload, notify: setToast }
  return (<>
    <nav aria-label="Data Master" className="mb-5 inline-flex rounded-full bg-sage p-1">
      {[['menu', 'Menu'], ['cabang', 'Cabang']].map(([p, t]) => <NavLink key={p} to={`/data-master/${p}`} className={({ isActive }) => cn('flex h-11 items-center rounded-full px-7 text-sm font-bold transition', isActive ? 'bg-white text-forest shadow-card' : 'text-soft')}>{t}</NavLink>)}
    </nav>
    <PageHeader title={title} text={text}><Button className="w-full sm:w-auto" onClick={() => open(blank)}><Plus size={18} />Tambah {noun}</Button></PageHeader>
    <div className="mb-4 flex flex-wrap gap-3">
      <label className="relative min-w-0 flex-1 basis-64"><span className="sr-only">Cari {noun}</span><Search size={18} className="pointer-events-none absolute left-4 top-[15px] text-soft" /><input className="field !rounded-full pl-11 shadow-card" placeholder={`Cari ${lower}…`} value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <Segmented label="Status" value={tab} onChange={setTab} options={[['on', `Aktif${state.data ? ` (${state.data.filter((x) => x.active).length})` : ''}`], ['off', `Nonaktif${state.data ? ` (${state.data.filter((x) => !x.active).length})` : ''}`]]} />
    </div>
    <p role="status" className={cn('mb-3 rounded-field bg-mint px-4 py-3 text-sm font-bold text-forest', !toast && 'sr-only')}>{toast}</p>
    <Loadable state={state} skeleton={skeleton ?? <CardGridSkeleton />}>{(list) => {
      const inTab = list.filter((x) => x.active === (tab === 'on'))
      const searching = q.trim() !== ''
      const shown = inTab.filter((x) => !searching || searchKeys.some((k) => String(x[k]).toLowerCase().includes(q.trim().toLowerCase())))
      if (shown.length) return <ul className="grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3">{shown.map((x, i) => <li key={x.id} className={cn('card card-hover flex flex-col', !x.active && '!bg-[#EFEEEA] !shadow-none ring-1 ring-black/5')}>{renderCard(x, i, { edit: () => open(x), activate: () => activate(x), askDelete: () => { setDelError(''); setDel(x) }, busy: busyId === x.id, ...ctx })}</li>)}</ul>
      if (searching) return <EmptyState visual={tab === 'off' ? emptyOff.visual : null} title={`Tidak ada ${lower} yang cocok`} text="Coba kata kunci lain atau periksa tab lainnya."><Button variant="soft" onClick={() => setQ('')}>Hapus pencarian</Button></EmptyState>
      if (tab === 'off') return <EmptyState visual={emptyOff.visual} title={emptyOff.title} text={emptyOff.text} />
      return <EmptyState title={`Belum ada ${lower} aktif`} text={`Tambahkan ${lower} baru, atau aktifkan kembali ${lower} dari tab Nonaktif.`}><Button onClick={() => open(blank)}><Plus size={18} />Tambah {noun}</Button></EmptyState>
    }}</Loadable>
    {extra?.(ctx)}
    <Modal open={!!form} onClose={() => setForm(null)} title={`${form?.id ? 'Ubah' : 'Tambah'} ${noun}`} description="Semua kolom wajib diisi.">
      {form && <form onSubmit={submit} noValidate className="grid gap-3">
        {fields.map((f) => <label key={f.key}><span className="label">{f.label}</span>
          {f.multiple ? <select multiple className="field min-h-32" value={form[f.key] ?? []} onChange={(e) => setForm({ ...form, [f.key]: Array.from(e.target.selectedOptions, (option) => option.value) })}>{f.options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o[0].toUpperCase() + o.slice(1)}</option>)}</select>
            : f.options ? <select className="field" value={f.type === 'boolean' ? String(Boolean(form[f.key])) : form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: f.type === 'boolean' ? e.target.value === 'true' : e.target.value })}>{f.options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o[0].toUpperCase() + o.slice(1)}</option>)}</select>
            : <input className="field" type={f.type || 'text'} inputMode={f.type === 'number' ? 'numeric' : undefined} aria-invalid={!!errors[f.key]} value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />}
          {f.hint && <span className="mt-1 block text-xs text-soft">{f.hint}</span>}
          {errors[f.key] && <span role="alert" className="mt-1 block text-xs font-bold text-coral">{errors[f.key]}</span>}</label>)}
        {withImage && <ImageField file={form.file} current={form.imageUrl} onChange={(file) => setForm((v) => ({ ...v, file }))} />}
        <label className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-field bg-white px-4 py-2 text-sm font-bold"><span>Aktif<span className="block text-xs font-medium text-soft">{lower[0].toUpperCase() + lower.slice(1)} nonaktif dipindahkan ke tab Nonaktif.</span></span><input type="checkbox" role="switch" className="h-6 w-6 shrink-0 accent-forest" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /></label>
        {errors.form && <p role="alert" className="text-sm font-bold text-coral">{errors.form}</p>}
        <Button type="submit" size="lg" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</Button>
      </form>}
    </Modal>
    {onDelete && <ConfirmModal open={!!del} onClose={() => setDel(null)} tone="danger" busy={delBusy} busyLabel="Menghapus…" error={delError}
      title={`Hapus permanen ${del?.name ?? ''}?`} description="Tindakan ini tidak dapat dibatalkan." confirmLabel="Ya, hapus permanen" onConfirm={confirmDelete}>
      {del && <div className="mb-4 grid gap-2 text-sm">
        {del.usageCount > 0
          ? <p className="rounded-field bg-butter p-4 font-semibold text-amber">{del.name} tercatat di {del.usageCount} laporan harian. Agar riwayat omzet dan grafik tidak rusak, {lower} ini akan diarsipkan: hilang dari daftar dan tidak bisa dipakai di laporan baru, tetapi laporan lama tetap utuh.</p>
          : <p className="rounded-field bg-white p-4 text-soft">{del.name} belum pernah dipakai di laporan mana pun, jadi datanya akan dihapus sepenuhnya.</p>}
        <p className="text-xs text-soft">Hanya hapus bila {lower} ini memang tidak akan dijual lagi. Bila hanya berhenti sementara, biarkan di tab Nonaktif agar bisa diaktifkan kembali.</p>
      </div>}
    </ConfirmModal>}
  </>)
}
