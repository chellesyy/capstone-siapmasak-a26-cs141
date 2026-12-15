import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Loader2, Plus, ScanText, Trash2 } from 'lucide-react'
import { api } from '@/api'
import { sessionStore } from '@/api/client'
import { ErrorState, PageHeader, useApi } from '@/components/common'
import { TempelSkeleton } from '@/components/skeletons'
import { PhotoFrame } from '@/components/Photo'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { dateLabel, isoDate, rupiah } from '@/lib/format'
import { summarize, validateRows } from '@/lib/logic'
import { cn } from '@/lib/utils'

const cols = [['cooked', 'Masak'], ['sold', 'Laku'], ['leftover', 'Sisa']]

export default function Tempel() {
  const [params] = useSearchParams()
  const user = sessionStore.get()?.user
  const branchManager = user?.role === 'kepala_cabang'
  const ownBranchId = branchManager ? String(user.cabang_id || '') : ''
  const [branch, setBranch] = useState(branchManager ? ownBranchId : params.get('cabang') || ''), [date, setDate] = useState(isoDate())
  const [text, setText] = useState(''), [draft, setDraft] = useState(null)
  const [busy, setBusy] = useState(''), [message, setMessage] = useState(''), [confirm, setConfirm] = useState(null), [saved, setSaved] = useState(null)
  const base = useApi(() => Promise.all([api.list('branches'), api.list('menus')]), [])
  const [branches = [], menus = []] = base.data ?? []
  const activeMenus = menus.filter((m) => m.active)
  useEffect(() => { setSaved(null); setDraft(null) }, [branch, date])

  async function read() {
    if (!branch) return setMessage('Pilih cabang terlebih dahulu.')
    if (!date || date > isoDate()) return setMessage('Pilih tanggal laporan, tidak boleh di masa depan.')
    if (!text.trim()) return setMessage('Tempel teks laporan terlebih dahulu.')
    setMessage(''); setSaved(null); setBusy('read')
    setDraft(null)
    try {
      const result = await api.parseReport({ branchId: branch, date, text })
      if (!result.rows.length) return setMessage('Tidak ada baris menu yang terbaca. Periksa isi laporan lalu coba lagi.')
      setDraft(result)
    } catch (err) {
      setMessage(err.response?.data?.message || 'Laporan gagal dibaca. Coba lagi.')
    } finally {
      setBusy('')
    }
  }
  const rows = draft?.rows ?? []
  const errors = validateRows(rows)
  const bad = errors.filter(Boolean).length
  const preview = summarize(rows.filter((_, i) => !errors[i]).map((r) => ({ ...r, ...menus.find((m) => m.id === r.menuId) })))
  const setRows = (next) => setDraft({ ...draft, rows: next })
  const edit = (i, patch) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  async function askSave() {
    setBusy('save'); setMessage('')
    try { setConfirm(await api.reportExists(branch, date)) } catch { setMessage('Gagal memeriksa laporan. Coba lagi.') }
    setBusy('')
  }
  async function save() {
    setBusy('save')
    try {
      const result = await api.saveReport({ branchId: branch, date, replace: confirm?.exists === true, items: rows.map(({ label, ...r }) => r) })
      setSaved(result); setDraft(null); setText('')
    } catch (err) { setMessage(err.response?.data?.message || 'Gagal menyimpan. Data Anda masih ada, coba lagi.') }
    setConfirm(null); setBusy('')
  }
  if (base.error) return <><PageHeader title="Tempel Laporan" text="Tempel pesan laporan dari cabang. Periksa hasil bacaannya sebelum disimpan." /><ErrorState message={base.error} onRetry={base.reload} /></>
  if (base.loading) return <><PageHeader title="Tempel Laporan" text="Tempel pesan laporan dari cabang. Periksa hasil bacaannya sebelum disimpan." /><TempelSkeleton /></>
  return (<>
    <PageHeader title="Tempel Laporan" text={branchManager ? 'Masukkan dan periksa laporan harian cabang Anda.' : 'Tempel pesan laporan dari cabang. Periksa hasil bacaannya sebelum disimpan.'} />
    {saved && <div role="status" className="rise mb-4 flex flex-wrap items-center gap-4 rounded-hero bg-mint p-5 shadow-card"><CheckCircle2 className="text-forest" size={32} /><div className="flex-1"><p className="font-extrabold">Laporan tersimpan</p>{!branchManager && <p className="text-sm text-soft">Omzet {rupiah(saved.revenue)} · Terbuang {rupiah(saved.waste)}</p>}</div><Button asChild><Link to="/">Lihat Beranda</Link></Button></div>}
    <div className="grid gap-4 xl:grid-cols-12">
      <section className="card h-fit xl:col-span-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label><span className="label">Cabang</span><select className="field" disabled={!!busy || branchManager} value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">Pilih cabang</option>{branches.filter((b) => b.active).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
          <label><span className="label">Tanggal laporan</span><input type="date" className="field" disabled={!!busy} max={isoDate()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        </div>
        <div className="mt-4"><label htmlFor="report" className="label">Teks laporan</label></div>
        <textarea id="report" rows="9" className="field !h-auto resize-y !rounded-card !bg-sage py-4 leading-7" placeholder={'Rendang Daging: masak 26, laku 23, sisa 3\nAyam Pop: masak 22, laku 21, sisa 1'} value={text} onChange={(e) => setText(e.target.value)} />
        {message && <p role="alert" className="mt-3 rounded-field bg-coral-soft px-4 py-3 text-sm font-semibold text-[#9E3424]">{message}</p>}
        <Button size="lg" className="mt-4 w-full" disabled={!!busy || base.loading} onClick={read}>{busy === 'read' ? <><Loader2 size={19} className="animate-spin" />Membaca laporan…</> : <><ScanText size={19} />Baca Laporan</>}</Button>
      </section>
      <section aria-live="polite" className="xl:col-span-7">
        {!draft ? (
          <div className="grid h-full place-items-center rounded-hero bg-gradient-to-br from-butter/70 to-mint p-8 text-center">
            <div><PhotoFrame name="bowlBoard" className={cn('h-32 w-44', busy === 'read' && 'animate-pulse')} /><p className="mt-3 font-extrabold">{busy === 'read' ? 'Mencocokkan menu dan angka…' : 'Hasil bacaan muncul di sini'}</p><p className="mx-auto mt-1 max-w-xs text-sm text-soft">Anda bisa mengubah setiap angka sebelum menyimpan.</p></div>
          </div>
        ) : (<div className="rise grid gap-3">
          <div className={cn('flex items-start gap-3 rounded-card p-4', bad ? 'bg-butter' : 'bg-mint')}>{bad ? <AlertTriangle className="shrink-0 text-amber" /> : <CheckCircle2 className="shrink-0 text-forest" />}<div><p className="font-extrabold">{rows.length} baris terbaca{bad ? `, ${bad} perlu diperiksa` : ', siap disimpan'}</p>{draft.skipped.length > 0 && <p className="mt-0.5 break-words text-xs text-soft">Baris dilewati: {draft.skipped.join(' · ')}</p>}</div></div>
          {rows.map((r, i) => (
            <div key={i} className={cn('rounded-card bg-white p-4 shadow-card', errors[i] && 'ring-2 ring-amber-line')}>
              <div className="grid grid-cols-3 gap-2 md:grid-cols-[minmax(0,1fr)_repeat(3,5.5rem)_2.75rem] md:items-end">
                <label className="col-span-3 md:col-span-1"><span className="label">Menu{!r.menuId && r.label && ` (tertulis: ${r.label})`}</span><select className={cn('field', !r.menuId && '!bg-butter')} value={r.menuId} onChange={(e) => edit(i, { menuId: e.target.value })}><option value="">Pilih menu</option>{activeMenus.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
                {cols.map(([k, t]) => <label key={k}><span className="label">{t}</span><input className={cn('field num text-center font-bold', r[k] === '' && '!border-amber-line !bg-butter')} type="number" inputMode="numeric" min="0" step="1" placeholder="?" value={r[k]} onChange={(e) => edit(i, { [k]: e.target.value === '' ? '' : Number(e.target.value) })} /></label>)}
                <button type="button" aria-label={`Hapus baris ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))} className="col-span-3 flex h-11 items-center justify-center gap-2 rounded-field text-sm text-soft hover:bg-coral-soft hover:text-coral md:col-span-1 md:h-12"><Trash2 size={17} /><span className="md:hidden">Hapus baris</span></button>
              </div>
              {errors[i] && <p className="mt-2 text-xs font-bold text-amber">{errors[i]}</p>}
            </div>
          ))}
          <Button variant="soft" onClick={() => setRows([...rows, { label: '', menuId: '', cooked: '', sold: '', leftover: '' }])}><Plus size={17} />Tambah baris</Button>
          <div className="rounded-hero bg-forest p-5 text-white">
            {!branchManager && <dl className="grid grid-cols-2 gap-3"><div><dt className="text-xs text-mint">Omzet (baris valid)</dt><dd className="num text-xl font-extrabold">{rupiah(preview.revenue)}</dd></div><div><dt className="text-xs text-mint">Nilai terbuang</dt><dd className="num text-xl font-extrabold">{rupiah(preview.waste)}</dd></div></dl>}
            <Button size="lg" variant="soft" className="mt-4 w-full" disabled={!rows.length || bad > 0 || !!busy} onClick={askSave}>Konfirmasi &amp; Simpan</Button>
          </div>
        </div>)}
      </section>
    </div>
    <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Simpan laporan?" description={`${branches.find((b) => b.id === branch)?.name}, ${date && dateLabel(date)}`}>
      {confirm?.exists && <p className="mb-4 rounded-field bg-butter p-4 text-sm font-bold text-amber">Laporan untuk tanggal ini sudah ada dan akan diganti seluruhnya.</p>}
      <p className="mb-5 text-sm">{branchManager ? `${rows.length} menu` : `${rows.length} menu · Omzet ${rupiah(preview.revenue)} · Terbuang ${rupiah(preview.waste)}`}</p>
      <div className="grid grid-cols-2 gap-3"><Button variant="soft" onClick={() => setConfirm(null)}>Periksa lagi</Button><Button disabled={busy === 'save'} onClick={save}>{busy === 'save' ? 'Menyimpan…' : confirm?.exists ? 'Ganti laporan' : 'Ya, simpan'}</Button></div>
    </Modal>
  </>)
}
