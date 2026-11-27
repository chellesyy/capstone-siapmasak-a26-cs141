import { Beef, Drumstick, Egg, Fish, Pencil } from 'lucide-react'
import Master from '@/components/Master'
import { Badge } from '@/components/common'
import { Button } from '@/components/ui/button'
import { rupiah } from '@/lib/format'
import { cn } from '@/lib/utils'

const looks = { daging: [Beef, 'from-peach to-blush'], ayam: [Drumstick, 'from-butter to-peach'], ikan: [Fish, 'from-sky to-mint'], telur: [Egg, 'from-lavender to-sky'] }
const fields = [{ key: 'name', label: 'Nama menu' }, { key: 'category', label: 'Kategori', options: Object.keys(looks) }, { key: 'price', label: 'Harga jual per porsi (Rp)', type: 'number' }, { key: 'cost', label: 'Modal per porsi (Rp)', type: 'number' }]
function validate(v, list) {
  const e = {}
  if (!v.name) e.name = 'Nama menu wajib diisi.'
  else if (list.some((x) => x.id !== v.id && x.name.toLowerCase() === v.name.toLowerCase())) e.name = 'Nama menu sudah dipakai.'
  for (const k of ['price', 'cost']) if (!(Number.isInteger(Number(v[k])) && Number(v[k]) > 0)) e[k] = 'Masukkan angka bulat lebih dari 0.'
  if (!e.price && !e.cost && Number(v.cost) > Number(v.price)) e.cost = 'Modal tidak boleh melebihi harga jual.'
  return e
}
export default function MenuPage() {
  return <Master resource="menus" noun="Menu" title="Menu" text="Atur harga jual dan modal. Perubahan berlaku untuk laporan yang disimpan berikutnya." fields={fields} validate={validate} searchKeys={['name', 'category']}
    blank={{ name: '', category: 'daging', price: '', cost: '', active: true }}
    renderCard={(m, _, edit) => { const [Icon, tone] = looks[m.category] ?? looks.daging; return (<>
      <div className={cn('relative flex h-24 items-center justify-between rounded-[18px] bg-gradient-to-br px-5', tone, !m.active && 'grayscale')}><span className="grid h-14 w-14 place-items-center rounded-full bg-white/80 text-forest shadow-card"><Icon size={27} /></span><Badge tone={m.active ? 'good' : 'off'}>{m.active ? 'Aktif' : 'Nonaktif'}</Badge></div>
      <h2 className="mt-4 text-lg font-extrabold leading-snug">{m.name}</h2><p className="text-xs capitalize text-soft">{m.category}</p>
      <p className="num mt-3 text-kpi text-forest">{rupiah(m.price)}</p>
      <div className="num mt-1 flex flex-wrap justify-between gap-1 text-xs font-semibold text-soft"><span>Modal {rupiah(m.cost)}</span><span>Margin {Math.round(((m.price - m.cost) / m.price) * 100)}%</span></div>
      <Button variant="soft" className="mt-4 w-full" onClick={edit} aria-label={`Ubah ${m.name}`}><Pencil size={16} />Ubah</Button>
    </>) }} />
}
