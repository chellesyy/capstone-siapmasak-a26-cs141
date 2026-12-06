import { AxiosError } from 'axios'
import user from '../mocks/user.json'
import menuSeed from '../mocks/menus.json'
import branchSeed from '../mocks/branches.json'
import reportSeed from '../mocks/reports.json'
import { addDays, isoDate } from '../lib/format'
import { parseReport, recommend, summarize } from '../lib/logic'

// In-memory database: changes last until the page is reloaded.
const db = {
  menus: structuredClone(menuSeed),
  branches: structuredClone(branchSeed),
  reports: reportSeed.map(({ daysAgo, ...r }) => ({ ...r, date: addDays(isoDate(), -daysAgo) })),
}
const find = (branchId, date) => db.reports.find((r) => r.branchId === branchId && r.date === date)
const fail = (config, status, message) => {
  throw new AxiosError(message, 'ERR_BAD_REQUEST', config, null, { status, data: { message }, config })
}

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

const routes = [
  ['post', /^\/auth\/login$/, ({ body, config }) =>
    body.email === user.email && body.password === user.password
      ? { token: 'mock-token', user: { name: user.name, role: user.role, email: user.email } }
      : fail(config, 401, 'Email atau kata sandi salah.')],
  ['get', /^\/dashboard$/, ({ params }) => dashboard(params.date)],
  ['get', /^\/analytics$/, ({ params }) => {
    const days = Number(params.days)
    const pick = (date) => db.reports.filter((r) => r.date === date && (!params.branchId || r.branchId === params.branchId))
    const dates = Array.from({ length: days }, (_, i) => addDays(isoDate(), i - days + 1))
    const series = dates.map((date) => { const rs = pick(date); return { date, reports: rs.length, ...(rs.length ? summarize(rs.flatMap((r) => r.items)) : { revenue: null, waste: null, leftover: null }) } })
    const all = dates.flatMap(pick).flatMap((r) => r.items)
    const byMenu = db.menus.map((m) => ({ name: m.name, ...summarize(all.filter((i) => i.menuId === m.id)) }))
      .filter((m) => m.cooked).sort((a, b) => b.waste - a.waste)
    return { series, byMenu, total: summarize(all) }
  }],
  ['get', /^\/recommendations$/, ({ params }) => {
    // Uses up to 7 reports dated before the target date.
    const past = db.reports.filter((r) => r.branchId === params.branchId && r.date < params.date)
      .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7)
    return db.menus.filter((m) => m.active).map((m) => ({
      menuId: m.id, name: m.name, category: m.category,
      result: recommend(past.flatMap((r) => r.items.filter((i) => i.menuId === m.id))),
    }))
  }],
  ['get', /^\/reports$/, ({ params }) => ({ exists: !!find(params.branchId, params.date) })],
  // Mode mock tidak memanggil model: dibaca dengan pembaca sederhana di lib/logic.js
  ['post', /^\/reports\/parse$/, ({ body }) => parseReport(body.text, db.menus.filter((m) => m.active))],
  ['post', /^\/reports$/, ({ body }) => {
    const items = body.items.map((i) => { const m = db.menus.find((x) => x.id === i.menuId); return { ...i, price: m.price, cost: m.cost } })
    db.reports = db.reports.filter((r) => !(r.branchId === body.branchId && r.date === body.date))
    db.reports.push({ branchId: body.branchId, date: body.date, items })
    return summarize(items)
  }],
  ...['menus', 'branches'].flatMap((key) => [
    ['get', new RegExp(`^/${key}$`), () => db[key]],
    ['post', new RegExp(`^/${key}$`), ({ body }) => { const row = { ...body, id: `${key[0]}-${Date.now()}` }; db[key].push(row); return row }],
    ['put', new RegExp(`^/${key}/([^/]+)$`), ({ body, match, config }) => {
      const i = db[key].findIndex((x) => x.id === match[1])
      if (i < 0) fail(config, 404, 'Data tidak ditemukan.')
      return (db[key][i] = { ...db[key][i], ...body, id: match[1] })
    }],
  ]),
]

export async function mockAdapter(config) {
  await new Promise((r) => setTimeout(r, config.url === '/reports' && config.method === 'post' ? 700 : 300))
  for (const [method, pattern, handler] of routes) {
    const match = config.method === method && config.url.match(pattern)
    if (match) {
      const body = config.data ? JSON.parse(config.data) : undefined
      const data = structuredClone(handler({ body, params: config.params ?? {}, match, config }))
      return { data, status: 200, statusText: 'OK', headers: {}, config }
    }
  }
  fail(config, 404, 'Endpoint tidak ditemukan.')
}
