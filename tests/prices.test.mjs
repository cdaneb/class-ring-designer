import test from 'node:test'
import assert from 'node:assert/strict'
import {
  initial,
  price,
  estimate,
  parseDesign,
  serialize,
  normalize,
  choices,
  selectStone,
  availableCuts,
} from '../src/catalog.ts'
import { getStone } from '../src/stones.ts'

test('Changing between onyx and a genuine transparent stone reprices the base', () => {
  assert.equal(price(initial), 3490)
  const amethyst = selectStone(initial, getStone('amethyst-light'))
  assert.equal(amethyst.back, 'open')
  assert.equal(amethyst.cut, 'faceted')
  assert.equal(price(amethyst), 3150)
  assert.equal(price({ ...amethyst, metal: 'white', finish: 'natural', palm: 'sculptured' }), 3310)
  const onyx = selectStone(amethyst, getStone('onyx'))
  assert.equal(price(onyx), 3110)
  assert.deepEqual(normalize({ ...onyx, back: 'closed' }), initial)
})

test('Changing metal or ring style removes incompatible charges', () => {
  for (const finish of ['medium', 'brilliant']) {
    const white = normalize({ ...initial, metal: 'white', finish })
    assert.equal(white.finish, 'dark')
    assert.equal(price(white), 3550)
  }
  const gold = selectStone({ ...initial, karat: 18, finish: 'brilliant' }, getStone('amethyst-dark'))
  const battle = normalize({ ...gold, family: 'battle', source: 'cadet' })
  assert.equal(battle.stone, 'onyx')
  assert.equal(battle.back, 'closed')
  assert.equal(battle.source, 'catalog')
  assert.equal(price(battle), 260)
  assert.equal(price({ ...battle, stone: 'granite-composite' }), 260)
})

test('Cut comparisons preserve compatible cuts and drop Sunburst for Black Spinel', () => {
  for (const base of ['smooth', 'imperial', 'diamond']) {
    const sim = { ...initial, stone: 'sim-ruby', cut: base + '-sunburst' }
    const next = selectStone(sim, getStone('sim-blue-sapphire'))
    assert.equal(next.cut, sim.cut)
    assert.equal(price(next), 3552)
    const black = selectStone(next, getStone('sim-black-spinel'))
    assert.equal(black.cut, base)
    assert.equal(price(black), base === 'diamond' ? 3552 : 3490)
  }
})

test('Quotes show the known subtotal without counting an unknown price as free', () => {
  for (const stone of ['ruby', 'emerald']) {
    const quoted = selectStone(
      { ...initial, metal: 'white', finish: 'natural', palm: 'sculptured' },
      getStone(stone),
    )
    assert.equal(estimate(quoted).subtotal, 3270)
    assert.equal(price(quoted), null)
    const supplied = normalize({ ...quoted, source: 'cadet' })
    assert.equal(price(supplied), 3420)
    const miniature = normalize({ ...supplied, size: 'miniature' })
    assert.equal(miniature.source, 'catalog')
    assert.equal(price(miniature), null)
    assert.equal(estimate(miniature).subtotal, 1335 + (stone === 'ruby' ? 3353 : 4120))
    assert.equal(price(selectStone(supplied, getStone('amethyst-light'))), 3310)
  }
})

// Small Cartesian products for independent choices. Expand cuts only after the
// ring family and stone are known so unsupported pairings don't dominate the test.
function combinations(fields) {
  return Object.entries(fields).reduce(
    (all, [key, options]) => all.flatMap((row) => options.map((value) => ({ ...row, [key]: value }))),
    [{}],
  )
}

// Keep the full first prototype link space covered, including dormant amethyst
// shade values that could be saved on an onyx ring.
test('All compatible v1 shares and saved designs migrate to v2', () => {
  const old = combinations({
    karat: [10, 14, 18],
    metal: ['yellow', 'white'],
    finish: ['dark', 'medium', 'natural', 'brilliant'],
    stone: ['onyx', 'amethyst'],
    shade: ['light', 'medium', 'dark'],
    back: ['closed', 'open'],
    palm: ['smooth', 'sculptured'],
  })
  let count = 0
  for (const { karat, metal, finish, stone, shade, back, palm } of old) {
    const hash = ['#v1', karat, metal, finish, stone, shade, back, palm].join('/')
    const d = parseDesign(hash)
    if (
      (metal === 'white' && ['brilliant', 'medium'].includes(finish)) ||
      (stone === 'amethyst' && back === 'closed')
    ) {
      assert.equal(d, null, hash)
      continue
    }
    count++
    assert.deepEqual(
      d,
      {
        ...initial,
        karat,
        metal,
        finish,
        back,
        palm,
        stone: stone === 'amethyst' ? 'amethyst-' + shade : 'onyx',
        cut: stone === 'amethyst' ? 'faceted' : 'smooth',
      },
      hash,
    )
    assert.match(serialize(d), /^#v2\//)
    assert.deepEqual(parseDesign(serialize(d)), d, hash)
  }
  assert.equal(count, 324)
})

test('Every supported v2 configuration survives sharing and preserves pricing', () => {
  const checked = new Set()
  const { family, size, stone, cut: _, ...options } = choices
  const variants = combinations(options)
  for (const base of combinations({ family, size, stone })) {
    for (const cut of availableCuts({ ...initial, ...base })) {
      for (const extra of variants) {
        const d = normalize({ ...base, cut, ...extra })
        const hash = serialize(d)
        if (checked.has(hash)) continue
        checked.add(hash)
        const restored = parseDesign(hash)
        assert.deepEqual(restored, d, hash)
        const cost = price(restored)
        assert.equal(cost, price(d), hash)
        assert.ok(cost === null || Number.isInteger(cost))
      }
    }
  }
  // 301 cut/back pairs in each size, 60 additional cadet-supplied pairs,
  // 36 karat/metal/finish/palm combinations, and 84 Battle designs.
  assert.equal(checked.size, (301 * 3 + 60) * 36 + 84)
})

test('Malformed links and unsupported combinations cannot bypass the controls', () => {
  for (const hash of [
    null,
    undefined,
    {},
    '#v1/../../',
    '#v1/14/yellow/dark/onyx/not-a-shade/open/smooth',
    '#v1/14/yellow/dark/ruby/light/open/smooth',
    serialize(initial) + '/0',
    '#v3/unknown',
    serialize({ ...initial, karat: 24 }),
    serialize({ ...initial, metal: 'white', finish: 'medium' }),
    serialize({ ...initial, stone: 'ruby', cut: 'faceted', back: 'closed' }),
    serialize({ ...initial, stone: 'sim-black-spinel', cut: 'diamond-sunburst' }),
    serialize({ ...initial, stone: '__proto__' }),
    serialize({ ...initial, cut: 'unknown' }),
    serialize({ ...initial, source: 'cadet', size: 'miniature' }),
    serialize({ ...initial, family: 'battle', metal: 'white', back: 'open' }),
    serialize({ ...initial, family: 'battle', metal: 'white', stone: 'granite-natural' }),
  ])
    assert.equal(parseDesign(hash), null, String(hash))
})
