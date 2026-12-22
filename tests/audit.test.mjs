import test from 'node:test'
import assert from 'node:assert/strict'
import { availableCuts, estimate, measurements, normalize, price } from '../src/catalog.ts'
import { battleEligible, getStone, renderKeys, stones } from '../src/stones.ts'

// Independent fixtures from the Class of 2028 photos, in printed order.
// Pages 5 and 15: size, back and base prices for 10K, 14K, 18K.
const bases = [
  ['large', 'closed', 2195, 3490, 4495],
  ['medium', 'closed', 1360, 2090, 2745],
  ['large', 'open', 2085, 3110, 4275],
  ['medium', 'open', 1310, 2050, 2675],
  ['miniature', 'closed', 875, 1245, 1645],
  ['miniature', 'open', 850, 1220, 1620],
]
const sizes = ['large', 'medium', 'miniature']
const karats = [10, 14, 18]
const finishes = [
  // Pages 4–5: metal, finish, metal charge, finish charge
  ['yellow', 'dark', 0, 0],
  ['yellow', 'medium', 0, 0],
  ['yellow', 'natural', 0, 45],
  ['yellow', 'brilliant', 0, 50],
  ['white', 'dark', 60, 0],
  ['white', 'natural', 60, 45],
]
const palms = [
  ['smooth', 0],
  ['sculptured', 55],
]

// Page 7. Black Spinel has only three illustrated cuts.
const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const colors =
  'garnet ultralite aquamarine white-sapphire emerald alexandrite ruby peridot blue-spinel pink-sapphire golden-sapphire blue-zircon dark-blue-spinel padparadscha teal blue-sapphire tourmaline green-sapphire black-spinel'.split(
    ' ',
  )
const samples = []
for (const [i, color] of colors.entries()) {
  for (const [cut, fee] of [
    ['imperial', 0],
    ['imperial-sunburst', 62],
    ['diamond', 62],
    ['diamond-sunburst', 62],
    ['smooth', 0],
    ['smooth-sunburst', 62],
  ]) {
    if (color === 'black-spinel' && cut.endsWith('sunburst')) continue
    samples.push({ stone: 'sim-' + color, cut, page: 7, fees: [fee, fee, fee], month: months[i] })
  }
}

// Page 8. Fees here and below are Large, Medium, Miniature.
function add(ids, cut, page, fees) {
  for (const stone of ids.split(' ')) samples.push({ stone, cut, page, fees })
}
add('granite-natural', 'smooth', 8, [144, 124, 103])
add('granite-composite', 'smooth', 8, [32, 32, 32])
add('pearl carnelian jasper marble', 'smooth', 8, [113, 98, 98])
add(
  'brown-tiger-eye black-jade jade bloodstone hematite turquoise cats-eye',
  'smooth',
  8,
  [185, 144, 144],
)
add('lapis-lazuli', 'smooth', 8, [50, 19, 98])
add(
  'cz-lavender cz-verde-green cz-emerald-green cz-pink cz-white cz-ruby-red cz-ice-blue cz-crystal-blue cz-yellow',
  'faceted',
  8,
  [185, 113, 113],
)
add('star-sapphire', 'smooth', 8, [60, 35, 30])

// Page 9. Larger ruby and emerald sizes are quote-only.
// Black star sapphire in Large uses the separate panel on page 13.
add('amethyst-light', 'faceted', 9, [40, 35, 67])
add('amethyst-medium', 'faceted', 9, [286, 228, 174])
add('amethyst-dark', 'faceted', 9, [390, 273, 253])
add('citrine-light', 'faceted', 9, [40, 15, 46])
add('citrine-medium', 'faceted', 9, [113, 72, 57])
add('citrine-dark', 'faceted', 9, [298, 267, 198])
add('blue-topaz-light', 'faceted', 9, [35, 15, 139])
add('blue-topaz-medium', 'faceted', 9, [551, 328, 303])
add('blue-topaz-dark', 'faceted', 9, [649, 421, 352])
add('aquamarine-light', 'faceted', 9, [55, 25, 242])
add('aquamarine-dark', 'faceted', 9, [1095, 815, 644])
add('tanzanite', 'faceted', 9, [5481, 2747, 1507])
add('garnet-rhodalite', 'faceted', 9, [889, 405, 377])
add('garnet-mozambique', 'faceted', 9, [55, 25, 242])
add('opal', 'smooth', 9, [377, 309, 273])
add('pink-tourmaline', 'faceted', 9, [3570, 1324, 469])
add('green-tourmaline', 'faceted', 9, [55, 25, 304])
add('blue-sapphire', 'faceted', 9, [5018, 3119, 2112])
add('peridot', 'faceted', 9, [953, 515, 139])
add('ruby', 'faceted', 9, [null, null, 3353])
add('smokey-quartz', 'faceted', 9, [328, 267, 198])
add('black-star-sapphire', 'smooth', 9, [null, 507, 377])
add('emerald', 'faceted', 9, [null, null, 4120])
for (const cut of ['imperial', 'diamond', 'smooth']) add('onyx', cut, 9, [0, 0, 0])

test('Catalog includes every pictured stone and cut, once each', () => {
  const ids = [...new Set(samples.map((s) => s.stone))]
  assert.equal(ids.length, 67)
  assert.equal(samples.filter((s) => s.page === 7).length, 111)
  assert.equal(samples.length, 161)
  assert.deepEqual(measurements, { large: '12 × 10', medium: '10 × 8', miniature: '7 × 5' })
  assert.deepEqual(stones.map((s) => s.id).sort(), ids.sort())
  assert.deepEqual([...renderKeys].sort(), samples.map((s) => s.stone + '/' + s.cut).sort())
  for (const { stone, month, page } of samples) {
    assert.equal(getStone(stone).month, month, stone)
    assert.equal(getStone(stone).page, page, stone)
  }
})

test('All gold bases, finishes, cuts, palms and estimates match the catalog', () => {
  for (const [size, back, ...prices] of bases) {
    const miniature = size === 'miniature'
    for (const { stone, cut, page, fees } of samples) {
      const transparent = page === 9 && cut === 'faceted'
      const panel = stone === 'black-star-sapphire' && size === 'large'
      // Page 5 includes the smooth onyx. The other two cuts have no explicit fee.
      const checkCut = stone === 'onyx' && cut !== 'smooth'
      for (const [k, karat] of karats.entries()) {
        const fee = panel ? [1155, 1177, 1207][k] : fees[sizes.indexOf(size)]
        for (const [metal, finish, colorCost, finishCost] of finishes) {
          for (const [palm, palmCost] of palms) {
            const d = {
              family: 'gold',
              size,
              back,
              karat,
              metal,
              finish,
              stone,
              cut,
              palm,
              source: 'catalog',
            }
            const label = Object.values(d).join('/')
            if (transparent && back === 'closed') {
              const open = { ...d, back: 'open' }
              assert.deepEqual(normalize(d), open, label)
              assert.equal(price(d), price(open), label)
              continue
            }
            assert.deepEqual(normalize(d), d, label)
            const { lines, subtotal, quote, total } = estimate(d)
            // Accessory and official Natural rates differ. Page 15 omits the Miniature rate.
            const uncertain = miniature && finish === 'natural'
            const expected = prices[k] + colorCost + (uncertain ? 0 : finishCost) + palmCost + (fee ?? 0)
            assert.equal(subtotal, expected, label)
            assert.equal(quote, uncertain || checkCut || fee === null, label)
            assert.equal(total, quote ? null : expected, label)
            assert.deepEqual(
              lines.map((row) => [row.page, row.amount]),
              [
                [miniature ? 15 : 5, prices[k]],
                [miniature ? 15 : 4, colorCost],
                uncertain ? [14, null] : [5, finishCost],
                [panel ? 13 : page, fee],
                ...(checkCut ? [[9, null]] : []),
                [5, palmCost],
              ],
              label,
            )
          }
        }
      }
    }
  }
})

test('Battle rings include onyx, composite granite or one of the twelve birthstones', () => {
  const eligible = ['onyx', 'granite-composite', ...colors.slice(0, 12).map((id) => 'sim-' + id)]
  assert.deepEqual(
    stones
      .filter(battleEligible)
      .map((s) => s.id)
      .sort(),
    eligible.sort(),
  )
  for (const [i, size] of sizes.entries()) {
    const base = [260, 245, 240][i]
    for (const stone of eligible) {
      for (const [palm, extra] of palms) {
        const d = {
          family: 'battle',
          size,
          back: 'closed',
          karat: 14,
          metal: 'white',
          finish: 'dark',
          stone,
          cut: 'smooth',
          palm,
          source: 'catalog',
        }
        assert.deepEqual(normalize(d), d)
        assert.deepEqual(availableCuts(d), ['smooth'])
        assert.equal(price(d), base + extra)
        assert.deepEqual(
          estimate(d).lines.map((row) => [row.page, row.amount]),
          [
            [6, base],
            [6, 0],
            [5, extra],
          ],
        )
      }
    }
  }
})

test('Cadet-supplied genuine stones replace the stone charge with the page 11 setting fee', () => {
  for (const { stone, cut, page } of samples) {
    for (const size of sizes) {
      const d = normalize({
        family: 'gold',
        size,
        back: 'open',
        karat: 14,
        metal: 'yellow',
        finish: 'dark',
        stone,
        cut,
        palm: 'smooth',
        source: 'cadet',
      })
      if (page === 9 && size !== 'miniature' && !(size === 'large' && stone === 'black-star-sapphire')) {
        assert.equal(d.source, 'cadet')
        assert.equal(price(d), (size === 'large' ? 3110 : 2050) + 150)
        assert.deepEqual(
          estimate(d)
            .lines.filter((row) => row.page === 11)
            .map((row) => row.amount),
          [150],
        )
      } else assert.equal(d.source, 'catalog')
    }
  }
})
