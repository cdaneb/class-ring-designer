import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, normalize, selectStone } from '../src/catalog.ts'
import { getStone } from '../src/stones.ts'
import { emptyEngraving } from '../src/personalization.ts'
import { stoneChange, stoneChangeLabel } from '../src/stonePrices.ts'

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
