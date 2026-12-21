import test from 'node:test'
import assert from 'node:assert/strict'
import { lineItems, normalize, price } from '../src/catalog.ts'

// Large official ring only. These fixtures come from the catalog photos,
// independent of the options and prices exported by the configurator.
const bases = [
  // Page 5: karat, closed, open
  [10, 2195, 2085],
  [14, 3490, 3110],
  [18, 4495, 4275],
]
const finishes = [
  // Pages 4–5: metal, finish, metal charge, finish charge
  ['yellow', 'dark', 0, 0],
  ['yellow', 'medium', 0, 0],
  ['yellow', 'natural', 0, 45],
  ['yellow', 'brilliant', 0, 50],
  ['white', 'dark', 60, 0],
  ['white', 'natural', 60, 45],
]
const stones = [
  // Pages 5 and 9: stone, shade, back, stone charge
  ['onyx', 'light', 'closed', 0],
  ['onyx', 'light', 'open', 0],
  ['amethyst', 'light', 'open', 40],
  ['amethyst', 'medium', 'open', 286],
  ['amethyst', 'dark', 'open', 390],
]

test('All 180 distinct Large designs match the printed amounts and source pages', () => {
  for (const [karat, closed, open] of bases) {
    for (const [metal, finish, colorCost, finishCost] of finishes) {
      for (const [stone, shade, back, gemCost] of stones) {
        for (const [palm, palmCost] of [
          ['smooth', 0],
          ['sculptured', 55],
        ]) {
          const design = { karat, metal, finish, stone, shade, back, palm }
          const label = JSON.stringify(design)
          const base = back === 'closed' ? closed : open
          assert.deepEqual(normalize(design), design, label)
          assert.equal(price(design), base + colorCost + finishCost + gemCost + palmCost, label)
          assert.deepEqual(
            lineItems(design).map(({ page, amount }) => [page, amount]),
            [
              [5, base],
              [4, colorCost],
              [5, finishCost],
              [9, gemCost],
              [5, palmCost],
            ],
            label,
          )
        }
      }
    }
  }
})

test('Switching stones or metals never retains incompatible charges', () => {
  for (const [karat, closed, open] of bases) {
    const gold = { karat, metal: 'yellow', finish: 'dark', palm: 'smooth', back: 'closed' }
    for (const [shade, charge] of [
      ['light', 40],
      ['medium', 286],
      ['dark', 390],
    ]) {
      const gem = { ...gold, stone: 'amethyst', shade }
      assert.equal(normalize(gem).back, 'open')
      assert.equal(price(gem), open + charge)
      // A remembered amethyst shade cannot change the included onyx price.
      const onyx = { ...gem, stone: 'onyx' }
      assert.equal(price(onyx), closed)
      assert.equal(price({ ...onyx, back: 'open' }), open)
      for (const finish of ['medium', 'brilliant']) {
        const white = { ...onyx, metal: 'white', finish }
        assert.equal(normalize(white).finish, 'dark')
        assert.equal(price(white), closed + 60)
      }
    }
  }
})
