import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, Store } from 'lucide-react'
import { Button } from './ui/button'
import { cn } from '@/lib/utils'

/**
 * Memuat data dan mengabaikan respons yang datang setelah input berubah.
 * Ganti input (cabang, periode, dll.) -> loading penuh (skeleton). reload() -> data lama tetap tampil, diperbarui diam-diam.
 */
export function useApi(fn, deps) {
  const [state, set] = useState({ loading: true })
  const [n, setN] = useState(0)
  const prev = useRef({ key: JSON.stringify(deps), n: 0 })
  useEffect(() => {
    let live = true
    const key = JSON.stringify(deps)
    const refreshOnly = prev.current.key === key && prev.current.n !== n
    prev.current = { key, n }
    if (!refreshOnly) set({ loading: true })
    fn().then((data) => live && set({ data }), (e) => live && set({ error: e.response?.data?.message || 'Gagal memuat data.' }))
    return () => { live = false }
  }, [...deps, n]) // eslint-disable-line
  return { ...state, reload: useCallback(() => setN((x) => x + 1), []) }
}

/** Blok placeholder. Ukurannya diatur lewat className supaya sama dengan komponen aslinya (tanpa layout shift). */
export const Sk = ({ className, style }) => <div aria-hidden="true" style={style} className={cn('skeleton', className)} />
export const SkeletonWrap = ({ children, className }) => <div role="status" aria-busy="true" aria-label="Memuat" className={className}>{children}</div>

export function ErrorState({ message, onRetry }) {
  return <div role="alert" className="card flex flex-col items-center gap-3 py-10 text-center"><AlertCircle className="text-coral" /><p className="font-semibold">{message}</p>{onRetry && <Button variant="soft" onClick={onRetry}>Coba lagi</Button>}</div>
}

/** skeleton: elemen yang meniru bentuk konten asli. Tanpa skeleton dipakai placeholder umum. */
export function Loadable({ state, children, skeleton, className = 'h-72' }) {
  if (state.error) return <ErrorState message={state.error} onRetry={state.reload} />
  if (state.loading || !state.data) return skeleton ?? <SkeletonWrap className="grid gap-4"><Sk className={className} /><Sk className="h-32" /></SkeletonWrap>
  return <div className="rise">{children(state.data)}</div>
}

/** Keadaan kosong seragam: visual, judul, keterangan, dan aksi opsional. */
export const EmptyState = ({ visual, title, text, children, className }) => (
  <div className={cn('card flex flex-col items-center px-6 py-10 text-center', className)}>
    {visual}
    <p className="mt-4 text-lg font-extrabold">{title}</p>
    {text && <p className="mx-auto mt-1.5 max-w-sm text-sm text-soft">{text}</p>}
    {children && <div className="mt-5">{children}</div>}
  </div>
)

export const PageHeader = ({ title, text, children }) => (
  <div className="mb-4 flex flex-wrap items-end justify-between gap-3 sm:mb-6 sm:gap-4">
    <div><h1 className="text-title">{title}</h1><p className="mt-1.5 max-w-xl text-sm text-soft">{text}</p></div>
    {children}
  </div>
)
export const Segmented = ({ label, value, onChange, options }) => (
  <div role="group" aria-label={label} className="inline-flex flex-wrap rounded-full bg-sage p-1">
    {options.map(([v, t]) => <button type="button" key={v} aria-pressed={value === v} onClick={() => onChange(v)} className={cn('h-11 rounded-full px-4 text-sm font-bold transition sm:px-5 sm:text-base', value === v ? 'bg-forest text-white shadow-card' : 'text-soft hover:text-forest')}>{t}</button>)}
  </div>
)
export const BranchChips = ({ branches, value, onChange, all }) => (
  <div role="group" aria-label="Pilih cabang" className="flex flex-wrap gap-2">
    {[...(all ? [{ id: '', name: 'Semua cabang' }] : []), ...branches].map((b) => (
      <button type="button" key={b.id} aria-pressed={value === b.id} onClick={() => onChange(b.id)} className={cn('flex h-11 items-center gap-2 rounded-full px-3 text-sm font-bold transition sm:px-4 sm:text-base', value === b.id ? 'bg-forest text-white shadow-card' : 'bg-white text-soft shadow-card hover:text-forest')}>
        <Store size={15} />{b.name.replace('Cabang ', '')}
      </button>
    ))}
  </div>
)
const tones = { good: 'bg-mint text-forest', warn: 'bg-butter text-amber', bad: 'bg-coral-soft text-[#9E3424]', off: 'bg-black/5 text-soft' }
export const Badge = ({ tone = 'good', children }) => <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold', tones[tone])}><i className="h-1.5 w-1.5 rounded-full bg-current" />{children}</span>
