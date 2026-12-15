/** Pure business rules, kept out of components so they can be tested. */
export const summarize = (items) => items.reduce((a, i) => ({
  revenue: a.revenue + i.sold * i.price,
  waste: a.waste + i.leftover * i.cost,
  leftover: a.leftover + i.leftover,
  cooked: a.cooked + i.cooked,
  sold: a.sold + i.sold,
}), { revenue: 0, waste: 0, leftover: 0, cooked: 0, sold: 0 })

/** Recommendation from recent daily sales: average, bounded by the observed range. */
export function recommend(history) {
  if (!history.length) return null
  const sold = history.map((h) => h.sold)
  return {
    portions: Math.round(sold.reduce((a, b) => a + b, 0) / sold.length),
    min: Math.min(...sold), max: Math.max(...sold), samples: sold.length,
  }
}

const norm = (s) => s.toLowerCase().replace(/[^a-z]/g, '')
const KEYS = { cooked: 'masak', sold: '(?:laku|terjual)', leftover: 'sisa' }

/** Reads lines such as "Rendang: masak 40, laku 35, sisa 5". Unreadable values become ''. */
export function parseReport(text, menus) {
  const rows = [], skipped = []
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    if (!/(masak|laku|terjual|sisa)/i.test(line)) { skipped.push(line); continue }
    const label = line.split(/[:=]|\s(?=masak|laku|terjual|sisa)/i)[0].replace(/^[-*•\d.)\s]+/, '').trim()
    const key = norm(label)
    const hits = key ? menus.filter((m) => norm(m.name) === key) : []
    const partial = hits.length ? hits : key.length > 3 ? menus.filter((m) => norm(m.name).startsWith(key)) : []
    const row = { label, menuId: partial.length === 1 ? partial[0].id : '' }
    for (const [field, word] of Object.entries(KEYS)) {
      const m = line.match(new RegExp(`${word}\\s*[:=]?\\s*([^,;|\\s]+)`, 'i'))
      row[field] = m && /^\d+$/.test(m[1]) ? Number(m[1]) : ''
    }
    rows.push(row)
  }
  return { rows, skipped }
}

export function validateRows(rows) {
  const used = new Set()
  return rows.map((r) => {
    if (!r.menuId) return 'Pilih menu yang sesuai.'
    if (used.has(r.menuId)) return 'Menu ini sudah ada di baris lain.'
    used.add(r.menuId)
    if (['cooked', 'sold', 'leftover'].some((k) => r[k] === '')) return 'Lengkapi angka yang belum terbaca.'
    if (['cooked', 'sold', 'leftover'].some((k) => !Number.isInteger(r[k]) || r[k] < 0)) return 'Porsi harus bilangan bulat, minimal 0.'
    if (r.sold + r.leftover !== r.cooked) return `Laku + sisa harus sama dengan masak (${r.cooked}).`
    return null
  })
}

export function validateDraftItems(items) {
  return items.map((item) => {
    if (!item.menu_id) return 'Pilih menu yang sesuai.'
    if (item.dimasak === '' || item.sisa === '') return 'Lengkapi jumlah dimasak dan sisa.'
    if (![item.dimasak, item.sisa].every((n) => Number.isInteger(Number(n)) && Number(n) >= 0)) {
      return 'Jumlah porsi harus bilangan bulat, minimal 0.'
    }
    if (Number(item.sisa) > Number(item.dimasak)) return 'Sisa tidak boleh lebih besar dari jumlah dimasak.'
    if (item.jam_habis && !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.jam_habis)) return 'Isi jam habis dengan format waktu yang benar.'
    return null
  })
}

/**
 * Membagi deret harian menjadi interval 7 hari berurutan sejak hari pertama.
 * Interval terakhir yang kurang dari 7 hari berlabel "Sisa N hari". Interval tanpa laporan bernilai null (bukan 0).
 * Aturannya sama dengan weeklyBuckets di backend/src/services/logic.js.
 */
export function weeklyBuckets(series) {
  const out = []
  for (let i = 0; i < series.length; i += 7) {
    const chunk = series.slice(i, i + 7), has = chunk.filter((d) => d.reports > 0)
    const base = { label: chunk.length === 7 ? `Minggu ${out.length + 1}` : `Sisa ${chunk.length} hari`, from: chunk[0].date, to: chunk.at(-1).date, days: chunk.length, partial: chunk.length < 7, reportedDays: has.length, reports: has.reduce((a, d) => a + d.reports, 0) }
    out.push(has.length
      ? { ...base, ...has.reduce((a, d) => ({ revenue: a.revenue + d.revenue, waste: a.waste + d.waste, leftover: a.leftover + d.leftover, cooked: a.cooked + d.cooked, sold: a.sold + d.sold }), { revenue: 0, waste: 0, leftover: 0, cooked: 0, sold: 0 }) }
      : { ...base, revenue: null, waste: null, leftover: null, cooked: null, sold: null })
  }
  return out
}
