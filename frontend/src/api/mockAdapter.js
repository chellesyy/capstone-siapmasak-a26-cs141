import { AxiosError } from 'axios'
import user from '../mocks/user.json'
import menuSeed from '../mocks/menus.json'
import branchSeed from '../mocks/branches.json'
import reportSeed from '../mocks/reports.json'
import { addDays, isoDate } from '../lib/format'
import { recommend, summarize, weeklyBuckets } from '../lib/logic'
import { CATEGORIES } from '../lib/categories'
import { checkImage } from '../lib/assets'

// Database demo, disimpan di localStorage agar bertahan setelah refresh. Mode demo saja; mode produksi memakai backend + PostgreSQL.
let db
const KEY = 'sm.mockdb'
const seed = () => ({
  account: { email: user.email, name: user.name, role: 'pemilik', pass: null },
  accounts: [],
  menus: structuredClone(menuSeed),
  branches: structuredClone(branchSeed),
  reports: reportSeed.map(({ daysAgo, ...r }) => ({ ...r, date: addDays(isoDate(), -daysAgo) })),
})
const load = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY))
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return seed()
    const defaults = seed()
    return {
      ...defaults,
      ...stored,
      account: { ...defaults.account, ...(stored.account || {}) },
      accounts: Array.isArray(stored.accounts) ? stored.accounts : [],
      menus: Array.isArray(stored.menus) ? stored.menus : defaults.menus,
      branches: Array.isArray(stored.branches) ? stored.branches : defaults.branches,
      reports: Array.isArray(stored.reports) ? stored.reports : defaults.reports,
    }
  } catch {
    return seed()
  }
}
db = load()
const saveDb = () => { try { localStorage.setItem(KEY, JSON.stringify(db)) } catch {} }

const digest = async (text) => {
  if (!globalThis.crypto?.subtle) return btoa(encodeURIComponent(text))
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}
const passwordOk = async (p) => (db.account.pass ? (await digest(String(p))) === db.account.pass : p === user.password)
const publicUser = () => ({
  name: db.account.name,
  role: String(db.account.role).toLowerCase().includes('pemilik') ? 'pemilik' : db.account.role,
  email: db.account.email,
})

// Gambar diperkecil (maks. 800 px, JPEG) supaya muat di localStorage yang kapasitasnya sekitar 5 MB.
async function toDataUrl(file, config) {
  const err = await checkImage(file)
  if (err) fail(config, 400, err)
  const img = await createImageBitmap(file)
  const scale = Math.min(1, 800 / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.75)
}
const menuById = (id, config) => db.menus.find((m) => m.id === id && !m.deleted) ?? fail(config, 404, 'Data tidak ditemukan.')
const find = (branchId, date) => db.reports.find((r) => r.branchId === branchId && r.date === date)
const fail = (config, status, message) => {
  throw new AxiosError(message, 'ERR_BAD_REQUEST', config, null, { status, data: { message }, config })
}
const usage = (menuId) => db.reports.reduce((a, r) => a + r.items.filter((i) => i.menuId === menuId).length, 0)
const visibleMenus = () => db.menus.filter((m) => !m.deleted).map((m) => ({ ...m, usageCount: usage(m.id) }))

function dashboard(date) {
  const branches = db.branches.filter((b) => b.active).map((b) => {
    const r = find(b.id, date)
    const trend = Array.from({ length: 7 }, (_, i) => {
      const x = find(b.id, addDays(date, i - 6)); return x ? summarize(x.items).revenue : null
    })
    return { ...b, reported: !!r, trend, ...summarize(r?.items ?? []) }
  })
  const reported = branches.filter((b) => b.reported)
  const total = summarize(db.reports.filter((r) => r.date === date && reported.some((b) => b.id === r.branchId)).flatMap((r) => r.items))
  // Compare yesterday for the same branches only, so a missing report doesn't look like an improvement.
  const prev = reported.map((b) => find(b.id, addDays(date, -1)))
  const previousWaste = reported.length && prev.every(Boolean) ? summarize(prev.flatMap((r) => r.items)).waste : null
  return { date, ...total, previousWaste, reportedCount: reported.length, branchCount: branches.length, branches }
}

function analytics(params) {
  const days = Math.min(366, Math.max(1, Math.floor(Number(params.days)) || 7))
  const pick = (date) => db.reports.filter((r) => r.date === date && (!params.branchId || r.branchId === params.branchId))
  const dates = Array.from({ length: days }, (_, i) => addDays(isoDate(), i - days + 1))
  const series = dates.map((date) => { const rs = pick(date); return { date, reports: rs.length, ...(rs.length ? summarize(rs.flatMap((r) => r.items)) : { revenue: null, waste: null, leftover: null }) } })
  const all = dates.flatMap(pick).flatMap((r) => r.items)
  const byMenu = db.menus.map((m) => {
    const agg = summarize(all.filter((i) => i.menuId === m.id))
    return { id: m.id, name: m.name, category: m.category, ...agg, unitCost: agg.leftover ? Math.round(agg.waste / agg.leftover) : null, avgPrice: agg.sold ? Math.round(agg.revenue / agg.sold) : null }
  }).filter((m) => m.cooked).sort((a, b) => b.waste - a.waste)
  return { range: { from: dates[0], to: dates.at(-1), days }, series, weeks: weeklyBuckets(series), byMenu, total: summarize(all) }
}

function monitoring(id, { from = isoDate(), to }, config) {
  to = to || from
  const today = isoDate()
  const branch = db.branches.find((b) => b.id === id)
  if (!branch) fail(config, 404, 'Cabang tidak ditemukan.')
  if (from > to) fail(config, 400, 'Tanggal mulai tidak boleh setelah tanggal akhir.')
  if (to > today) fail(config, 400, 'Tanggal akhir tidak boleh di masa depan.')
  const totalDays = Math.round((new Date(to + 'T12:00:00') - new Date(from + 'T12:00:00')) / 86400000) + 1
  if (totalDays > 366) fail(config, 400, 'Rentang maksimal 366 hari.')
  const reps = db.reports.filter((r) => r.branchId === id && r.date >= from && r.date <= to)
  const reported = new Set(reps.map((r) => r.date))
  const missingDates = Array.from({ length: totalDays }, (_, i) => addDays(from, i)).filter((d) => !reported.has(d))
  const items = reps.flatMap((r) => r.items.map((i) => { const m = db.menus.find((x) => x.id === i.menuId); return { ...i, date: r.date, name: m.name, category: m.category } }))
    .sort((a, b) => (a.date === b.date ? a.name.localeCompare(b.name) : a.date < b.date ? 1 : -1))
  const status = { totalDays, reportedDays: reported.size, hasReports: reported.size > 0, missingDates }
  let summary = null
  if (status.hasReports) { const s = summarize(items); summary = { ...s, sellThrough: s.cooked ? s.sold / s.cooked : null, wasteShare: s.revenue ? s.waste / s.revenue : null } }
  const byMenu = new Map()
  for (const it of items) {
    const m = byMenu.get(it.menuId) ?? { menuId: it.menuId, name: it.name, category: it.category, cooked: 0, sold: 0, leftover: 0, waste: 0, revenue: 0, days: 0 }
    m.cooked += it.cooked; m.sold += it.sold; m.leftover += it.leftover; m.waste += it.leftover * it.cost; m.revenue += it.sold * it.price; m.days++
    byMenu.set(it.menuId, m)
  }
  const menus = [...byMenu.values()].map((m) => ({ ...m, unitCost: m.leftover ? Math.round(m.waste / m.leftover) : null })).sort((a, b) => b.waste - a.waste || b.cooked - a.cooked || a.name.localeCompare(b.name))
  const waste = items.filter((i) => i.leftover > 0).map((i) => ({ date: i.date, menuId: i.menuId, name: i.name, category: i.category, leftover: i.leftover, unitCost: i.cost, waste: i.leftover * i.cost }))
  return { branch, range: { from, to, days: totalDays }, status, summary, menus, waste }
}

const routes = [
  ['post', /^\/auth\/login$/, async ({ body, config }) => {
    if (body.email.trim().toLowerCase() === db.account.email && (await passwordOk(body.password))) {
      return { token: 'mock-token', user: publicUser() }
    }
    const identifier = body.email.trim().toLowerCase()
    const account = db.accounts.find((a) => a.email.toLowerCase() === identifier || (a.username || '').toLowerCase() === identifier)
    if (!account || !account.aktif) fail(config, 401, 'Email atau kata sandi salah.')
    if (!account.pass || (await digest(body.password)) !== account.pass) fail(config, 401, 'Email atau kata sandi salah.')
    return {
      token: 'mock-manager-token',
      user: { id: account.id, name: account.nama, nama: account.nama, email: account.email, role: 'kepala_cabang', cabang_id: account.cabang_id, nama_cabang: account.nama_cabang },
    }
  }],
  ['put', /^\/auth\/email$/, async ({ body, config }) => {
    const email = String(body.email || '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(config, 400, 'Format email tidak valid.')
    if (!(await passwordOk(body.password))) fail(config, 400, 'Kata sandi saat ini salah.')
    db.account.email = email
    return { token: 'mock-token', user: publicUser() }
  }],
  ['put', /^\/auth\/password$/, async ({ body, config }) => {
    if (String(body.newPassword || '').length < 8) fail(config, 400, 'Kata sandi baru minimal 8 karakter.')
    if (body.newPassword !== body.confirm) fail(config, 400, 'Konfirmasi kata sandi tidak sama.')
    if (!(await passwordOk(body.oldPassword))) fail(config, 400, 'Kata sandi saat ini salah.')
    db.account.pass = await digest(body.newPassword)
    return { message: 'Kata sandi diperbarui.' }
  }],
  ['get', /^\/auth\/me$/, () => ({ id: 1, nama: db.account.name, name: db.account.name, email: db.account.email, role: db.account.role, aktif: true })],
  ['put', /^\/auth\/profile$/, async ({ body, config }) => {
    if (!(await passwordOk(body.current_password))) fail(config, 401, 'Kata sandi saat ini salah')
    db.account.name = body.nama || db.account.name
    db.account.email = body.email || db.account.email
    saveDb()
    return { user: publicUser() }
  }],
  ['get', /^\/akun$/, () => db.accounts],
  ['post', /^\/akun$/, async ({ body, config }) => {
    if (db.accounts.some((a) => a.email.toLowerCase() === body.email.toLowerCase())) fail(config, 409, 'Email sudah digunakan')
    if (db.accounts.some((a) => String(a.cabang_id) === String(body.cabang_id) && a.aktif)) fail(config, 409, 'Cabang sudah memiliki kepala cabang aktif')
    const row = { id: `a-${Date.now()}`, nama: body.nama, email: body.email.toLowerCase(), username: body.username ? body.username.toLowerCase() : null, cabang_id: body.cabang_id, aktif: true, role: 'kepala_cabang', nama_cabang: db.branches.find((b) => String(b.id) === String(body.cabang_id))?.name, dibuat_pada: new Date().toISOString(), pass: await digest(body.password) }
    db.accounts.push(row); saveDb(); return row
  }],
  ['put', /^\/akun\/([^/]+)$/, ({ body, match, config }) => {
    const i = db.accounts.findIndex((a) => a.id === match[1])
    if (i < 0) fail(config, 404, 'Akun tidak ditemukan')
    if (body.cabang_id && db.accounts.some((a) => a.id !== match[1] && String(a.cabang_id) === String(body.cabang_id) && a.aktif)) fail(config, 409, 'Cabang sudah memiliki kepala cabang aktif')
    db.accounts[i] = { ...db.accounts[i], ...body, nama_cabang: body.cabang_id ? db.branches.find((b) => String(b.id) === String(body.cabang_id))?.name : db.accounts[i].nama_cabang }
    saveDb(); return db.accounts[i]
  }],
  ['patch', /^\/akun\/([^/]+)\/status$/, ({ body, match, config }) => {
    const i = db.accounts.findIndex((a) => a.id === match[1])
    if (i < 0) fail(config, 404, 'Akun tidak ditemukan')
    db.accounts[i].aktif = body.aktif; saveDb(); return db.accounts[i]
  }],
  ['post', /^\/akun\/([^/]+)\/reset-password$/, async ({ body, match, config }) => {
    const account = db.accounts.find((a) => a.id === match[1])
    if (!account) fail(config, 404, 'Akun tidak ditemukan')
    if (String(body.password || '').length < 8) fail(config, 400, 'Password baru minimal 8 karakter.')
    account.pass = await digest(body.password)
    saveDb()
    return { message: 'Password berhasil direset' }
  }],
  ['post', /^\/menus\/([^/]+)\/image$/, async ({ body, match, config }) => {
    const m = menuById(match[1], config)
    m.imageUrl = await toDataUrl(body.get('image'), config)
    return m
  }],
  ['delete', /^\/menus\/([^/]+)\/image$/, ({ match, config }) => Object.assign(menuById(match[1], config), { imageUrl: null })],
  ['get', /^\/dashboard$/, ({ params }) => dashboard(params.date)],
  ['get', /^\/analytics$/, ({ params }) => analytics(params)],
  ['get', /^\/recommendations$/, ({ params }) => {
    // Uses up to 7 reports dated before the target date.
    const past = db.reports.filter((r) => r.branchId === params.branchId && r.date < params.date)
      .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7)
    return db.menus.filter((m) => m.active && !m.deleted).map((m) => ({
      menuId: m.id, name: m.name, category: m.category,
      result: recommend(past.flatMap((r) => r.items.filter((i) => i.menuId === m.id))),
    }))
  }],
  ['get', /^\/reports$/, ({ params }) => ({ exists: !!find(params.branchId, params.date) })],
  ['post', /^\/reports$/, ({ body }) => {
    const items = body.items.map((i) => { const m = db.menus.find((x) => x.id === i.menuId); return { ...i, price: m.price, cost: m.cost } })
    db.reports = db.reports.filter((r) => !(r.branchId === body.branchId && r.date === body.date))
    db.reports.push({ branchId: body.branchId, date: body.date, items })
    return summarize(items)
  }],
  ['get', /^\/branches\/([^/]+)\/monitoring$/, ({ params, match, config }) => monitoring(match[1], params, config)],
  ['post', /^\/branches\/([^/]+)\/image$/, async ({ body, match, config }) => {
    const b = db.branches.find((x) => x.id === match[1])
    if (!b) fail(config, 404, 'Data tidak ditemukan.')
    b.imageUrl = await toDataUrl(body.get('image'), config)
    return b
  }],
  ['delete', /^\/branches\/([^/]+)\/image$/, ({ match, config }) => {
    const b = db.branches.find((x) => x.id === match[1])
    if (!b) fail(config, 404, 'Data tidak ditemukan.')
    b.imageUrl = null
    return b
  }],
  ['get', /^\/menus$/, () => visibleMenus()],
  ['post', /^\/menus$/, ({ body, config }) => {
    if (!CATEGORIES[body.category]) fail(config, 400, 'Kategori tidak valid.')
    const row = { ...body, id: `m-${Date.now()}` }; db.menus.push(row); return { ...row, usageCount: 0 }
  }],
  ['put', /^\/menus\/([^/]+)$/, ({ body, match, config }) => {
    const i = db.menus.findIndex((x) => x.id === match[1] && !x.deleted)
    if (i < 0) fail(config, 404, 'Data tidak ditemukan.')
    return (db.menus[i] = { ...db.menus[i], ...body, id: match[1] })
  }],
  ['delete', /^\/menus\/([^/]+)$/, ({ match, config }) => {
    const m = db.menus.find((x) => x.id === match[1] && !x.deleted)
    if (!m) fail(config, 404, 'Data tidak ditemukan.')
    if (m.active) fail(config, 409, 'Nonaktifkan menu terlebih dahulu sebelum menghapus permanen.')
    const usageCount = usage(m.id)
    if (usageCount) { m.deleted = true; return { id: m.id, name: m.name, mode: 'archived', usageCount } }
    db.menus = db.menus.filter((x) => x !== m)
    return { id: m.id, name: m.name, mode: 'deleted', usageCount: 0 }
  }],
  ['get', /^\/branches$/, () => db.branches],
  ['post', /^\/branches$/, ({ body }) => { const row = { ...body, id: `b-${Date.now()}` }; db.branches.push(row); return row }],
  ['put', /^\/branches\/([^/]+)$/, ({ body, match, config }) => {
    const i = db.branches.findIndex((x) => x.id === match[1])
    if (i < 0) fail(config, 404, 'Data tidak ditemukan.')
    return (db.branches[i] = { ...db.branches[i], ...body, id: match[1] })
  }],
]

export async function mockAdapter(config) {
  await new Promise((r) => setTimeout(r, config.url === '/reports' && config.method === 'post' ? 700 : 300))
  for (const [method, pattern, handler] of routes) {
    const match = config.method === method && config.url.match(pattern)
    if (match) {
      const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
      const out = await handler({ body, params: config.params ?? {}, match, config })
      if (method !== 'get') {
        try { localStorage.setItem(KEY, JSON.stringify(db)) } catch {
          db = load()
          fail(config, 507, 'Penyimpanan browser penuh. Hapus beberapa gambar lalu coba lagi.')
        }
      }
      const data = structuredClone(out)
      return { data, status: 200, statusText: 'OK', headers: {}, config }
    }
  }
  fail(config, 404, 'Endpoint tidak ditemukan.')
}
