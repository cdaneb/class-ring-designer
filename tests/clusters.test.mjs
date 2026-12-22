import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { clusterPrice, codesFor } from '../src/clusterPrices.ts'

test('All 16 cluster codes and 96 setting prices match the independent price register', () => {
  const register = readFileSync(new URL('../docs/Price-register.md', import.meta.url), 'utf8')
  const section = register.split('## Cluster settings')[1].split('\n## ')[0]
  const rows = section
    .split('\n')
    .filter((line) => /^\| (Large|Medium|Miniature) \|/.test(line))
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )

  assert.equal(rows.length, 16)
  assert.equal(new Set(rows.map(([, code]) => code)).size, 16)
  for (const size of ['Large', 'Medium', 'Miniature']) {
    const expected = rows.filter(([style]) => style === size).map(([, code]) => code)
    assert.deepEqual(codesFor(size.toLowerCase()), expected)
  }
  for (const [, code, ...amounts] of rows) {
    assert.equal(amounts.length, 6)
    for (const surround of ['diamond', 'cz']) {
      for (const karat of [10, 14, 18]) {
        const price = Number(amounts.shift().replaceAll(',', ''))
        assert.equal(
          clusterPrice({ code, surround, karat, center: 'sim-ruby' }),
          price,
          `${code} ${surround} ${karat}KW`,
        )
      }
    }
  }
})

test('The page 12 table excludes the star sapphire supplement', () => {
  const cluster = { code: 'C493', karat: 14, center: 'star-sapphire' }
  assert.equal(clusterPrice({ ...cluster, surround: 'cz' }), 835)
  assert.equal(clusterPrice({ ...cluster, surround: 'diamond' }), 1109)
})

test('Invalid cluster selections cannot return a price', () => {
  const cluster = { code: 'A120D', karat: 14, center: 'sim-ruby', surround: 'diamond' }
  for (const invalid of [{ code: 'A120' }, { karat: 12 }, { surround: 'ruby' }]) {
    assert.throws(() => clusterPrice({ ...cluster, ...invalid }), RangeError)
  }
})
