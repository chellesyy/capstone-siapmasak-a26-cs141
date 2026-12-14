import { useState } from 'react'
import { Camera, Clock, MapPin, Pencil, Power, UserRound } from 'lucide-react'
import Master from '@/components/Master'
import BranchImageModal from '@/components/BranchImageModal'
import { Badge } from '@/components/common'
import { CardGridSkeleton } from '@/components/skeletons'
import Photo from '@/components/Photo'
import { Button } from '@/components/ui/button'
import { assetUrl, INACTIVE_BRANCH_IMAGE } from '@/lib/assets'
import { cn } from '@/lib/utils'

const fields = [{ key: 'name', label: 'Nama cabang' }, { key: 'code', label: 'Kode (2–4 huruf)' }, { key: 'address', label: 'Alamat' }, { key: 'manager', label: 'Penanggung jawab' }, { key: 'closing', label: 'Jam tutup', type: 'time' }]
const branchPhotos = ['restaurant', 'table', 'kitchen', 'plating']
const tones = ['from-mint to-sage', 'from-sky to-lavender', 'from-lavender to-blush', 'from-butter to-peach']
function validate(v, list) {
  const e = {}
  for (const f of fields) if (!v[f.key]) e[f.key] = `${f.label.split(' (')[0]} wajib diisi.`
  if (v.code && !/^[A-Za-z]{2,4}$/.test(v.code)) e.code = 'Kode harus 2–4 huruf.'
  else if (list.some((x) => x.id !== v.id && x.code.toLowerCase() === v.code.toLowerCase())) e.code = 'Kode sudah dipakai.'
  return e
}

/**
 * Gambar kartu cabang:
 * - punya gambar unggahan -> tampilkan gambar itu (abu-abu bila nonaktif);
 * - nonaktif tanpa gambar -> bangunan kosong monokrom, bukan foto cabang lain;
 * - aktif tanpa gambar -> foto bawaan.
 */
function BranchMedia({ b, i }) {
  const [failed, setFailed] = useState(false)
  const own = !failed && assetUrl(b.imageUrl)
  if (own) return <img src={own} alt={`Gambar ${b.name}`} loading="lazy" onError={() => setFailed(true)} className={cn('absolute inset-0 h-full w-full object-cover', !b.active && 'grayscale')} />
  if (!b.active) return <img src={INACTIVE_BRANCH_IMAGE} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
  return <Photo name={branchPhotos[i % 4]} className="absolute inset-0" sizes="(min-width:1280px) 28vw, (min-width:640px) 45vw, 90vw" />
}

export default function CabangPage() {
  const [imageTarget, setImageTarget] = useState(null)
  // Time inputs need HH:MM; the stored format uses a dot.
  return <Master resource="branches" noun="Cabang" title="Cabang" text="Kelola identitas dan gambar cabang. Cabang nonaktif tidak muncul di pantauan harian." validate={validate} searchKeys={['name', 'code', 'address', 'manager']}
    fields={fields} blank={{ name: '', code: '', address: '', manager: '', closing: '21:00', active: true }}
    skeleton={<CardGridSkeleton media="h-32" lines={3} />}
    emptyOff={{ title: 'Tidak ada cabang yang dinonaktifkan', text: 'Semua cabang sedang beroperasi. Cabang yang dinonaktifkan akan muncul di sini.', visual: <div className="mx-auto h-32 w-52 overflow-hidden rounded-[22px] bg-sage shadow-card ring-4 ring-white"><img src={INACTIVE_BRANCH_IMAGE} alt="Bangunan kosong, tanda tidak ada cabang nonaktif" className="h-full w-full object-cover" /></div> }}
    extra={({ reload, notify }) => <BranchImageModal branch={imageTarget} onClose={() => setImageTarget(null)} onSaved={(_, message) => { setImageTarget(null); notify(message); reload() }} />}
    renderCard={(b, i, { edit, activate, busy }) => (<>
      <div className={cn('relative flex h-32 items-start justify-between overflow-hidden rounded-[18px] bg-gradient-to-br p-3', tones[i % 4])}><BranchMedia b={b} i={i} /><span aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/10" /><span className="relative rounded-full bg-white/90 px-3 py-1 text-xs font-extrabold tracking-wide text-forest">{b.code.toUpperCase()}</span><span className="relative rounded-full bg-white/90"><Badge tone={b.active ? "good" : "off"}>{b.active ? "Aktif" : "Nonaktif"}</Badge></span>
        <button type="button" onClick={() => setImageTarget(b)} aria-label={`Ubah gambar ${b.name}`} className="absolute bottom-2 right-2 grid h-11 w-11 place-items-center rounded-full bg-white/95 text-forest shadow-card transition hover:bg-white active:scale-95"><Camera size={19} /></button>
      </div>
      <h2 className="mt-4 text-lg font-extrabold">{b.name}</h2>
      <ul className="mt-3 grid flex-1 gap-2.5 text-sm text-soft">{[[MapPin, b.address], [UserRound, b.manager], [Clock, `Tutup ${b.closing.replace(':', '.')}`]].map(([Icon, t], n) => <li key={n} className="flex gap-2.5"><Icon size={17} className="mt-0.5 shrink-0 text-emerald" /><span className="min-w-0 break-words">{t}</span></li>)}</ul>
      <div className={cn('mt-4 grid gap-2', !b.active && 'sm:grid-cols-2')}>
        <Button variant="soft" className="w-full" onClick={edit} aria-label={`Ubah ${b.name}`}><Pencil size={16} />Ubah</Button>
        {!b.active && <Button className="w-full" disabled={busy} onClick={activate} aria-label={`Aktifkan kembali ${b.name}`}><Power size={16} />{busy ? 'Memproses…' : 'Aktifkan'}</Button>}
      </div>
    </>)} />
}
