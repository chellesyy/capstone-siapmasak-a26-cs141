import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, ChefHat, ClipboardPaste, Database, Home, Inbox, LogOut, PanelLeftClose, PanelLeftOpen, Salad, Store, UserCog, Users, X } from 'lucide-react'
import BrandMark from '@/components/BrandMark'
import { sessionStore, useMock } from '@/api/client'
import ReportChat from '@/components/ReportChat'
import { ConfirmModal } from '@/components/ui/confirm'
import { dateLabel, isoDate } from '@/lib/format'
import { cn } from '@/lib/utils'

const nav = [
  ['/beranda', 'Beranda', Home], ['/rincian-cabang', 'Rincian Cabang', Store], ['/grafik', 'Grafik', BarChart3], ['/rencana', 'Rencana', ChefHat],
  ['/tempel', 'Tempel', ClipboardPaste], ['/data-master/menu', 'Data Master', Database, '/data-master'],
  ['/operasional', 'Operasional', Inbox],
]
const branchNav = [
  ['/beranda', 'Beranda', Home], ['/rincian-cabang', 'Laporan Cabang', Store],
  ['/menu-cabang', 'Menu Cabang', Salad], ['/tempel', 'Input Laporan', ClipboardPaste],
  ['/rencana', 'Rencana Masak', ChefHat],
]
export const Logo = ({ className, compact = false }) => (
  <div className={cn('flex items-center gap-2.5', className)}>
    <BrandMark alt={compact ? 'SiapMasak' : ''} />
    {!compact && <span className="text-base font-extrabold tracking-tight text-forest sm:text-lg">SiapMasak</span>}
  </div>
)
export default function Layout() {
  const { pathname } = useLocation()
  const go = useNavigate()
  const user = sessionStore.get()?.user
  const owner = user?.role === 'pemilik'
  const visibleNav = owner
    ? [...nav, ['/manajemen-akun', 'Kelola Akun', Users]]
    : branchNav
  const [sidebarOpen, setSidebarOpen] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches)
  const [askLogout, setAskLogout] = useState(false)
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)')
    const sync = () => setSidebarOpen(desktop.matches)
    desktop.addEventListener('change', sync)
    return () => desktop.removeEventListener('change', sync)
  }, [])
  useEffect(() => {
    if (!window.matchMedia('(min-width: 1024px)').matches) setSidebarOpen(false)
  }, [pathname])
  // Sesi hanya berakhir setelah pengguna menekan "Ya, Keluar" di modal konfirmasi.
  const logout = () => { sessionStore.set(null); setAskLogout(false); go('/', { replace: true }) }
  const isActive = (to, base) => pathname === to || (base && pathname.startsWith(base)) || (to === '/beranda' && pathname.startsWith('/cabang/'))
  return (
    <div className={cn('min-h-dvh transition-[padding] duration-200', sidebarOpen ? 'lg:pl-72' : 'lg:pl-24')}>
      {sidebarOpen && <button type="button" aria-label="Tutup navigasi" onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-40 bg-ink/30 lg:hidden" />}
      <aside className={cn(
        'fixed inset-y-3 left-3 z-50 flex w-[min(18rem,calc(100vw-1.5rem))] flex-col overflow-y-auto overscroll-contain rounded-hero bg-white p-4 shadow-card transition-[transform,width] duration-200 sm:p-5 lg:inset-y-4 lg:left-4',
        sidebarOpen ? 'translate-x-0 lg:w-64' : '-translate-x-[calc(100%+1rem)] lg:translate-x-0 lg:w-20',
      )}>
        <div className={cn('flex items-center', sidebarOpen ? 'justify-between' : 'flex-col justify-center gap-2')}>
          <Logo compact={!sidebarOpen} />
          <button type="button" aria-label={sidebarOpen ? 'Ciutkan sidebar' : 'Buka sidebar'} title={sidebarOpen ? 'Ciutkan sidebar' : 'Buka sidebar'} onClick={() => setSidebarOpen((open) => !open)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-soft hover:bg-sage hover:text-forest">
            {sidebarOpen ? <><PanelLeftClose className="hidden lg:block" size={19} /><X className="lg:hidden" size={19} /></> : <PanelLeftOpen size={19} />}
          </button>
        </div>
        {sidebarOpen && <time className="mt-2 text-sm font-semibold text-soft lg:text-base">{dateLabel(isoDate(), { weekday: 'short', day: 'numeric', month: 'short' })}</time>}
        <nav aria-label="Navigasi utama" className="mt-8 grid gap-1.5">
          {visibleNav.map(([to, label, Icon, base]) => (
            <NavLink key={to} to={to} aria-label={label} title={sidebarOpen ? undefined : label} onClick={() => { if (!window.matchMedia('(min-width: 1024px)').matches) setSidebarOpen(false) }} className={cn('flex h-12 items-center rounded-full text-xs font-bold transition lg:text-sm', sidebarOpen ? 'gap-3 px-4' : 'justify-center px-2', isActive(to, base) ? 'bg-forest text-white shadow-card' : 'text-soft hover:bg-sage hover:text-forest')}><Icon size={19} />{sidebarOpen && label}</NavLink>
          ))}
        </nav>
        {sidebarOpen ? <div className="mt-auto rounded-card bg-sage p-4">
          <p className="text-xs font-extrabold lg:text-sm">{user?.name}</p><p className="text-[11px] text-soft lg:text-xs">{user?.role}</p>
          <NavLink to="/akun" className="mt-3 flex h-8 items-center gap-2 text-xs font-bold text-forest lg:text-sm"><UserCog size={16} />Akun</NavLink>
          <button onClick={() => setAskLogout(true)} className="mt-3 flex h-11 items-center gap-2 text-xs font-bold text-forest lg:text-sm"><LogOut size={16} />Keluar</button>
        </div> : <div className="mt-auto grid gap-2 lg:grid">
          <NavLink to="/akun" aria-label="Akun" title="Akun" className="grid h-11 place-items-center rounded-full text-forest hover:bg-sage"><UserCog size={18} /></NavLink>
          <button onClick={() => setAskLogout(true)} aria-label="Keluar" title="Keluar" className="grid h-11 place-items-center rounded-full text-forest hover:bg-sage"><LogOut size={18} /></button>
        </div>}
      </aside>
      <header className="flex items-center gap-3 px-4 pt-4 lg:hidden">
        <button type="button" aria-label="Buka navigasi" onClick={() => setSidebarOpen(true)} className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-soft hover:bg-sage hover:text-forest"><PanelLeftOpen size={19} /></button>
        <Logo className="shrink-0" />
        <time className="ml-auto text-base font-bold text-soft">{dateLabel(isoDate(), { day: 'numeric', month: 'short' })}</time>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-8 pt-4 sm:pb-10 sm:pt-5 md:px-8 lg:pb-12 lg:pt-8">
        <Outlet />
        {useMock && <p className="mt-8 text-center text-xs text-soft">Mode demo: data hanya tersimpan di browser ini.</p>}
      </main>
      <ReportChat key={user?.id} user={user} />
      <ConfirmModal open={askLogout} onClose={() => setAskLogout(false)} title="Keluar dari SiapMasak?" description="Apakah Anda yakin ingin mengakhiri sesi dan keluar dari akun Anda?" cancelLabel="Batal" confirmLabel="Ya, Keluar" onConfirm={logout} />
    </div>
  )
}
