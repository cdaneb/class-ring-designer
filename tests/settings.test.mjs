import test from 'node:test'
import assert from 'node:assert/strict'
import {
  initial,
  normalize,
  estimate,
  price,
  parseDesign,
  serialize,
  selectStone,
  clusterCenters,
} from '../src/catalog.ts'
import { plainPanel } from '../src/panels.ts'
import { clusterPrice, codesFor } from '../src/clusterPrices.ts'
import { getStone } from '../src/stones.ts'
import { defaultMount } from '../src/extras.ts'

const roundTrip = (d) => assert.deepEqual(parseDesign(serialize(d, true)), d)
test('Compatible mounts survive comparisons. An incompatible cut removes both charges', () => {
  const crown = { ...initial, mount: defaultMount('large') }
  for (const id of ['hematite', 'onyx', 'sim-ruby', 'sim-teal', 'sim-black-spinel']) {
    const next = selectStone(crown, getStone(id))
    assert.deepEqual(next.mount, crown.mount)
    assert.equal(price(next), 4242 + (id === 'hematite' ? 185 : 0))
  }
  const s = selectStone(crown, getStone('sim-ruby'))
  assert.equal(price({ ...s, cut: 'diamond-sunburst' }), 3552)
  assert.equal(price({ ...s, mount: { ...s.mount, style: 'royal', grade: 'SI1' } }), 4201)
})

test('Clusters replace single stone and mount charges. Genuine prices need quotes', () => {
  let seen = 0
  for (const size of ['large', 'medium', 'miniature']) {
    for (const code of codesFor(size))
      for (const karat of [10, 14, 18])
        for (const surround of ['diamond', 'cz'])
          for (const stone of clusterCenters) {
            const cluster = { code, karat, surround, center: stone.id }
            const d = normalize({
              ...initial,
              size,
              cluster,
              mount: defaultMount(size),
              source: 'cadet',
            })
            assert.equal(d.mount, undefined)
            assert.equal(d.source, 'catalog')
            assert.equal(d.stone, stone.id)
            const base = {
              large: stone.transparent ? 3110 : 3490,
              medium: stone.transparent ? 2050 : 2090,
              miniature: stone.transparent ? 1220 : 1245,
            }[size]
            const star = stone.id === 'star-sapphire'
            const amount =
              base +
              (stone.family === 'Genuine' ? 0 : clusterPrice(cluster)) +
              (star && surround === 'cz' ? 221 : 0)
            const e = estimate(d)
            assert.equal(e.subtotal, amount)
            assert.equal(
              e.total,
              stone.family === 'Genuine' || (star && surround === 'diamond') ? null : amount,
            )
            roundTrip(d)
            seen++
          }
  }
  assert.equal(seen, 4224)
})
test('Changes between sizes adapt clusters and drop obscured dividers', () => {
  const d = normalize({
    ...initial,
    divider: 'diamond',
    cluster: { code: 'A122D', surround: 'cz', karat: 14, center: 'sim-ruby' },
  })
  assert.equal(price(d), 3490 + 980 + 268)
  const small = normalize({ ...d, size: 'miniature' })
  assert.equal(small.cluster.code, 'A300')
  assert.equal(small.divider, undefined)
  assert.equal(price(small), 1245 + 516)
  assert.equal(price({ ...small, family: 'battle' }), 240)
  roundTrip(small)
})
test('Every decorative panel and domed top amount matches page 13', () => {
  const sizes = ['large', 'medium', 'miniature']
  const panelFee = [
    [467, 480, 509],
    [464, 467, 479],
    [461, 455, 455],
  ]
  const domeFee = [
    [306, 347, 407],
    [269, 284, 308],
    [256, 260, 270],
  ]
  for (const [n, size] of sizes.entries())
    for (const [i, karat] of [10, 14, 18].entries()) {
      const ring = { ...initial, size, karat, metal: 'white' }
      const base = price(ring)
      for (const style of ['compass', 'freedom', 'polaris'])
        for (const white of [true, false]) {
          const d = normalize({
            ...ring,
            panel: { ...plainPanel(style), white },
            mount: defaultMount(size),
          })
          const e = estimate(d)
          assert.equal(e.total, null)
          assert.equal(e.subtotal, base + panelFee[n][i] + (white ? 21 : 0))
          roundTrip(d)
        }
      const dome = plainPanel('domed')
      const total = base + domeFee[n][i]
      assert.equal(price({ ...ring, panel: dome }), total)
      for (const initials of ['A', 'BC', 'DEF']) {
        const panel = { ...dome, mark: 'english', initials }
        const d = { ...ring, panel }
        assert.equal(price(d), total + 35 * initials.length)
        roundTrip(d)
        const shared = parseDesign(serialize(d))
        assert.equal(shared.panel.initials, '_'.repeat(initials.length))
        assert.equal(price(shared), price(d))
        assert.equal(price({ ...ring, panel: { ...panel, mark: 'antique' } }), null)
      }
    }
})
test('Gold inlays use one flat charge, omit initials from public links and require a smooth synthetic', () => {
  for (const font of ['english', 'block', 'script']) {
    const d = { ...initial, stone: 'sim-ruby', inlay: { font, initials: 'ABC' } }
    assert.equal(price(d), 3530)
    assert.equal(price({ ...d, cut: 'smooth-sunburst' }), 3592)
    assert.equal(price({ ...d, cut: 'imperial' }), 3490)
    assert.equal(price({ ...d, stone: 'onyx' }), 3490)
    roundTrip(d)
    assert.equal(parseDesign(serialize(d)).inlay.initials, '')
    assert.equal(price(parseDesign(serialize(d))), 3530)
  }
})
test('Tampered settings cannot override a price or introduce invalid text', () => {
  const onyx = serialize(initial)
  const gem = serialize({ ...initial, stone: 'sim-ruby' })
  for (const hash of [
    gem + '~inlay/block/ABCD',
    gem + '~inlay/script/%20',
    gem + '~inlay/__proto__/A',
    onyx + '~inlay/block/A',
    gem + '~cluster/A120D/cz/20',
    gem + '~cluster/C485/no/10',
    gem + '~cluster/C758D/cz/10',
    onyx + '~panel/compass/white/nothing/plain/',
    onyx + '~panel/domed/gold/diamond/plain/AB',
    onyx + '~panel/domed/gold/diamond/english/<b>',
    onyx + '~panel/domed/gold/diamond/english/AB~cluster/A120D/cz/14',
    onyx + '/stars/royal/sim-emerald/1-2/SI1',
    onyx + '/stars/royal/diamond/1-100/VS1',
  ])
    assert.equal(parseDesign(hash), null, hash)
})
