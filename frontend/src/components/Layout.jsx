import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, ChefHat, ClipboardPaste, CookingPot, Database, Home, LogOut, Salad, Store, UserCog, Users } from 'lucide-react'
import { sessionStore, useMock } from '@/api/client'
import { ConfirmModal } from '@/components/ui/confirm'
import { cn } from '@/lib/utils'

const nav = [
  ['/', 'Beranda', Home], ['/rincian-cabang', 'Rincian Cabang', Store], ['/grafik', 'Grafik', BarChart3], ['/rencana', 'Rencana', ChefHat],
  ['/tempel', 'Tempel', ClipboardPaste], ['/data-master/menu', 'Data Master', Database, '/data-master'],
]
const branchNav = [
  ['/', 'Beranda', Home], ['/rincian-cabang', 'Laporan Cabang', Store],
  ['/menu-cabang', 'Menu Cabang', Salad], ['/tempel', 'Input Laporan', ClipboardPaste],
]
export const Logo = ({ className }) => (
  <div className={cn('flex items-center gap-2.5', className)}>
    <span className="grid h-10 w-10 place-items-center rounded-2xl bg-forest text-white shadow-card"><CookingPot size={20} /></span>
    <span className="text-lg font-extrabold tracking-tight text-forest">SiapMasak</span>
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
  const [askLogout, setAskLogout] = useState(false)
  // Sesi hanya berakhir setelah pengguna menekan "Ya, Keluar" di modal konfirmasi.
  const logout = () => { sessionStore.set(null); setAskLogout(false); go('/login', { replace: true }) }
  const isActive = (to, base) => base ? pathname.startsWith(base) : to === '/' ? pathname === '/' || pathname.startsWith('/cabang/') : pathname === to
  return (
    <div className="min-h-dvh lg:pl-72">
      <aside className="fixed inset-y-4 left-4 hidden w-64 flex-col rounded-hero bg-white p-5 shadow-card lg:flex">
        <Logo />
        <nav aria-label="Navigasi utama" className="mt-8 grid gap-1.5">
          {visibleNav.map(([to, label, Icon, base]) => (
            <NavLink key={to} to={to} className={cn('flex h-12 items-center gap-3 rounded-full px-4 text-sm font-bold transition', isActive(to, base) ? 'bg-forest text-white shadow-card' : 'text-soft hover:bg-sage hover:text-forest')}><Icon size={19} />{label}</NavLink>
          ))}
        </nav>
        <div className="mt-auto rounded-card bg-sage p-4">
          <p className="text-sm font-extrabold">{user?.name}</p><p className="text-xs text-soft">{user?.role}</p>
          <NavLink to="/akun" className="mt-3 flex h-8 items-center gap-2 text-sm font-bold text-forest"><UserCog size={16} />Akun</NavLink>
          <button onClick={() => setAskLogout(true)} className="mt-3 flex h-11 items-center gap-2 text-sm font-bold text-forest"><LogOut size={16} />Keluar</button>
        </div>
      </aside>
      <header className="flex items-center justify-between px-4 pt-4 lg:hidden">
        <Logo />
        <NavLink to="/akun" aria-label="Pengaturan akun" className="ml-auto mr-2 grid h-11 w-11 place-items-center rounded-full bg-white text-forest shadow-card"><UserCog size={18} /></NavLink>
        <button onClick={() => setAskLogout(true)} aria-label="Keluar" className="grid h-11 w-11 place-items-center rounded-full bg-white text-forest shadow-card"><LogOut size={18} /></button>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-32 pt-5 md:px-8 lg:pb-12 lg:pt-8">
        <Outlet />
        {useMock && <p className="mt-8 text-center text-xs text-soft">Mode demo: data hanya tersimpan di browser ini.</p>}
      </main>
      <nav aria-label="Navigasi bawah" className={cn('fixed inset-x-3 bottom-[max(.75rem,env(safe-area-inset-bottom))] z-30 mx-auto grid max-w-md rounded-[28px] border border-white bg-white/85 p-1.5 shadow-float backdrop-blur-xl lg:hidden', visibleNav.length > 6 ? 'grid-cols-7' : visibleNav.length === 4 ? 'grid-cols-4' : 'grid-cols-6')}>
        {visibleNav.map(([to, label, Icon, base]) => { const on = isActive(to, base); return (
          <NavLink key={to} to={to} className="flex min-w-0 flex-col items-center gap-0.5 py-1">
            <span className={cn('grid h-9 w-12 place-items-center rounded-full transition-all duration-200', on ? 'bg-forest text-white shadow-card' : 'text-soft')}><Icon size={19} /></span>
            <span className={cn('whitespace-nowrap text-[10px] font-bold', on ? 'text-forest' : 'text-soft')}>{label}</span>
          </NavLink>) })}
      </nav>
      <ConfirmModal open={askLogout} onClose={() => setAskLogout(false)} title="Keluar dari SiapMasak?" description="Apakah Anda yakin ingin mengakhiri sesi dan keluar dari akun Anda?" cancelLabel="Batal" confirmLabel="Ya, Keluar" onConfirm={logout} />
    </div>
  )
}
