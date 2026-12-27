import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, normalize, selectStone, serialize } from '../src/catalog.ts'
import { getStone } from '../src/stones.ts'
import { emptyEngraving } from '../src/personalization.ts'
import { stoneChange, stoneChangeLabel } from '../src/stonePrices.ts'
import { resolveDrafts } from '../src/drafts.ts'
import { emptyHistory, record, step } from '../src/history.ts'

const to = (d, id) => selectStone(d, getStone(id))
const label = (a, b) => stoneChangeLabel(stoneChange(a, b))
test('Stone tiles report the change to the whole ring price', () => {
  const light = to(initial, 'amethyst-light')
  assert.equal(label(initial, light), '−$340 · Open back')
  assert.equal(label(light, to(light, 'onyx')), '−$40')
  assert.equal(label(initial, to(initial, 'sim-ruby')), 'No change')
  assert.equal(label(initial, to(initial, 'granite-composite')), '+$32')
})
test('Unknown stone prices never look free', () => {
  const ruby = to(initial, 'ruby')
  assert.equal(label(initial, ruby), 'Quote required · Open back')
  assert.equal(label(ruby, to(ruby, 'emerald')), 'Quote required')
  assert.equal(label(ruby, to(ruby, 'onyx')), '$3,110 total')
  assert.equal(label(initial, normalize({ ...initial, cut: 'imperial' })), 'Quote required')
})
test('A quote unrelated to the stone does not hide its price', () => {
  const d = normalize({ ...initial, engraving: emptyEngraving('facsimile') })
  assert.equal(label(d, to(d, 'granite-composite')), '+$32')
  const ruby = to(d, 'ruby')
  assert.equal(label(ruby, to(ruby, 'onyx')), '$3,110 + quote')
})

function type(text, gap = 100) {
  let h = emptyHistory(),
    now = 1000
  let d = normalize({ ...initial, engraving: emptyEngraving() })
  for (const c of text) {
    const next = normalize({ ...d, engraving: { ...d.engraving, line1: d.engraving.line1 + c } })
    h = record(h, { design: d }, { design: next }, (now += gap))
    d = next
  }
  return { h, d }
}
test('Continuous typing is one undo step and redo restores it', () => {
  const { h, d } = type('DUTY HONOR')
  assert.equal(h.past.length, 1)
  const undo = step(h, { design: d }, false)
  assert.equal(undo.to.design.engraving.line1, '')
  assert.equal(step(undo.history, undo.to, true).to.design.engraving.line1, 'DUTY HONOR')
})
test('A pause, another field or an option starts a new step', () => {
  assert.equal(type('ABC', 1600).h.past.length, 3)
  const { h, d } = type('ABC')
  const note = { ...d, fitNote: '9' }
  const h2 = record(h, { design: d }, { design: note }, 1350)
  assert.equal(h2.past.length, 2)
  assert.equal(record(h2, { design: note }, { design: { ...note, karat: 18 } }, 1400).past.length, 3)
})
test('Typing after undo starts a new step and clears redo', () => {
  const { h, d } = type('ABC')
  const u = step(h, { design: d }, false)
  const next = normalize({ ...u.to.design, engraving: { ...u.to.design.engraving, line1: 'X' } })
  const h2 = record(u.history, u.to, { design: next }, 1350)
  assert.equal(h2.past.length, 1)
  assert.equal(h2.future.length, 0)
})
test('Undo restores which saved design was open', () => {
  const next = { design: { ...initial, karat: 18 }, savedId: 'b' }
  const h = record(emptyHistory(), { design: initial }, next, 1)
  assert.equal(step(h, next, false).to.savedId, undefined)
})
test('History ignores repeats, stops at 50 steps and does nothing when empty', () => {
  assert.equal(record(emptyHistory(), { design: initial }, { design: { ...initial } }, 1).past.length, 0)
  assert.equal(step(emptyHistory(), { design: initial }, false).to, undefined)
  let h = emptyHistory()
  for (let i = 0; i < 60; i++)
    h = record(
      h,
      { design: { ...initial, karat: i % 2 ? 14 : 18 } },
      { design: { ...initial, karat: i % 2 ? 18 : 14 } },
      i,
    )
  assert.equal(h.past.length, 50)
})

test('Links never replace unfinished work and matching links restore it', () => {
  const mine = { design: { ...initial, fitNote: '9 left' }, savedId: 'a' }
  const other = { design: { ...initial, karat: 18 } }
  assert.deepEqual(resolveDrafts('', mine, []), { open: mine, previous: [] })
  assert.deepEqual(resolveDrafts('#broken', mine, []), { open: mine, previous: [] })
  assert.deepEqual(resolveDrafts(serialize(initial), mine, [other]), { open: mine, previous: [other] })
  assert.deepEqual(resolveDrafts(serialize(other.design), mine, [other]), { previous: [mine, other] })
  assert.deepEqual(resolveDrafts(serialize(other.design), undefined, []), { previous: [] })
  assert.deepEqual(resolveDrafts(serialize(other.design), mine, [{ ...mine }]), { previous: [mine] })
  const many = [1, 2, 3, 4, 5].map((n) => ({ design: { ...initial, fitNote: String(n) } }))
  assert.deepEqual(resolveDrafts(serialize(other.design), mine, many).previous, [
    mine,
    ...many.slice(0, 4),
  ])
})
