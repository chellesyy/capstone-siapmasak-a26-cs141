import { Beef, Drumstick, Egg, Fish, Salad } from 'lucide-react'

/** Satu-satunya daftar kategori menu di frontend. Harus sama dengan CATEGORIES di backend/src/services/logic.js. */
export const CATEGORIES = {
  daging: { label: 'Daging', Icon: Beef, tone: 'from-peach to-blush', solid: 'bg-peach' },
  ayam: { label: 'Ayam', Icon: Drumstick, tone: 'from-butter to-peach', solid: 'bg-butter' },
  ikan: { label: 'Ikan', Icon: Fish, tone: 'from-sky to-mint', solid: 'bg-sky' },
  telur: { label: 'Telur', Icon: Egg, tone: 'from-lavender to-sky', solid: 'bg-lavender' },
  sayuran: { label: 'Sayuran', Icon: Salad, tone: 'from-mint to-sage', solid: 'bg-mint' },
}
export const categoryOf = (key) => CATEGORIES[key] ?? CATEGORIES.daging
export const categoryLabel = (key) => CATEGORIES[key]?.label ?? (key ? key[0].toUpperCase() + key.slice(1) : '')
