import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, price, parseDesign, serialize, normalize, choices } from '../src/catalog.ts'
test('Catalog examples and automatic construction changes', () => {
  assert.equal(price(initial), 3490)
  const amethyst = { ...initial, stone: 'amethyst' }
  assert.equal(price(amethyst), 3150)
  assert.equal(price({ ...amethyst, metal: 'white', finish: 'natural', palm: 'sculptured' }), 3310)
  assert.equal(normalize({ ...initial, metal: 'white', finish: 'brilliant' }).finish, 'dark')
})
test('Every valid prototype combination survives sharing', () => {
  const designs = Object.entries(choices).reduce(
    (all, [key, options]) => all.flatMap((d) => options.map((v) => ({ ...d, [key]: v }))),
    [{}],
  )
  for (const raw of designs) {
    const d = normalize(raw)
    assert.deepEqual(parseDesign(serialize(d)), d)
    assert.ok(Number.isInteger(price(d)))
    if (d.stone === 'amethyst') assert.equal(d.back, 'open')
    if (d.metal === 'white') assert.ok(['dark', 'natural'].includes(d.finish))
  }
  assert.equal(parseDesign('#v1/10/white/brilliant/onyx/light/open/smooth'), null)
  assert.equal(parseDesign('#v1/14/yellow/dark/amethyst/light/closed/smooth'), null)
  assert.equal(parseDesign('#v1/../../'), null)
})
