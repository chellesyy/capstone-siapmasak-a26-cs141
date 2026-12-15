const idr = new Intl.NumberFormat('id-ID')

/** Rupiah penuh, selalu locale id-ID: Rp5.200, Rp1.250.000. Nilai kosong ditampilkan "—", bukan Rp0. */
export const rupiah = (n) => (n == null || Number.isNaN(Number(n)) ? '—' : `${n < 0 ? '-' : ''}Rp${idr.format(Math.abs(Math.round(n)))}`)
/** Rupiah dengan sen untuk nilai kecil: Rp5,20. */
export const rupiahExact = (n, digits = 2) => (n == null || Number.isNaN(Number(n)) ? '—' : `Rp${Number(n).toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`)
/** Singkatan khusus sumbu grafik yang sempit. Bagian lain aplikasi memakai rupiah(). */
export const short = (n) => n >= 1e6 ? `Rp${(n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt` : n >= 1e3 ? `Rp${Math.round(n / 1e3)} rb` : `Rp${n}`
export const number = (n) => (n == null || Number.isNaN(Number(n)) ? '—' : idr.format(n))
/** ratio 0.052 -> "5,2%" */
export const percent = (ratio, digits = 1) => (ratio == null || !Number.isFinite(ratio) ? '—' : `${(ratio * 100).toLocaleString('id-ID', { maximumFractionDigits: digits })}%`)
export const isoDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(d)
export const addDays = (iso, n) => {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const dateLabel = (iso, o = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) => new Date(iso + 'T12:00:00').toLocaleDateString('id-ID', o)
/** "8–14 Nov", "28 Nov–4 Des", atau "8 Nov" bila satu hari. */
export function rangeLabel(from, to) {
  const f = new Date(from + 'T12:00:00'), t = new Date(to + 'T12:00:00')
  const mon = (d) => d.toLocaleDateString('id-ID', { month: 'short' })
  if (from === to) return `${f.getDate()} ${mon(f)}`
  if (f.getMonth() === t.getMonth() && f.getFullYear() === t.getFullYear()) return `${f.getDate()}–${t.getDate()} ${mon(t)}`
  return `${f.getDate()} ${mon(f)}–${t.getDate()} ${mon(t)}`
}
export const greeting = (h = new Date().getHours()) => `Selamat ${h < 11 ? 'pagi' : h < 15 ? 'siang' : h < 19 ? 'sore' : 'malam'}`
