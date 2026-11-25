import { NavLink, Outlet, useNavigate } from 'react-router-dom'

const daftar = [
  {
    ke: '/',
    nama: 'Beranda',
    icon: <path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  },
  {
    ke: '/grafik',
    nama: 'Grafik',
    icon: <path d="M5 20v-8M12 20V5M19 20v-5" />,
  },
  {
    ke: '/rencana',
    nama: 'Rencana',
    icon: <path d="M4 6h16v14H4zM4 10h16M9 3v4M15 3v4" />,
  },
  {
    ke: '/tempel',
    nama: 'Tempel',
    icon: <path d="M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h6" />,
  },
  {
    ke: '/menu',
    nama: 'Menu',
    icon: <path d="M5 7h14M5 12h14M5 17h14" />,
  },
]

function Tautan({ ke, nama, icon, desktop = false }) {
  return (
    <NavLink
      to={ke}
      end={ke === '/'}
      className={({ isActive }) =>
        desktop
          ? `flex min-h-11 items-center gap-3 rounded-lg px-3 text-base no-underline transition-colors ${
              isActive
                ? 'bg-[#2F6F5E] font-bold text-white'
                : 'font-medium text-[#5B6B65] hover:bg-[#F4F6F3] hover:text-[#22302B]'
            }`
          : `flex flex-1 flex-col items-center justify-center gap-0.5 text-base tracking-tight no-underline ${
              isActive
                ? 'font-bold text-[#2F6F5E] shadow-[inset_0_3px_#2F6F5E]'
                : 'font-medium text-[#5B6B65]'
            }`
      }
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="h-[22px] w-[22px] shrink-0 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
      >
        {icon}
      </svg>
      <span>{nama}</span>
    </NavLink>
  )
}

export default function Layout() {
  const nav = useNavigate()

  function logout() {
    localStorage.removeItem('token')
    nav('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-[#F4F6F3] text-base text-[#22302B]">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#DDD8CE] bg-[#FFFFFF] px-5">
        <span className="text-xl font-bold tracking-tight text-[#2F6F5E]">
          Siap<span className="font-medium text-[#22302B]">Masak</span>
        </span>
        <div className="flex items-center gap-3">
          <span className="text-base text-[#5B6B65]">Pemilik</span>
          <button
            type="button"
            onClick={logout}
            className="min-h-9 rounded-lg border border-[#B4443A] bg-[#FFFFFF] px-3 text-sm font-semibold text-[#B4443A]"
          >
            Keluar
          </button>
        </div>
      </header>

      <aside className="fixed bottom-0 left-0 top-14 z-10 hidden w-48 flex-col justify-between border-r border-[#DDD8CE] bg-[#FFFFFF] p-3 md:flex">
        <div className="flex flex-col gap-3">
          {daftar.map((d) => (
            <Tautan key={d.ke} {...d} desktop />
          ))}
        </div>
        <button
          type="button"
          onClick={logout}
          className="min-h-11 w-full rounded-lg border border-[#B4443A] bg-[#FFFFFF] px-3 text-base font-semibold text-[#B4443A]"
        >
          Keluar
        </button>
      </aside>

      <main className="mx-auto w-full max-w-[360px] px-5 pb-24 pt-5 md:ml-48 md:max-w-[768px] md:pb-8">
        <Outlet />
      </main>

      <nav
        aria-label="Menu utama"
        className="fixed inset-x-0 bottom-0 z-20 flex h-[72px] border-t border-[#DDD8CE] bg-[#FFFFFF] md:hidden"
      >
        {daftar.map((d) => (
          <Tautan key={d.ke} {...d} />
        ))}
      </nav>
    </div>
  )
}