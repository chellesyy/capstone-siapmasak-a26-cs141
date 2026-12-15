import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { Button } from './ui/button'
import { assetUrl, checkImage, IMAGE_TYPES } from '@/lib/assets'

/** file: File baru, null = hapus gambar, undefined = tidak berubah. */
export default function ImageField({ file, current, onChange }) {
  const input = useRef(null)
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
  return (<div className="grid gap-3">
    <span className="label !mb-0">Gambar sampul</span>
    {src ? <img src={src} alt="Pratinjau sampul" className="aspect-[4/3] w-full rounded-field object-cover" /> : <p className="grid aspect-[4/3] place-items-center rounded-field bg-sage text-sm text-soft">Belum ada gambar</p>}
    <input ref={input} type="file" aria-label="Pilih gambar sampul" accept={IMAGE_TYPES.join(',')} onChange={pick} className="sr-only" />
    <div className={src ? 'grid gap-3 sm:grid-cols-2' : 'grid'}>
      <Button variant="soft" onClick={() => input.current?.click()}><ImagePlus size={18} />{src ? 'Ganti gambar' : 'Pilih gambar'}</Button>
      {src && <Button variant="outlineDanger" onClick={() => onChange(null)}><Trash2 size={17} />Hapus gambar</Button>}
    </div>
    {error && <span role="alert" className="text-xs font-bold text-coral">{error}</span>}
  </div>)
}