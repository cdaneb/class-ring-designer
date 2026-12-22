import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, normalize, price, estimate, parseDesign, serialize } from '../src/catalog.ts'
import {
  carats,
  acceptsMount,
  defaultMount,
  insetOptions,
  insetPrice,
  dividerOptions,
  dividerPrice,
  extraLines,
} from '../src/extras.ts'

// Independently transcribed pages 10–11: carats, CZ or simulated, VS1 diamond, SI1 diamond.
const insets = {
  large: [
    ['1-10', 149, 700, 659],
    ['3-20', 175, 1020, 942],
    ['1-5', 206, 1169, 1071],
    ['1-4', 232, 1494, 1401],
    ['1-3', 263, 1648, 1530],
    ['1-2', 288, 3275, 2617],
  ],
  medium: [
    ['1-20', 118, 510, 484],
    ['1-10', 149, 700, 659],
    ['3-20', 175, 1020, 942],
    ['1-5', 232, 1169, 1071],
  ],
  miniature: [['1-20', 118, 510, 484]],
}

// Page 12 quotes each pair once. Simulated colors use the CZ column.
const pairCost = {
  large: { diamond: 268, cz: 108, emerald: 299, ruby: 203, 'blue-sapphire': 180 },
  medium: { diamond: 211, cz: 93, emerald: 247, ruby: 180, 'blue-sapphire': 180 },
  miniature: { diamond: 144, cz: 82, emerald: 191, ruby: 144, 'blue-sapphire': 144 },
}
const base = { large: 3490, medium: 2090, miniature: 1245 }
const colors = [
  'garnet',
  'ultralite',
  'aquamarine',
  'white-sapphire',
  'emerald',
  'alexandrite',
  'ruby',
  'peridot',
  'blue-spinel',
  'pink-sapphire',
  'golden-sapphire',
  'blue-zircon',
  'dark-blue-spinel',
  'padparadscha',
  'teal',
  'blue-sapphire',
  'tourmaline',
  'green-sapphire',
  'black-spinel',
].map((id) => 'sim-' + id)
const dividers = [...Object.keys(pairCost.large), ...colors]
const styles = { royal: ['diamond', 'cz'], crown: ['diamond', 'cz', ...colors] }

function* settings(size) {
  for (const [weight, cz, vs1, si1] of insets[size]) {
    for (const [style, options] of Object.entries(styles)) {
      for (const inset of options) {
        const diamond = inset === 'diamond'
        yield [{ style, inset, weight, grade: 'VS1' }, diamond ? vs1 : cz]
        if (diamond) yield [{ style, inset, weight, grade: 'SI1' }, si1]
      }
    }
  }
}

test('Crown and Royal weights, prices, grade alternatives and $52 setting fee match pages 10–11', () => {
  for (const [style, options] of Object.entries(styles)) {
    assert.deepEqual([...insetOptions(style)].sort(), [...options].sort())
  }
  for (const size of Object.keys(insets)) {
    assert.deepEqual(
      carats(size),
      insets[size].map(([weight]) => weight),
    )
    assert.equal(defaultMount(size).grade, 'VS1')
    assert.ok(carats(size).includes(defaultMount(size).weight))
    for (const [mount, cost] of settings(size)) {
      assert.equal(insetPrice(mount, size), cost)
      const rows = extraLines({ ...initial, size, mount })
      assert.deepEqual(
        rows.map((line) => [line.page, line.amount]),
        [
          [10, 52],
          [mount.inset === 'diamond' ? 10 : 11, cost],
        ],
      )
      if (mount.inset === 'diamond') assert.ok(rows[1].name.includes(mount.grade))
    }
  }
})

test('Standard stars cost nothing and all divider pairs match page 12', () => {
  assert.deepEqual([...dividerOptions].sort(), [...dividers].sort())
  for (const [size, fees] of Object.entries(pairCost)) {
    assert.deepEqual(extraLines({ ...initial, size }), [])
    for (const divider of dividers) {
      const amount = fees[divider] ?? fees.cz
      assert.equal(dividerPrice(divider, size), amount)
      const rows = extraLines({ ...initial, size, divider })
      assert.deepEqual(
        rows.map((row) => [row.page, row.amount]),
        [[12, amount]],
      )
    }
  }
})

test('Each valid setting and divider pairing survives save and restore at the quoted price', () => {
  let count = 0
  for (const size of Object.keys(insets)) {
    const fees = pairCost[size]
    for (const [mount, fee] of [[null, 0], ...settings(size)]) {
      for (const divider of [null, ...dividers]) {
        const d = { ...initial, size }
        if (mount) d.mount = mount
        if (divider) d.divider = divider
        const expected = base[size] + (mount ? 52 + fee : 0) + (divider ? (fees[divider] ?? fees.cz) : 0)
        assert.deepEqual(normalize(d), d)
        assert.equal(price(d), expected)
        const hash = serialize(d)
        const restored = parseDesign(hash)
        assert.deepEqual(restored, d, hash)
        assert.equal(price(restored), expected, hash)
        count++
      }
    }
  }
  assert.equal(count, 6950)
})

test('Only supported smooth catalog stones retain mounts; Battle removes both upgrades', () => {
  const design = { ...initial, mount: defaultMount('large'), divider: 'ruby' }
  for (const stone of ['onyx', 'hematite', ...colors]) {
    const d = { ...design, stone }
    assert.ok(acceptsMount(d))
    assert.deepEqual(normalize(d), d)
  }
  for (const change of [
    { stone: 'jade' },
    { stone: 'amethyst-light', cut: 'faceted' },
    { source: 'cadet' },
    { stone: 'sim-ruby', cut: 'diamond' },
    { cut: 'imperial' },
  ]) {
    const d = normalize({ ...design, ...change })
    assert.equal(d.mount, undefined)
    assert.equal(d.divider, 'ruby')
    assert.equal(extraLines(d).length, 1)
  }
  const battle = normalize({ ...design, family: 'battle' })
  assert.equal(battle.mount, undefined)
  assert.equal(battle.divider, undefined)
  assert.equal(price(battle), 260)
  // Genuine ruby still needs a quote after adding a separately priced divider.
  const ruby = normalize({ ...design, stone: 'ruby', cut: 'faceted' })
  assert.equal(estimate(ruby).subtotal, 3110 + 203)
  assert.equal(price(ruby), null)
})
