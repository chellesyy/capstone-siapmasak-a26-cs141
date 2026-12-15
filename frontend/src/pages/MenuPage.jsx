import { Pencil, Power, Salad, Trash2 } from 'lucide-react'
import { api } from '@/api'
import Master from '@/components/Master'
import { Badge, ErrorState, PageHeader, useApi } from '@/components/common'
import { CardGridSkeleton } from '@/components/skeletons'
import { Button } from '@/components/ui/button'
import { CATEGORIES, categoryLabel, categoryOf } from '@/lib/categories'
import { rupiah } from '@/lib/format'
import { assetUrl } from '@/lib/assets'
import { cn } from '@/lib/utils'

const fields = [{ key: 'name', label: 'Nama menu' }, { key: 'category', label: 'Kategori', options: Object.entries(CATEGORIES).map(([value, c]) => ({ value, label: c.label })) }, { key: 'price', label: 'Harga jual per porsi (Rp)', type: 'number' }, { key: 'cost', label: 'Modal per porsi (Rp)', type: 'number' }, { key: 'canResell', label: 'Boleh dijual besok?', type: 'boolean', options: [{ value: true, label: 'Ya' }, { value: false, label: 'Tidak' }] }]
function validate(v, list) {
  const e = {}
  if (!v.name) e.name = 'Nama menu wajib diisi.'
  else if (list.some((x) => x.id !== v.id && x.name.toLowerCase() === v.name.toLowerCase())) e.name = 'Nama menu sudah dipakai.'
  if (!Array.isArray(v.branchIds) || v.branchIds.length === 0) e.branchIds = 'Pilih setidaknya satu cabang.'
  for (const k of ['price', 'cost']) if (!(Number.isInteger(Number(v[k])) && Number(v[k]) > 0)) e[k] = 'Masukkan angka bulat lebih dari 0.'
  if (!e.price && !e.cost && Number(v.cost) > Number(v.price)) e.cost = 'Modal tidak boleh melebihi harga jual.'
  return e
}
export default function MenuPage() {
  const branchState = useApi(() => api.list('branches'), [])
  if (branchState.error) return <><PageHeader title="Menu" text="Atur menu dan tentukan cabang yang menyediakannya." /><ErrorState message={branchState.error} onRetry={branchState.reload} /></>
  if (branchState.loading || !branchState.data) return <><PageHeader title="Menu" text="Atur menu dan tentukan cabang yang menyediakannya." /><CardGridSkeleton media="h-24" lines={2} /></>
  const branches = branchState.data
  const menuFields = [...fields, {
    key: 'branchIds',
    label: 'Cabang yang menyediakan menu',
    hint: 'Tahan Ctrl (Windows) atau Command (Mac) untuk memilih beberapa cabang.',
    multiple: true,
    options: branches.map((branch) => ({ value: String(branch.id), label: `${branch.name}${branch.active ? '' : ' (nonaktif)'}` })),
  }]
  return <Master withImage resource="menus" noun="Menu" title="Menu" text="Atur harga, modal, dan cabang yang menyediakan setiap menu." fields={menuFields} validate={validate} searchKeys={['name', 'category']}
    blank={{ name: '', category: 'daging', price: '', cost: '', canResell: false, active: true, branchIds: [] }}
    skeleton={<CardGridSkeleton media="h-24" lines={2} />}
    emptyOff={{ title: 'Tidak ada menu yang dinonaktifkan', text: 'Semua menu sedang dijual. Menu yang dinonaktifkan akan muncul di sini dan bisa diaktifkan kembali atau dihapus permanen.', visual: <div className="mx-auto grid h-32 w-52 place-items-center rounded-[22px] bg-sage text-muted shadow-card ring-4 ring-white"><Salad size={44} strokeWidth={1.5} aria-hidden="true" /></div> }}
    onDelete={(r) => r.mode === 'archived' ? `${r.name} dihapus dari daftar menu. Laporan lama yang memakai menu ini tetap utuh.` : `${r.name} dihapus permanen.`}
    renderCard={(m, _, { edit, activate, askDelete, busy }) => { const cat = categoryOf(m.category), Icon = cat.Icon; return (<>
      <div className={cn('relative flex h-36 items-end justify-between overflow-hidden rounded-[18px] bg-gradient-to-br p-4', cat.tone)}>
        {m.imageUrl && <img src={assetUrl(m.imageUrl)} alt={m.name} loading="lazy" className={cn('absolute inset-0 h-full w-full object-cover', !m.active && 'grayscale')} />}
        <span className={cn('relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-white shadow-card ring-2 ring-white', !m.active && 'grayscale')}><Icon size={27} className="m-auto h-full text-forest" /></span><span className="relative self-start"><Badge tone={m.active ? 'good' : 'off'}>{m.active ? 'Aktif' : 'Nonaktif'}</Badge></span></div>
      <h2 className="mt-4 text-lg font-extrabold leading-snug">{m.name}</h2><p className="text-xs text-soft">{categoryLabel(m.category)}</p>
      <p className="mt-2 text-xs text-soft">Cabang: {branches.filter((branch) => (m.branchIds || []).includes(String(branch.id))).map((branch) => branch.name).join(', ') || 'Belum ditetapkan'}</p>
      <p className="num mt-3 text-kpi text-forest">{rupiah(m.price)}</p>
      <div className="num mt-1 flex flex-wrap justify-between gap-1 text-xs font-semibold text-soft"><span>Modal {rupiah(m.cost)}</span><span>Margin {Math.round(((m.price - m.cost) / m.price) * 100)}%</span></div>
      <p className="mt-2 text-base text-soft">Boleh dijual besok: <strong className="text-forest">{m.canResell ? 'Ya' : 'Tidak'}</strong></p>
      {m.active
        ? <Button variant="soft" className="mt-4 w-full" onClick={edit} aria-label={`Ubah ${m.name}`}><Pencil size={16} />Ubah</Button>
        : <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <Button className="w-full" disabled={busy} onClick={activate} aria-label={`Aktifkan kembali ${m.name}`}><Power size={16} />{busy ? 'Memproses…' : 'Aktifkan'}</Button>
          <Button variant="outlineDanger" className="w-full" onClick={askDelete} aria-label={`Hapus permanen ${m.name}`}><Trash2 size={16} />Hapus</Button>
          <Button variant="ghost" className="w-full sm:col-span-2" onClick={edit} aria-label={`Ubah ${m.name}`}><Pencil size={16} />Ubah</Button>
        </div>}
    </>) }} />
}
