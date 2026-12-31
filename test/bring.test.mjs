import assert from 'node:assert/strict'
import { test } from 'node:test'
import '../bring.js'
const { better, write, cleared, message } = globalThis.bringRecords
const store = (init = {}, limit = Infinity) => {
  const m = new Map(Object.entries(init))
  return { m, getItem: k => m.get(k) ?? null, removeItem: k => m.delete(k),
    setItem(k, v) { if (!m.has(k) && m.size >= limit) throw new Error('quota'); m.set(k, v) } }
}
const merge = (old, mine = {}) => { const s = store(mine); write(better(old, s.getItem), s); return Object.fromEntries(s.m) }

test('空のブラウザには全部入る', () => {
  const old = { 'mr-score-1': '3', 'mr-medal-2': '1', 'snow-rank-9': '2', 'mirror-rank-12': '3', 'rail-stars-4': '1', 'snow-best-9': '14', 'mirror-best-12': '[0,1,2,3]',
    'mr2-1-732': '5321.5', 'mr2-1-732-race': '[[0,1],[90,2]]', 'mr-stage': '7', 'mr-coat': '3', 'mr-silver': 'true', 'mr-muted': 'true' }
  assert.deepEqual(merge(old), old)
  assert.equal(cleared(store(merge(old)).getItem), 5)
})
test('面ごとに良いほうを残す', () => {
  const got = merge(
    { 'mr-score-1': '1', 'mr-score-2': '3', 'snow-best-1': '9', 'snow-best-2': '30', 'mirror-best-1': '[1,1,1]', 'mr2-1-732': '9000', 'mr2-1-732-race': '[[5,5]]', 'mr2-2-2558': '100', 'mr2-2-2558-race': '[[7,7]]' },
    { 'mr-score-1': '3', 'mr-score-2': '0', 'snow-best-1': '12', 'snow-best-2': '20', 'mirror-best-1': '[1,1]', 'mr2-1-732': '8000', 'mr2-1-732-race': '[[1,1]]', 'mr2-2-2558': '200', 'mr2-2-2558-race': '[[2,2]]' })
  assert.deepEqual(got, { 'mr-score-1': '3', 'mr-score-2': '3', 'snow-best-1': '9', 'snow-best-2': '20', 'mirror-best-1': '[1,1]', 'mr2-1-732': '8000', 'mr2-1-732-race': '[[1,1]]', 'mr2-2-2558': '100', 'mr2-2-2558-race': '[[7,7]]' })
})
test('0点のクリアも、記録なしより良い', () => assert.deepEqual(merge({ 'mr-score-5': '0' }), { 'mr-score-5': '0' }))
test('2回引き継いでも変わらない', () => {
  const old = { 'mr-score-1': '2', 'mr2-1-732': '500', 'mr2-1-732-race': '[]', 'rail-best-3': '22' }
  assert.equal(better(old, store(merge(old)).getItem).length, 0)
})
test('遊んだあとの面選び、衣装、音の設定は変えない', () => {
  const mine = { 'mr-score-1': '1', 'mr-stage': '2', 'mr-coat': '1', 'mr-silver': 'false', 'mr-muted': 'false' }
  assert.deepEqual(merge({ 'mr-stage': '9', 'mr-coat': '5', 'mr-silver': 'true', 'mr-muted': 'true' }, mine), mine)
})
test('形の合わないもの、知らないキーは入れない', () => {
  assert.deepEqual(merge({ 'mr-score-1': '9', 'mr-score-13': '3', 'mr-medal-1': '"3"', 'snow-rank-1': '{', 'snow-best-1': '-4', 'mirror-best-1': '[9]', 'mr2-1-732': '-5', 'mr2-2-1': 'null', 'mr-coat': '99',
    'mr2-1-732-race': '[[1,1]]', language: '"en"', 'idea-2026-01-01': '1', __proto__x: '1', 'mr-stage': '"<b>"' }), {})
  assert.deepEqual(merge({ 'mr2-1-732': '50', 'mr2-1-732-race': '[["<b>",1]]' }), { 'mr2-1-732': '50' })
})
test('途中で書けなくなったら元に戻す', () => {
  const s = store({ 'mr-score-1': '1' }, 2)
  assert.throws(() => write(better({ 'mr-score-1': '3', 'mr-score-2': '3', 'mr-score-3': '3' }, s.getItem), s))
  assert.deepEqual(Object.fromEntries(s.m), { 'mr-score-1': '1' })
})
test('知らせる文', () => {
  assert.match(message({ found: 0, changed: 0, cleared: 0 }), /ありませんでした/)
  assert.match(message({ found: 9, changed: 4, cleared: 12 }), /12 \/ 48/)
})
