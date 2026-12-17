import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ImageUp, Loader2, Plus, ScanText, Trash2 } from 'lucide-react'
import { api } from '@/api'
import { browserHistoryScope, sessionStore } from '@/api/client'
import { accountStorageKey, readHistory, writeHistory } from '@/lib/browserHistory'
import { ErrorState, PageHeader, useApi } from '@/components/common'
import { TempelSkeleton } from '@/components/skeletons'
import { PhotoFrame } from '@/components/Photo'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { dateLabel, isoDate, rupiah } from '@/lib/format'
import { summarize, validateDraftItems } from '@/lib/logic'
import { cn } from '@/lib/utils'

function editableDraft(result) {
  const items = (result.items || []).map((item) => ({
    ...item,
    menu_id: item.menu_id || '',
    dimasak: item.dimasak ?? '',
    sisa: item.sisa ?? '',
    jam_habis: item.jam_habis || '',
    unreadable: !item.menu_id,
  }))
  const unreadable = (result.tidak_terbaca || []).map((label) => ({
    nama_asli: label,
    menu_id: '',
    dimasak: '',
    sisa: '',
    jam_habis: '',
    unreadable: true,
  }))
  return {
    ...result,
    laporan_id: result.laporan_id ?? result.id,
    omzet: result.omzet ?? 0,
    belanja: result.belanja ?? 0,
    items: [...items, ...unreadable],
  }
}

const errorText = (err, fallback) => err.response?.data?.error || err.response?.data?.message || fallback

export default function Tempel() {
  const [params] = useSearchParams()
  const user = sessionStore.get()?.user
  const branchManager = user?.role === 'kepala_cabang'
  const ownBranchId = branchManager ? String(user.cabang_id || '') : ''
  const key = accountStorageKey('tempel', user, browserHistoryScope)
  const [history, setHistory] = useState(() => readHistory(key))
  const selection = history.selection
  const requestedBranch = params.get('cabang')
  const [branch, setBranch] = useState(branchManager ? ownBranchId : requestedBranch || selection?.branch || '')
  const [date, setDate] = useState(() => selection?.branch === branch && selection.date <= isoDate() ? selection.date : isoDate())
  const entryKey = JSON.stringify([branch, date])
  const { text = '', draft = null, photoRead = false, audioRead = false, saved = null } = history.entries?.[entryKey] || {}
  const [storageAvailable, setStorageAvailable] = useState(true)
  const [busy, setBusy] = useState(''), [message, setMessage] = useState(''), [confirm, setConfirm] = useState(null)
  const base = useApi(() => Promise.all([api.list('branches'), api.list('menus')]), [])
  const [branches = [], menus = []] = base.data ?? []
  const activeMenus = menus.filter((menu) => menu.active)
  const rows = draft?.items ?? []
  const errors = validateDraftItems(rows)
  const invalidRows = errors.filter(Boolean).length
  const validItems = rows.flatMap((item, index) => {
    if (errors[index]) return []
    const menu = activeMenus.find((entry) => entry.id === item.menu_id)
    if (!menu) return []
    const cooked = Number(item.dimasak), leftover = Number(item.sisa)
    return [{
      cooked, leftover, sold: cooked - leftover,
      price: menu.price, cost: menu.canResell ? 0 : menu.cost,
    }]
  })
  const preview = summarize(validItems)

  useEffect(() => {
    setStorageAvailable(writeHistory(key, { ...history, selection: { branch, date } }))
  }, [key, history, branch, date])

  useEffect(() => {
    setMessage('')
    setConfirm(null)
  }, [branch, date])

  function updateEntry(update) {
    setHistory((current) => {
      const entry = current.entries?.[entryKey] || {}
      return { ...current, entries: { ...current.entries, [entryKey]: { ...entry, ...update(entry) } } }
    })
  }

  function setDraft(value) {
    updateEntry((entry) => ({ draft: typeof value === 'function' ? value(entry.draft) : value }))
  }

  function updateRow(index, patch) {
    setDraft((current) => ({
      ...current,
      items: current.items.map((row, i) => i === index ? { ...row, ...patch } : row),
    }))
  }

  async function readPhoto(event) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file || busy) return
    if (!branch) return setMessage('Pilih cabang terlebih dahulu.')
    if (!date || date > isoDate()) return setMessage('Pilih tanggal laporan, tidak boleh di masa depan.')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return setMessage('Pilih foto berformat JPG, PNG, atau WebP.')
    }
    if (file.size > 3 * 1024 * 1024) return setMessage('Ukuran foto maksimal 3 MB.')
    setMessage('')
    setBusy('photo')
    try {
      const { text: extracted } = await api.readReportPhoto(file, branch, date)
      updateEntry(() => ({ text: extracted, draft: null, saved: null, photoRead: true }))
    } catch (err) {
      setMessage(errorText(err, 'Foto gagal dibaca. Coba lagi atau masukkan laporan sebagai teks.'))
    } finally {
      setBusy('')
    }
  }

  async function readAudio(event) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file || busy || !branch || !date) return
    if (file.size > 6 * 1024 * 1024) return setMessage('Ukuran rekaman maksimal 6 MB.')
    setMessage('')
    setBusy('audio')
    try {
      const { text: extracted } = await api.transcribeReport(file, branch, date)
      updateEntry(() => ({ text: extracted, draft: null, saved: null, audioRead: true }))
    } catch (error) {
      setMessage(errorText(error, 'Rekaman gagal dibaca. Coba rekaman lain atau ketik laporan.'))
    } finally {
      setBusy('')
    }
  }

  async function read() {
    if (!branch) return setMessage('Pilih cabang terlebih dahulu.')
    if (!date || date > isoDate()) return setMessage('Pilih tanggal laporan, tidak boleh di masa depan.')
    if (!text.trim()) return setMessage('Tempel teks laporan terlebih dahulu.')
    setMessage('')
    setBusy('read')
    try {
      const result = await api.draft({ teks: text, cabang_id: branch, tanggal: date })
      const parsed = editableDraft(result)
      if (!parsed.items.length) {
        setMessage('Tidak ada baris menu yang terbaca. Tambahkan baris manual untuk mengisi laporan.')
        parsed.items.push({ menu_id: '', dimasak: '', sisa: '', jam_habis: '', unreadable: true })
      }
      updateEntry(() => ({ draft: parsed, saved: null, photoRead: false }))
    } catch (err) {
      setMessage(errorText(err, 'Laporan gagal dibaca. Coba lagi.'))
    } finally {
      setBusy('')
    }
  }

  async function askSave() {
    if (!rows.length) return setMessage('Tambahkan minimal satu baris menu sebelum menyimpan.')
    if (invalidRows) return setMessage('Periksa kembali baris berwarna kuning sebelum menyimpan.')
    if (![draft.omzet, draft.belanja].every((value) => Number.isInteger(Number(value)) && Number(value) >= 0)) {
      return setMessage('Omzet dan belanja harus berupa angka bulat minimal 0.')
    }
    setBusy('save')
    setMessage('')
    try {
      setConfirm(await api.reportExists(branch, date))
    } catch (err) {
      setMessage(errorText(err, 'Gagal memeriksa laporan. Coba lagi.'))
    } finally {
      setBusy('')
    }
  }

  async function save() {
    setBusy('save')
    setMessage('')
    try {
      await api.ubahLaporan(draft.laporan_id, {
        omzet: Number(draft.omzet),
        belanja: Number(draft.belanja),
        items: rows.map((item) => ({
          menu_id: item.menu_id,
          dimasak: Number(item.dimasak),
          sisa: Number(item.sisa),
          jam_habis: item.jam_habis || null,
        })),
      })
      const result = await api.konfirmasi(draft.laporan_id)
      updateEntry(() => ({ saved: result, draft: null, text: '', photoRead: false }))
    } catch (err) {
      setMessage(errorText(err, 'Gagal menyimpan. Data Anda masih ada, coba lagi.'))
    } finally {
      setConfirm(null)
      setBusy('')
    }
  }

  if (base.error) return <><PageHeader title="Tempel Laporan" text="Tempel pesan laporan dari cabang. Periksa hasil bacaannya sebelum disimpan." /><ErrorState message={base.error} onRetry={base.reload} /></>
  if (base.loading) return <><PageHeader title="Tempel Laporan" text="Tempel pesan laporan dari cabang. Periksa hasil bacaannya sebelum disimpan." /><TempelSkeleton /></>

  return (<>
    <PageHeader title="Tempel Laporan" text={branchManager ? 'Masukkan dan periksa laporan harian cabang Anda.' : 'Tempel pesan laporan dari cabang. Periksa hasil bacaannya sebelum disimpan.'} />
    {saved && <div role="status" className="rise mb-4 flex flex-wrap items-center gap-4 rounded-hero bg-mint p-5 shadow-card">
      <CheckCircle2 className="text-forest" size={32} />
      <div className="flex-1">
        <p className="font-extrabold">Laporan {branches.find((item) => String(item.id) === String(branch))?.name || 'cabang'} tersimpan.</p>
        {saved.omzet != null && <p className="text-sm text-soft">Omzet {rupiah(saved.omzet)}{saved.belanja != null ? ` · Belanja ${rupiah(saved.belanja)}` : ''}</p>}
      </div>
      <Button asChild><Link to="/">Lihat Beranda</Link></Button>
    </div>}
    <div className="grid gap-4 xl:grid-cols-12">
      <section className="card h-fit xl:col-span-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label><span className="label">Cabang</span><select className="field" disabled={!!busy || branchManager} value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">Pilih cabang</option>{branches.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label><span className="label">Tanggal laporan</span><input type="date" className="field" disabled={!!busy} max={isoDate()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        </div>
        <label className="mt-4 block"><span className="label">Teks laporan</span><textarea rows="9" className="field !h-auto resize-y !rounded-card !bg-sage py-4 leading-7" placeholder={'Rendang Daging: masak 26, laku 23, sisa 3\nAyam Pop: masak 22, laku 21, sisa 1\nOmzet: 830000\nBelanja: 520000'} value={text} disabled={!!busy || !branch || !date} onChange={(e) => { const text = e.target.value; updateEntry(() => ({ text, saved: null })) }} /></label>
        <label className="mt-3 block">
          <span className="mb-1 flex items-center gap-2 font-bold"><ImageUp size={18} />Unggah foto laporan</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={!!busy || !branch || !date} onChange={readPhoto} aria-describedby="report-photo-help" className="field w-full file:mr-3 file:rounded-field file:border-0 file:bg-mint file:px-3 file:py-1 file:font-bold file:text-forest" />
          <span id="report-photo-help" className="mt-1 block text-sm text-soft">JPG, PNG, atau WebP, maksimal 3 MB. Hasil bacaan mengganti isi kolom teks.</span>
        </label>
        {busy === 'photo' && <p role="status" className="mt-2 flex items-center gap-2 text-sm text-soft"><Loader2 size={16} className="animate-spin" />Membaca foto?</p>}
        {photoRead && <p role="status" className="mt-2 text-sm font-semibold text-forest">Periksa teks hasil foto, lalu pilih Baca Laporan.</p>}
        <label className="mt-3 block">
          <span className="mb-1 block font-bold">Unggah rekaman suara</span>
          <input type="file" accept=".mp3,.wav,.ogg,.flac,audio/mpeg,audio/wav,audio/ogg,audio/flac" disabled={!!busy || !branch || !date} onChange={readAudio} aria-describedby="report-audio-help" className="field w-full file:mr-3 file:rounded-field file:border-0 file:bg-mint file:px-3 file:py-1 file:font-bold file:text-forest" />
          <span id="report-audio-help" className="mt-1 block text-sm text-soft">MP3, WAV, OGG atau FLAC, maksimal 6 MB. Transkrip mengganti isi kolom teks.</span>
        </label>
        {busy === 'audio' && <p role="status" className="mt-2 flex items-center gap-2 text-sm text-soft"><Loader2 size={16} className="animate-spin" />Menyalin rekaman…</p>}
        {audioRead && <p role="status" className="mt-2 text-sm font-semibold text-forest">Periksa teks hasil rekaman, lalu pilih Baca Laporan.</p>}
        {!branch && <p className="mt-2 text-sm text-soft">Pilih cabang untuk mengisi laporan.</p>}
        {branch && date && (text || draft) && <p className="mt-2 text-xs text-soft">{storageAvailable ? 'Draf tersimpan di browser ini.' : 'Draf belum tersimpan di browser.'}</p>}
        {message && <p role="alert" className="mt-3 rounded-field bg-coral-soft px-4 py-3 text-base font-semibold text-[#9E3424]">{message}</p>}
        <Button size="lg" className="mt-4 w-full" disabled={!!busy || !branch || !date || !text.trim()} onClick={read}>
          {busy === 'read' ? <><Loader2 size={19} className="animate-spin" />Membaca laporan…</> : <><ScanText size={19} />Baca Laporan</>}
        </Button>
      </section>

      <section aria-live="polite" className="xl:col-span-7">
        {!draft ? (
          <div className="grid h-full place-items-center rounded-hero bg-gradient-to-br from-butter/70 to-mint p-8 text-center">
            <div><PhotoFrame name="bowlBoard" className={cn('h-32 w-44', busy === 'read' && 'animate-pulse')} /><p className="mt-3 font-extrabold">{busy === 'read' ? 'Mencocokkan menu dan angka…' : 'Hasil bacaan muncul di sini'}</p><p className="mx-auto mt-1 max-w-xs text-base text-soft">Anda bisa mengubah setiap angka sebelum menyimpan.</p></div>
          </div>
        ) : (<div className="rise grid gap-3">
          <div className={cn('flex items-start gap-3 rounded-card p-4', invalidRows ? 'bg-butter' : 'bg-mint')}>
            {invalidRows ? <AlertTriangle className="shrink-0 text-amber" /> : <CheckCircle2 className="shrink-0 text-forest" />}
            <div><p className="font-extrabold">{rows.length} baris menu{invalidRows ? `, ${invalidRows} perlu diperiksa` : ', siap disimpan'}</p>
              {draft.tidak_terbaca?.length > 0 && <p className="mt-1 text-base text-soft">{draft.tidak_terbaca.length} baris perlu diisi manual.</p>}
            </div>
          </div>

          <div className="card grid gap-3 sm:grid-cols-2">
            <label><span className="label">Omzet (Rp)</span><input className="field" type="number" min="0" step="1" value={draft.omzet} onChange={(e) => setDraft({ ...draft, omzet: e.target.value === '' ? '' : Number(e.target.value) })} /></label>
            <label><span className="label">Belanja (Rp)</span><input className="field" type="number" min="0" step="1" value={draft.belanja} onChange={(e) => setDraft({ ...draft, belanja: e.target.value === '' ? '' : Number(e.target.value) })} /></label>
          </div>

          {rows.map((item, index) => (
            <div key={`${item.nama_asli || 'baris'}-${index}`} className={cn('rounded-card p-4 shadow-card', item.unreadable || !item.menu_id ? 'bg-butter' : 'bg-white')}>
              {(item.unreadable || !item.menu_id) && <p className="mb-3 text-base font-bold text-amber">Baris ini belum terbaca, mohon isi manual{item.nama_asli ? `: ${item.nama_asli}` : '.'}</p>}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-[minmax(0,1fr)_6rem_6rem_8rem_2.75rem] md:items-end">
                <label className="col-span-2 md:col-span-1"><span className="label">Menu</span><select className="field" value={item.menu_id} onChange={(e) => updateRow(index, { menu_id: e.target.value, unreadable: false })}><option value="">Pilih menu</option>{activeMenus.map((menu) => <option key={menu.id} value={menu.id}>{menu.name}</option>)}</select></label>
                <label><span className="label">Dimasak</span><input className="field text-center" type="number" inputMode="numeric" min="0" step="1" value={item.dimasak} onChange={(e) => updateRow(index, { dimasak: e.target.value === '' ? '' : Number(e.target.value) })} /></label>
                <label><span className="label">Sisa</span><input className="field text-center" type="number" inputMode="numeric" min="0" step="1" value={item.sisa} onChange={(e) => updateRow(index, { sisa: e.target.value === '' ? '' : Number(e.target.value) })} /></label>
                <label className="col-span-2 md:col-span-1"><span className="label">Jam habis</span><input className="field" type="time" value={item.jam_habis || ''} onChange={(e) => updateRow(index, { jam_habis: e.target.value })} /></label>
                <button type="button" aria-label={`Hapus baris ${index + 1}`} onClick={() => setDraft({ ...draft, items: rows.filter((_, i) => i !== index) })} className="col-span-2 flex h-11 items-center justify-center gap-2 rounded-field text-base text-soft hover:bg-coral-soft hover:text-coral md:col-span-1"><Trash2 size={17} /><span className="md:hidden">Hapus baris</span></button>
              </div>
              {errors[index] && <p className="mt-2 text-base font-bold text-amber">{errors[index]}</p>}
            </div>
          ))}
          <Button variant="soft" onClick={() => setDraft({ ...draft, items: [...rows, { menu_id: '', dimasak: '', sisa: '', jam_habis: '', unreadable: true }] })}><Plus size={17} />Tambah baris manual</Button>

          <div className="rounded-hero bg-forest p-5 text-white">
            <p className="text-base text-mint">Perkiraan dari baris valid: omzet {rupiah(preview.revenue)} · terbuang {rupiah(preview.waste)}</p>
            <Button size="lg" variant="soft" className="mt-4 w-full" disabled={!rows.length || invalidRows > 0 || !!busy} onClick={askSave}>Simpan laporan</Button>
          </div>
        </div>)}
      </section>
    </div>
    <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Konfirmasi laporan" description={`${branches.find((item) => String(item.id) === String(branch))?.name || 'Cabang'}, ${date && dateLabel(date)}`}>
      {confirm?.exists && <p className="mb-4 rounded-field bg-butter p-4 text-base font-bold text-amber">Laporan untuk tanggal ini sudah ada dan akan diganti.</p>}
      <p className="mb-5 text-base">{rows.length} menu · Omzet {rupiah(draft?.omzet)} · Belanja {rupiah(draft?.belanja)}</p>
      <div className="grid grid-cols-2 gap-3"><Button variant="soft" onClick={() => setConfirm(null)}>Periksa lagi</Button><Button disabled={busy === 'save'} onClick={save}>{busy === 'save' ? 'Menyimpan…' : 'Ya, simpan'}</Button></div>
    </Modal>
  </>)
}
