import test from 'node:test'
import assert from 'node:assert/strict'
import { rupiah, rupiahExact, percent, rangeLabel, addDays, isoDate } from '../src/lib/format.js'
import { weeklyBuckets } from '../src/lib/logic.js'

test('format Rupiah id-ID konsisten', () => {
  assert.equal(rupiah(5200), 'Rp5.200')
  assert.equal(rupiah(25000), 'Rp25.000')
  assert.equal(rupiah(1250000), 'Rp1.250.000')
  assert.equal(rupiah(0), 'Rp0')
  assert.equal(rupiah(null), '—')
  assert.equal(rupiahExact(5.2), 'Rp5,20')
  assert.equal(percent(0.052), '5,2%')
})
test('rangeLabel', () => {
  assert.equal(rangeLabel('2026-11-08', '2026-11-14'), '8–14 Nov')
  assert.equal(rangeLabel('2026-11-28', '2026-12-04'), '28 Nov–4 Des')
  assert.equal(rangeLabel('2026-11-08', '2026-11-08'), '8 Nov')
})
test('isoDate uses the Asia/Jakarta calendar date', () => {
  assert.equal(isoDate(new Date('2026-12-15T17:00:00Z')), '2026-12-16')
})
test('weeklyBuckets: 30 hari = 4 minggu + sisa 2 hari, null bila tidak ada laporan', () => {
  const series = Array.from({ length: 30 }, (_, i) => i < 7 ? { date: addDays('2026-11-08', i), reports: 0, revenue: null, waste: null, leftover: null } : { date: addDays('2026-11-08', i), reports: 1, revenue: 100, waste: 10, leftover: 1, cooked: 5, sold: 4 })
  const w = weeklyBuckets(series)
  assert.deepEqual(w.map((b) => b.label), ['Minggu 1', 'Minggu 2', 'Minggu 3', 'Minggu 4', 'Sisa 2 hari'])
  assert.equal(w[0].revenue, null)
  assert.equal(w[1].revenue, 700)
  assert.equal(w[4].days, 2)
  assert.equal(w.reduce((a, b) => a + b.days, 0), 30)
})
