import test from 'node:test'
import assert from 'node:assert/strict'
import { parseReport, validateDraftItems, validateRows, recommend, summarize } from '../src/lib/logic.js'
const menus = [{ id: 'a', name: 'Ayam Pop' }, { id: 'b', name: 'Ayam Bakar' }]
test('reads numbers and leaves unreadable ones blank', () => {
  const { rows, skipped } = parseReport('Halo\nAyam Pop: masak 10, laku ??, sisa 2', menus)
  assert.deepEqual(skipped, ['Halo'])
  assert.deepEqual(rows[0], { label: 'Ayam Pop', menuId: 'a', cooked: 10, sold: '', leftover: 2 })
})
test('does not guess an ambiguous menu or accept decimals', () => {
  const r = parseReport('Ayam: masak 1.5, laku 1, sisa 0', menus).rows[0]
  assert.equal(r.menuId, ''); assert.equal(r.cooked, '')
})
test('validation', () => {
  const ok = { menuId: 'a', cooked: 10, sold: 8, leftover: 2 }
  assert.equal(validateRows([ok])[0], null)
  assert.ok(validateRows([{ ...ok, sold: 9 }])[0])
  assert.ok(validateRows([ok, ok])[1])
})
test('draft validation rejects negative values, leftover above cooked, and invalid times', () => {
  const valid = { menu_id: 'a', dimasak: 10, sisa: 2, jam_habis: '11:30' }
  assert.equal(validateDraftItems([valid])[0], null)
  assert.match(validateDraftItems([{ ...valid, dimasak: -1 }])[0], /bilangan bulat/)
  assert.match(validateDraftItems([{ ...valid, sisa: 11 }])[0], /lebih besar/)
  assert.match(validateDraftItems([{ ...valid, jam_habis: '25:60' }])[0], /format waktu/)
})
test('totals and recommendation', () => {
  assert.equal(summarize([{ cooked: 10, sold: 8, leftover: 2, price: 100, cost: 60 }]).waste, 120)
  assert.deepEqual(recommend([{ sold: 8 }, { sold: 11 }]), { portions: 10, min: 8, max: 11, samples: 2 })
  assert.equal(recommend([]), null)
})
