import { Clock, MapPin, Pencil, UserRound } from 'lucide-react'
import Master from '@/components/Master'
import { Badge } from '@/components/common'
import { Stall } from '@/components/art'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const fields = [{ key: 'name', label: 'Nama cabang' }, { key: 'code', label: 'Kode (2–4 huruf)' }, { key: 'address', label: 'Alamat' }, { key: 'manager', label: 'Penanggung jawab' }, { key: 'closing', label: 'Jam tutup', type: 'time' }]
const tones = ['from-mint to-sage', 'from-sky to-lavender', 'from-lavender to-blush', 'from-butter to-peach']
function validate(v, list) {
  const e = {}
  for (const f of fields) if (!v[f.key]) e[f.key] = `${f.label.split(' (')[0]} wajib diisi.`
  if (v.code && !/^[A-Za-z]{2,4}$/.test(v.code)) e.code = 'Kode harus 2–4 huruf.'
  else if (list.some((x) => x.id !== v.id && x.code.toLowerCase() === v.code.toLowerCase())) e.code = 'Kode sudah dipakai.'
  return e
}
export default function CabangPage() {
  // Time inputs need HH:MM; the stored format uses a dot.
  return <Master resource="branches" noun="Cabang" title="Cabang" text="Kelola identitas cabang. Cabang nonaktif tidak muncul di pantauan harian." validate={validate} searchKeys={['name', 'code', 'address', 'manager']}
    fields={fields} blank={{ name: '', code: '', address: '', manager: '', closing: '21:00', active: true }}
    renderCard={(b, i, edit) => (<>
      <div className={cn('relative flex h-28 items-start justify-between overflow-hidden rounded-[18px] bg-gradient-to-br p-3', tones[i % 4], !b.active && 'grayscale')}><span className="rounded-full bg-white/85 px-3 py-1 text-xs font-extrabold tracking-wide text-forest">{b.code.toUpperCase()}</span><Badge tone={b.active ? 'good' : 'off'}>{b.active ? 'Aktif' : 'Nonaktif'}</Badge><Stall className="absolute bottom-0 left-1/2 w-24 -translate-x-1/2" /></div>
      <h2 className="mt-4 text-lg font-extrabold">{b.name}</h2>
      <ul className="mt-3 grid flex-1 gap-2.5 text-sm text-soft">{[[MapPin, b.address], [UserRound, b.manager], [Clock, `Tutup ${b.closing.replace(':', '.')}`]].map(([Icon, t], n) => <li key={n} className="flex gap-2.5"><Icon size={17} className="mt-0.5 shrink-0 text-emerald" /><span className="min-w-0 break-words">{t}</span></li>)}</ul>
      <Button variant="soft" className="mt-4 w-full" onClick={() => edit()} aria-label={`Ubah ${b.name}`}><Pencil size={16} />Ubah</Button>
    </>)} />
}
