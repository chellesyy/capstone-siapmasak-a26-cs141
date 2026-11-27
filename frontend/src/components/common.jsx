import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Store } from 'lucide-react'
import { Button } from './ui/button'
import { cn } from '@/lib/utils'

/** Loads data and ignores responses that arrive after the inputs changed. */
export function useApi(fn, deps) {
  const [state, set] = useState({ loading: true })
  const [n, setN] = useState(0)
  useEffect(() => {
    let live = true
    set({ loading: true })
    fn().then((data) => live && set({ data }), (e) => live && set({ error: e.response?.data?.message || 'Gagal memuat data.' }))
    return () => { live = false }
  }, [...deps, n]) // eslint-disable-line
  return { ...state, reload: useCallback(() => setN((x) => x + 1), []) }
}
export function Loadable({ state, children, className = 'h-72' }) {
  if (state.error) return <div role="alert" className="card flex flex-col items-center gap-3 text-center"><AlertCircle className="text-coral" /><p className="font-semibold">{state.error}</p><Button variant="soft" onClick={state.reload}>Coba lagi</Button></div>
  if (state.loading || !state.data) return <div aria-label="Memuat" className="grid gap-4"><div className={cn('skeleton', className)} /><div className="skeleton h-32" /></div>
  return <div className="rise">{children(state.data)}</div>
}
export const PageHeader = ({ title, text, children }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div><h1 className="text-title">{title}</h1><p className="mt-1.5 max-w-xl text-sm text-soft">{text}</p></div>
    {children}
  </div>
)
export const Segmented = ({ label, value, onChange, options }) => (
  <div role="group" aria-label={label} className="inline-flex rounded-full bg-sage p-1">
    {options.map(([v, t]) => <button type="button" key={v} aria-pressed={value === v} onClick={() => onChange(v)} className={cn('h-11 rounded-full px-5 text-sm font-bold transition', value === v ? 'bg-forest text-white shadow-card' : 'text-soft hover:text-forest')}>{t}</button>)}
  </div>
)
export const BranchChips = ({ branches, value, onChange, all }) => (
  <div role="group" aria-label="Pilih cabang" className="flex flex-wrap gap-2">
    {[...(all ? [{ id: '', name: 'Semua cabang' }] : []), ...branches].map((b) => (
      <button type="button" key={b.id} aria-pressed={value === b.id} onClick={() => onChange(b.id)} className={cn('flex h-11 items-center gap-2 rounded-full px-4 text-sm font-bold transition', value === b.id ? 'bg-forest text-white shadow-card' : 'bg-white text-soft shadow-card hover:text-forest')}>
        <Store size={15} />{b.name.replace('Cabang ', '')}
      </button>
    ))}
  </div>
)
const tones = { good: 'bg-mint text-forest', warn: 'bg-butter text-amber', bad: 'bg-coral-soft text-[#9E3424]', off: 'bg-black/5 text-soft' }
export const Badge = ({ tone = 'good', children }) => <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold', tones[tone])}><i className="h-1.5 w-1.5 rounded-full bg-current" />{children}</span>
