import { useEffect, useState } from 'react'
import { assetUrl, checkImage, IMAGE_TYPES } from '@/lib/assets'

/** file: File baru, null = hapus gambar, undefined = tidak berubah. */
export default function ImageField({ file, current, onChange }) {
  const [preview, setPreview] = useState(''), [error, setError] = useState('')
  useEffect(() => {
    if (!file) return setPreview('')
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  const src = preview || (file === null ? null : assetUrl(current))
  async function pick(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    const msg = await checkImage(f)
    setError(msg || '')
    if (!msg) onChange(f)
  }
  return (<div className="grid gap-2">
    <span className="label">Gambar sampul</span>
    {src ? <img src={src} alt="Pratinjau sampul" className="aspect-[4/3] w-full rounded-field object-cover" /> : <p className="grid aspect-[4/3] place-items-center rounded-field bg-sage text-sm text-soft">Belum ada gambar</p>}
    <input type="file" aria-label="Pilih gambar sampul" accept={IMAGE_TYPES.join(',')} onChange={pick} className="text-sm" />
    {src && <button type="button" className="justify-self-start text-sm font-bold text-coral" onClick={() => onChange(null)}>Hapus gambar</button>}
    {error && <span role="alert" className="text-xs font-bold text-coral">{error}</span>}
  </div>)
}
