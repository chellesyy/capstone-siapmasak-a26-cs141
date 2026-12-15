import { Salad } from 'lucide-react'
import { api } from '@/api'
import { EmptyState, Loadable, PageHeader, useApi } from '@/components/common'

export default function MenuCabang() {
  const state = useApi(() => api.list('menus'), [])
  return <>
    <PageHeader title="Menu Cabang" text="Daftar nama menu yang ditetapkan untuk cabang Anda." />
    <Loadable state={state}>
      {(menus) => {
        const activeMenus = menus.filter((menu) => menu.active)
        return activeMenus.length
          ? <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activeMenus.map((menu) => <li key={menu.id} className="card flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sage text-forest"><Salad size={21} /></span>
              <span className="font-extrabold">{menu.name}</span>
            </li>)}
          </ul>
          : <EmptyState title="Belum ada menu untuk cabang ini" text="Hubungi pemilik agar menu cabang Anda ditetapkan." />
      }}
    </Loadable>
  </>
}
