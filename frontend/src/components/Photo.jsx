/**
 * Foto fotografi asli (Unsplash License) untuk seluruh halaman selain Login.
 * Setiap foto dimuat lazy, responsif lewat srcSet, dan jika gagal dimuat
 * elemen disembunyikan sehingga latar gradien kartu tetap tampil (tidak ada broken image).
 */
import { useState } from 'react'
import { cn } from '@/lib/utils'

const u = (id) => `https://images.unsplash.com/photo-${id}`

// Kredit fotografer dicatat agar atribusi mudah dilacak.
export const PHOTOS = {
  hero: { id: '1539755530862-00f623c00f52', by: 'Haryo Setyadi', pos: '50% 55%' },       // hidangan Indonesia di meja
  bowl: { id: '1680169590313-9a14f3cd8148', by: 'Aldino Hartan Putra', pos: '50% 50%' }, // mangkuk lauk di meja kayu
  bowlBoard: { id: '1681378128359-a5c2492a3535', by: 'ikhsan baihaqi', pos: '50% 50%' }, // semangkuk hidangan di talenan
  ingredients: { id: '1758738880738-8f662ac47e4f', by: 'Aalo Lens', pos: '50% 50%' },    // jahe, bawang, cabai (bumbu dapur)
  pots: { id: '1588416820614-f8d6ac6cea56', by: 'Francisco Suarez', pos: '50% 50%' },    // panci di kompor dapur
  plating: { id: '1687369595840-e96a912586f1', by: 'Gastro Editorial', pos: '50% 50%' }, // menata hidangan di piring
  restaurant: { id: '1667388969250-1c7220bf3f37', by: 'Glenov Brankovic', pos: '50% 60%' }, // ruang makan restoran
  table: { id: '1762806883627-4bcbfad98a2c', by: 'Roman', pos: '50% 55%' },             // meja restoran, lampu hangat
  kitchen: { id: '1622021142947-da7dedc7c39a', by: 'Pylyp Sukhenko', pos: '50% 45%' },   // chef di dapur restoran
}

export default function Photo({ name, className, sizes = '(min-width:1024px) 40vw, 80vw', alt = '' }) {
  const [failed, setFailed] = useState(false)
  const p = PHOTOS[name]
  if (!p || failed) return null
  const q = (w) => `${u(p.id)}?auto=format&fit=crop&q=70&w=${w}`
  return (
    <img
      src={q(800)}
      srcSet={`${q(480)} 480w, ${q(800)} 800w, ${q(1200)} 1200w`}
      sizes={sizes}
      alt={alt}
      aria-hidden={alt ? undefined : 'true'}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      draggable="false"
      onError={() => setFailed(true)}
      style={{ objectPosition: p.pos }}
      className={cn('h-full w-full object-cover', className)}
    />
  )
}

/** Foto bulat/bingkai untuk keadaan kosong (empty state). */
export function PhotoFrame({ name, className, imgClassName }) {
  return <div className={cn('mx-auto overflow-hidden rounded-[22px] bg-sage/40 shadow-card ring-4 ring-white', className)}><Photo name={name} className={imgClassName} sizes="160px" /></div>
}
