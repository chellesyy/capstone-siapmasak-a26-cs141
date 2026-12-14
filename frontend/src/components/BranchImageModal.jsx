import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Trash2, Upload } from 'lucide-react'
import { api } from '@/api'
import { Button } from './ui/button'
import { Modal } from './ui/dialog'
import { assetUrl, checkImage, INACTIVE_BRANCH_IMAGE, MAX_IMAGE_MB } from '@/lib/assets'
import { cn } from '@/lib/utils'

/** Ganti / hapus gambar cabang: pilih file, lihat preview, baru disimpan ke server. */
export default function BranchImageModal({ branch, onClose, onSaved }) {
  const input = useRef(null)
  const [file, setFile] = useState(null), [preview, setPreview] = useState(null)
  const [error, setError] = useState(''), [busy, setBusy] = useState(''), [confirmRemove, setConfirmRemove] = useState(false)

  useEffect(() => { setFile(null); setPreview(null); setError(''); setBusy(''); setConfirmRemove(false) }, [branch?.id])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  async function pick(e) {
    const f = e.target.files?.[0]
    e.target.value = '' // izinkan memilih file yang sama lagi
    if (!f) return
    const problem = await checkImage(f)
    if (problem) { setError(problem); return }
    setError(''); setFile(f); setPreview(URL.createObjectURL(f))
  }
  const run = async (kind, fn, message) => {
    setBusy(kind); setError('')
    try { const updated = await fn(); onSaved(updated, message) }
    catch (err) { setError(err.response?.data?.message || 'Gagal memproses gambar. Coba lagi.'); setBusy('') }
  }
  const save = () => run('save', () => api.uploadBranchImage(branch.id, file), `Gambar ${branch.name} diperbarui.`)
  const remove = () => run('remove', () => api.removeBranchImage(branch.id), `Gambar ${branch.name} dihapus.`)

  const current = assetUrl(branch?.imageUrl)
  const shown = preview || current
  return (
    <Modal open={!!branch} onClose={busy ? () => {} : onClose} title="Gambar cabang" description={branch ? `${branch.name}. Format JPG, PNG, atau WebP, maksimal ${MAX_IMAGE_MB} MB.` : ''}>
      {branch && <div className="grid gap-4">
        <div className="relative aspect-[16/10] overflow-hidden rounded-card bg-sage ring-1 ring-black/5">
          {shown ? <img src={shown} alt={preview ? 'Pratinjau gambar baru' : `Gambar ${branch.name}`} className={cn('h-full w-full object-cover', !branch.active && !preview && 'grayscale')} />
            : <div className="grid h-full place-items-center p-6 text-center text-sm text-soft"><div><img src={INACTIVE_BRANCH_IMAGE} alt="" aria-hidden="true" className="mx-auto mb-3 h-20 w-32 rounded-field object-cover opacity-60" />Belum ada gambar. Pilih gambar dari perangkat Anda.</div></div>}
          {preview && <span className="absolute left-3 top-3 rounded-full bg-forest px-3 py-1 text-xs font-bold text-white">Pratinjau, belum disimpan</span>}
        </div>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={pick} aria-label="Pilih file gambar" />
        {error && <p role="alert" className="rounded-field bg-coral-soft px-4 py-3 text-sm font-semibold text-[#9E3424]">{error}</p>}
        {confirmRemove
          ? <div className="grid gap-3 rounded-card bg-coral-soft p-4"><p className="text-sm font-semibold text-[#9E3424]">Hapus gambar cabang ini? Kartu cabang akan kembali memakai gambar bawaan.</p>
            <div className="grid grid-cols-2 gap-3"><Button variant="soft" disabled={!!busy} onClick={() => setConfirmRemove(false)}>Batal</Button><Button variant="danger" disabled={!!busy} onClick={remove}>{busy === 'remove' ? 'Menghapus…' : 'Ya, hapus'}</Button></div></div>
          : <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Button variant="soft" disabled={!!busy} onClick={() => input.current?.click()}><ImagePlus size={18} />{current || preview ? 'Ganti gambar' : 'Pilih gambar'}</Button>
              <Button disabled={!file || !!busy} onClick={save}><Upload size={18} />{busy === 'save' ? 'Mengunggah…' : 'Simpan gambar'}</Button>
            </div>
            {file ? <Button variant="ghost" disabled={!!busy} onClick={() => { setFile(null); setPreview(null); setError('') }}>Batalkan pilihan</Button>
              : current && <Button variant="outlineDanger" disabled={!!busy} onClick={() => setConfirmRemove(true)}><Trash2 size={17} />Hapus gambar</Button>}
          </div>}
      </div>}
    </Modal>
  )
}
