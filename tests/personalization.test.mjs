import test from 'node:test'
import assert from 'node:assert/strict'
import { estimate, initial, normalize, parseDesign, serialize } from '../src/catalog.ts'
import { restoreDesign } from '../src/storage.ts'
import { plainPanel } from '../src/panels.ts'
import { emptyEngraving } from '../src/personalization.ts'
import {
  baseGift,
  giftKinds,
  makeGift,
  giftMetalChoices,
  giftSizes,
  normalizeGift,
  giftLines,
  giftStones,
  giftSubtotal,
  sampleGift,
} from '../src/gifts.ts'

// Independent transcription, pp. 14 and 15, in yellow, white and silver order.
// The tie clip has two sterling options. Cufflinks are a pair.
const rates = [
  ['pendant', 'large', 518, 533, 162],
  ['pendant', 'medium', 504, 519, 161],
  ['pendant', 'miniature', 465, 480, 155],
  ['crest-pendant', 'large', 845, 860, 175],
  ['crest-pendant', 'miniature', 840, 855, 175],
  ['tie-tack', 'medium', 495, 510, 175],
  ['lapel-pin', 'miniature', 495, 510, 175],
  ['pin', 'large', 495, 510, 175],
  ['charm', 'miniature', 495, 510, 175],
  ['cufflinks', 'medium', 1195, 1210, 295],
  ['money-clip', 'large', 195],
  ['tie-clip', 'miniature', 175, 175],
  ['box', 'large', 79],
  ['frame', 'large', 95],
]
test('All 35 accessory prices, allowed metals, sizes, quantities and page references', () => {
  const visited = []
  for (const [kind, size, ...prices] of rates) {
    const metals =
      prices.length === 3
        ? ['yellow', 'white', 'silver']
        : prices.length === 2
          ? ['silver', 'vermeil']
          : ['silver']
    assert.deepEqual(giftMetalChoices(kind), metals)
    for (const [i, metal] of metals.entries()) {
      const g = normalizeGift({ ...makeGift(kind), metal, size, quantity: 3 })
      visited.push([g.kind, g.size, g.metal].join(' '))
      assert.equal(baseGift(g), prices[i])
      assert.equal(giftSubtotal(g), 3 * prices[i])
      assert.equal(
        giftLines(g)[0].page,
        ['pendant', 'tie-tack', 'money-clip', 'tie-clip', 'box'].includes(kind) ? 14 : 15,
      )
      const d = { ...initial, gifts: [g] }
      assert.equal(estimate(d).total, 3490 + 3 * prices[i])
      assert.deepEqual(parseDesign(serialize(d)), d)
    }
  }
  const paths = giftKinds.flatMap((k) =>
    giftSizes(k).flatMap((z) => giftMetalChoices(k).map((m) => [k, z, m].join(' '))),
  )
  assert.equal(new Set(visited).size, 35)
  assert.deepEqual(visited.sort(), paths.sort())
})
test('Natural finish costs $20 per selected item and no ring stone charge carries over', () => {
  for (const kind of giftKinds) {
    const g = normalizeGift({ ...sampleGift(kind), quantity: 2, natural: true })
    const fee = ['money-clip', 'tie-clip', 'box', 'frame'].includes(kind) ? 0 : 20
    const extra = 2 * (baseGift(g) + fee)
    assert.equal(giftSubtotal(g), extra)
    const d = { ...initial, gifts: [g] }
    const quote = estimate(d)
    assert.equal(quote.subtotal, 3490 + extra)
    assert.equal(
      quote.quote,
      ['pendant', 'tie-tack', 'lapel-pin', 'tie-clip', 'charm', 'cufflinks'].includes(kind),
    )
    assert.deepEqual(parseDesign(serialize(d)), d)
  }
  const crown = normalizeGift({
    ...makeGift('pendant'),
    metal: 'white',
    stone: 'onyx',
    cut: 'smooth',
    mount: { style: 'crown', weight: '1-10', inset: 'diamond', grade: 'SI1' },
  })
  const order = { ...initial, gifts: [crown, makeGift('box'), makeGift('frame')] }
  assert.deepEqual(parseDesign(serialize(order)), order)
  assert.equal(estimate(order).subtotal, 3490 + 533 + 79 + 95)
  assert.equal(estimate(order).total, null)
  assert.match(giftLines(crown)[1].name, /Crown.*SI1/)
  assert.equal(estimate({ ...order, gifts: order.gifts.slice(1) }).total, 3664)
})
test('Closed backs, dagger-marked engraving and accessory center options follow the catalog', () => {
  for (const kind of giftKinds) {
    const g = normalizeGift({ ...makeGift(kind), initials: 'A BC', stone: 'amethyst-medium' })
    assert.equal(g.initials, ['pendant', 'charm', 'cufflinks'].includes(kind) ? 'A B' : undefined)
    if (['tie-tack', 'lapel-pin', 'cufflinks'].includes(kind)) {
      assert.equal(g.stone, undefined)
      assert.ok(!giftStones(kind, true).some((s) => s.transparent))
    }
    if (['pendant', 'charm', 'tie-clip'].includes(kind)) assert.equal(g.stone, 'amethyst-medium')
  }
  const g = normalizeGift({
    ...sampleGift('tie-tack'),
    cluster: { code: 'A308', center: 'ruby', karat: 14, surround: 'cz' },
  })
  assert.equal(g.cluster.code, 'A220D')
  assert.equal(g.cluster.center, 'sim-ruby')
  assert.equal(giftLines(g)[1].amount, null)
})
const inscription = {
  ...emptyEngraving(),
  line1: 'PRIVACY 1234567890',
  line2: 'SECOND 12345678901',
  second: true,
}
test('Official first line included, second line and other unlisted charges remain unresolved', () => {
  for (const style of ['block', 'script']) {
    const d = normalize({ ...initial, engraving: { ...inscription, style } })
    assert.equal(d.engraving.line1, 'PRIVACY 123456789')
    assert.equal(d.engraving.line2, 'SECOND 1234567890')
    assert.deepEqual(
      estimate(d)
        .lines.slice(-2)
        .map((l) => [l.page, l.amount]),
      [
        [5, 0],
        [12, null],
      ],
    )
    const single = normalize({ ...d, engraving: { ...d.engraving, second: false } })
    assert.equal(estimate(single).total, 3490)
    assert.equal(estimate({ ...single, family: 'battle' }).total, null)
    const mini = normalize({ ...d, size: 'miniature' })
    assert.equal(mini.engraving.line1, 'PRIVACY 1234')
    assert.equal(mini.engraving.line2, '')
    assert.equal(mini.engraving.second, false)
    assert.equal(estimate(mini).total, null)
    const link = serialize(d, true)
    assert.ok(!link.includes('PRIVACY') && !link.includes('SECOND'))
    const reopened = parseDesign(link)
    assert.equal(reopened.engraving.line1, '')
    assert.equal(reopened.engraving.second, true)
    assert.deepEqual(estimate(reopened), estimate(d))
    assert.deepEqual(restoreDesign(link, d), d)
  }
})
test('Artwork, signature, frame insert and accessory engraving survive local saves only', () => {
  const art = { width: 2, height: 2, mask: btoa('abcd') }
  const d = normalize({
    ...initial,
    panel: { ...plainPanel('domed'), mark: 'custom' },
    artwork: art,
    engraving: { ...emptyEngraving('facsimile'), image: art },
    gifts: [
      { ...makeGift('charm'), initials: 'XYZ' },
      { ...makeGift('frame'), photo: 'data:image/jpeg;base64,c2VjcmV0' },
    ],
  })
  for (const consent of [false, true]) {
    const link = serialize(d, consent)
    for (const token of ['XYZ', 'base64', art.mask, 'c2VjcmV0']) assert.ok(!link.includes(token))
    const copy = parseDesign(link)
    assert.equal(copy.artwork, undefined)
    assert.equal(copy.engraving.image, undefined)
    assert.equal(copy.gifts[0].initials, '')
    assert.equal(copy.gifts[1].photo, undefined)
    assert.deepEqual(estimate(copy), estimate(d))
    assert.equal(estimate(d).subtotal, 3490 + 347 + 495 + 95)
    assert.equal(estimate(d).lines.filter((l) => l.amount === null).length, 3)
    assert.deepEqual(restoreDesign(link, d), d)
  }
  assert.equal(normalize({ ...d, panel: plainPanel('domed') }).artwork, undefined)
  assert.equal(
    restoreDesign(serialize(d), { artwork: { width: 2, height: 4, mask: '!' } }).artwork,
    undefined,
  )
})
test('Malformed engraving and gift links cannot inject personal content, rates or invalid combinations', () => {
  const base = serialize(initial)
  for (const suffix of [
    '!facsimile-2',
    '!block-3',
    '!script!block',
    '!toString',
    '!block/secret',
    '+box.large.silver.a.0._',
    '+box.large.silver.a.1.e',
    '+__proto__.large.silver.a.1._',
    '+pendant.large.white.a.1.e.XYZ',
    '+tie-tack.medium.silver.a.1._.stone.ruby.faceted',
    '+frame.large.silver.a.-2._',
    '+cufflinks.medium.white.a.1._.cluster.A300.10.cz.onyx',
  ]) {
    assert.equal(parseDesign(base + suffix), null, suffix)
  }
})

test('An extra Miniature and a Battle ring can be priced, saved, redacted and edited independently', async () => {
  const { startRing } = await import('../src/catalog.ts')
  const { privateFields } = await import('../src/storage.ts')
  const mini = startRing('gold')
  mini.item.karat = 10
  mini.item.fitNote = '7 left'
  mini.item.panel = { ...plainPanel('domed'), karat: 18, mark: 'english', initials: 'WPC' }
  mini.quantity = 2
  const battle = startRing('battle')
  battle.item.size = 'medium'
  battle.item.stone = 'granite-composite'
  const d = normalize({
    ...initial,
    fitNote: '10 right',
    rings: [mini, battle],
    gifts: [makeGift('box')],
  })
  assert.equal(estimate(d).total, 3490 + 79 + 2 * (875 + 270 + 105) + 245)
  assert.equal(estimate({ ...d, rings: undefined }).total, 3569)
  const link = serialize(d)
  assert.ok(!/WPC|left|right/.test(link))
  const shared = parseDesign(link)
  assert.equal(shared.rings[0].item.panel.initials, '___')
  assert.deepEqual(estimate(shared), estimate(d))
  assert.equal(restoreDesign(serialize(d, true), privateFields(d)).rings[0].item.fitNote, '7 left')
  assert.deepEqual(restoreDesign(serialize(d, true), privateFields(d)), d)
  const e = normalize({ ...d, rings: [{ ...mini, item: { ...mini.item, engraving: inscription } }] })
  assert.equal(estimate(e).total, null)
  assert.deepEqual(restoreDesign(serialize(e, true), privateFields(e)), e)
  assert.equal(estimate(parseDesign(serialize(e))).subtotal, estimate(e).subtotal)
  for (const bad of [
    link.replace('*2.', '*0.'),
    link.replace('*2.', '*1.5.'),
    link.replace('gold/miniature', 'gold/large'),
    link.replace('___/18', '___/22'),
    link + '+box.large.silver.a.2._',
  ])
    assert.equal(parseDesign(bad), null)
})
