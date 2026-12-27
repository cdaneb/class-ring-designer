import test from 'node:test'
import assert from 'node:assert/strict'
import { estimate, initial, normalize, selectStone, serialize, startRing } from '../src/catalog.ts'
import { getStone, stones } from '../src/stones.ts'
import { compareRows, describe, describeGift, questions } from '../src/describe.ts'
import { makeGift } from '../src/gifts.ts'
import { plainPanel } from '../src/panels.ts'
import { hardness, guide } from '../src/guide.ts'
import { emptyEngraving } from '../src/personalization.ts'
import { stoneChange, stoneChangeLabel } from '../src/stonePrices.ts'
import { openDrafts, store, release } from '../src/drafts.ts'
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
test('Switching between onyx cuts with unknown charges still needs a quote', () => {
  const imperial = normalize({ ...initial, cut: 'imperial' })
  assert.equal(label(imperial, normalize({ ...initial, cut: 'diamond' })), 'Quote required')
  assert.equal(label(imperial, initial), '$3,490 total')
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

const work = (fitNote, tab) => ({ design: { ...initial, fitNote }, ...(tab && { tab }) })
const link18 = serialize({ ...initial, karat: 18 })
test('Links never replace unfinished work and matching links restore it', () => {
  const mine = work('9 left', 'a')
  for (const hash of ['', '#broken', serialize(initial)])
    assert.deepEqual(openDrafts({ current: mine, previous: [work('x')] }, hash, 'a'), {
      drafts: { current: mine, previous: [work('x')] },
      open: mine,
    })
  assert.deepEqual(openDrafts({ current: mine, previous: [work('x')] }, link18, 'a'), {
    drafts: { previous: [work('9 left'), work('x')] },
  })
  assert.deepEqual(openDrafts({ previous: [] }, link18, 'a'), { drafts: { previous: [] } })
  // The untouched default ring isn't work.
  assert.deepEqual(openDrafts({ current: { design: initial, tab: 'a' }, previous: [] }, link18, 'a'), {
    drafts: { previous: [] },
  })
})
test('A tab reclaims its own draft after another tab has saved', () => {
  let d = store({ previous: [work('old')] }, work('mine'), 'a')
  d = store(d, work('theirs'), 'b')
  assert.deepEqual(d, { current: work('theirs', 'b'), previous: [work('mine', 'a'), work('old')] })
  // Alternating edits keep one entry per tab and leave older work alone.
  d = store(store(d, work('mine 2'), 'a'), work('theirs 2'), 'b')
  assert.deepEqual(d, { current: work('theirs 2', 'b'), previous: [work('mine 2', 'a'), work('old')] })
  const reload = openDrafts(d, '', 'a')
  assert.equal(reload.open.design.fitNote, 'mine 2')
  assert.deepEqual(reload.drafts.previous, [work('theirs 2', 'b'), work('old')])
  assert.deepEqual(release(d, 'a'), { current: work('theirs 2', 'b'), previous: [work('old')] })
})
test('Only the five newest unfinished designs are kept', () => {
  let d = { previous: [] }
  for (let i = 0; i < 7; i++) d = openDrafts(store(d, work('n' + i), 'a'), link18, 'a').drafts
  assert.deepEqual(
    d.previous.map((i) => i.design.fitNote),
    ['n6', 'n5', 'n4', 'n3', 'n2'],
  )
})

// Independent transcription of the MH values printed on page 9.
const rated = {
  onyx: '6.5–7',
  'amethyst-light': '7',
  'amethyst-medium': '7',
  'amethyst-dark': '7',
  'citrine-light': '7',
  'citrine-medium': '7',
  'citrine-dark': '7',
  'blue-topaz-light': '8',
  'blue-topaz-medium': '8',
  'blue-topaz-dark': '8',
  'aquamarine-light': '7.5–8',
  'aquamarine-dark': '7.5–8',
  tanzanite: '6.5–7',
  'garnet-rhodalite': '7–7.5',
  'garnet-mozambique': '7–7.5',
  opal: '5–6.5',
  'pink-tourmaline': '7–7.5',
  'green-tourmaline': '7–7.5',
  'blue-sapphire': '9',
  peridot: '6.5–7',
  ruby: '9',
  'smokey-quartz': '7',
  'black-star-sapphire': '9',
  emerald: '7.5–8',
}
test('Hardness follows page 9 and the page 7 synthetic range', () => {
  for (const [id, value] of Object.entries(rated)) assert.deepEqual(hardness(id), { value, page: 9 }, id)
  assert.deepEqual(
    stones
      .filter((s) => s.family === 'Genuine')
      .map((s) => s.id)
      .sort(),
    Object.keys(rated).sort(),
  )
  assert.deepEqual(hardness('sim-ruby'), { value: '7–8', page: 7 })
  assert.deepEqual(hardness('star-sapphire'), { value: '7–8', page: 7 })
  for (const id of ['pearl', 'granite-natural', 'cz-white']) assert.equal(hardness(id), null)
})
test('Guidance states the catalog deadlines, limits and fees', () => {
  const text = JSON.stringify(guide)
  for (const fact of [
    'February 2027',
    '30 calendar days',
    '$150',
    '1/3 carat',
    '$335',
    'December 31, 2043',
  ])
    assert.ok(text.includes(fact), fact)
  assert.ok(guide.every((g) => g.page && g.items.length))
})

test('The default ring is described in plain language', () => {
  assert.deepEqual(describe(initial, true), [
    { label: 'Ring', value: 'Official Class Ring' },
    { label: 'Size', value: 'Large · 12 × 10 mm' },
    { label: 'Metal', value: '14K yellow gold' },
    { label: 'Finish', value: 'Dark Antique' },
    { label: 'Center stone', value: 'Black onyx · Smooth' },
    { label: 'Hardness', value: '6.5–7' },
    { label: 'Back', value: 'Closed' },
    { label: 'Palmside', value: 'Smooth' },
  ])
})
test('Personal details appear only when requested', () => {
  const engraving = { ...emptyEngraving(), line1: 'DUTY' }
  const d = normalize({ ...initial, fitNote: '9 left', engraving })
  assert.match(JSON.stringify(describe(d, true)), /DUTY.*9 left/)
  assert.doesNotMatch(JSON.stringify(describe(d, false)), /DUTY|9 left/)
  assert.match(JSON.stringify(describe(d, false)), /Block/)
  const panel = { ...plainPanel('domed'), mark: 'english', initials: 'QZX' }
  const top = normalize({ ...initial, panel })
  assert.match(JSON.stringify(describe(top, true)), /QZX/)
  assert.doesNotMatch(JSON.stringify(describe(top, false)), /QZX/)
  const inlay = normalize({ ...initial, stone: 'sim-ruby', inlay: { initials: 'QZX', font: 'block' } })
  assert.match(JSON.stringify(describe(inlay, true)), /Gold inlay.*QZX/)
  assert.doesNotMatch(JSON.stringify(describe(inlay, false)), /QZX/)
  const charm = { ...makeGift('charm'), initials: 'QZX' }
  assert.match(describeGift(charm, true).value, /QZX/)
  assert.doesNotMatch(describeGift(charm, false).value, /QZX/)
  assert.match(describeGift(charm, false).value, /ngrav/)
})
test('Metal tops, clusters and Battle rings describe only what they have', () => {
  const labels = (d) => describe(normalize(d), true).map((r) => r.label)
  const top = labels({ ...initial, panel: plainPanel('compass') })
  assert.ok(top.includes('Metal top') && !top.includes('Center stone') && !top.includes('Hardness'))
  const cluster = labels({
    ...initial,
    cluster: { code: 'A120D', surround: 'cz', karat: 14, center: 'sim-ruby' },
  })
  assert.ok(cluster.includes('Cluster') && !cluster.includes('Hardness'))
  const battle = describe(normalize({ ...initial, family: 'battle' }), true)
  assert.equal(battle.find((r) => r.label === 'Metal').value, 'Ultrium')
  assert.ok(!battle.some((r) => r.label === 'Finish'))
})
test('Every unresolved charge becomes a question', () => {
  const ruby = selectStone(initial, getStone('ruby'))
  const order = normalize({
    ...ruby,
    gifts: [{ ...makeGift('pendant'), stone: 'onyx' }],
    rings: [startRing('gold')],
  })
  for (const d of [ruby, order, { ...initial, cut: 'diamond' }]) {
    const unknown = estimate(d).lines.filter((l) => l.amount === null)
    assert.ok(unknown.length)
    for (const row of unknown)
      assert.ok(questions(d).some((q) => q.includes(row.name) && q.includes('p. ' + row.page)))
    assert.equal(new Set(questions(d)).size, questions(d).length)
  }
  assert.ok(questions(initial).some((q) => q.includes('finger size')))
  assert.ok(!questions(initial).some((q) => q.includes('stones on display')))
  assert.ok(questions(ruby).some((q) => q.includes('stones on display')))
  const supplied = normalize({ ...ruby, source: 'cadet' })
  assert.ok(questions(supplied).some((q) => q.includes('Authorization Form')))
  const star = selectStone(initial, getStone('black-star-sapphire'))
  assert.ok(questions(star).some((q) => q.includes('star sapphire is available')))
  const mount = { style: 'crown', inset: 'diamond', weight: '1-2', grade: 'VS1' }
  assert.ok(questions(normalize({ ...initial, mount })).some((q) => q.includes('1/3 ct')))
  assert.ok(
    !questions(normalize({ ...initial, family: 'battle' })).some((q) => q.includes('gold prices')),
  )
})

test('Comparison aligns choices and marks differences', () => {
  const rows = compareRows([initial, normalize({ ...initial, karat: 18, divider: 'cz' })])
  const row = (label) => rows.find((r) => r.label === label)
  assert.deepEqual(row('Metal'), {
    label: 'Metal',
    values: ['14K yellow gold', '18K yellow gold'],
    differs: true,
  })
  assert.equal(row('Finish').differs, false)
  assert.equal(row('Base dividers').values[0], '—')
  assert.ok(rows.every((r) => r.values.length === 2))
  assert.equal(row('Extras'), undefined)
})
test('Comparison notices accessories that differ only in metal', () => {
  const pendant = makeGift('pendant')
  const rows = compareRows([
    { ...initial, gifts: [pendant] },
    { ...initial, gifts: [{ ...pendant, metal: 'silver', quantity: 2 }] },
    { ...initial, rings: [startRing('battle')] },
  ])
  const extras = rows.find((r) => r.label === 'Extras')
  assert.ok(extras.differs)
  assert.match(extras.values[1], /2 × Pendant.*Sterling silver/)
  assert.match(extras.values[2], /Battle Ring.*Ultrium/)
})
test('Comparison keeps every described choice', () => {
  const engraving = { ...emptyEngraving(), line1: 'DUTY' }
  const mount = { style: 'crown', inset: 'diamond', weight: '1-2', grade: 'VS1' }
  const inlay = { initials: 'A', font: 'block' }
  const cluster = { code: 'A120D', surround: 'cz', karat: 14, center: 'sim-ruby' }
  const designs = [
    { ...initial, engraving, mount, divider: 'cz', fitNote: '9' },
    { ...initial, inlay },
    { ...initial, panel: plainPanel('compass') },
    { ...initial, cluster },
  ].map(normalize)
  const labels = compareRows(designs).map((r) => r.label)
  for (const { label } of designs.flatMap((d) => describe(d, true)))
    assert.ok(labels.includes(label), label)
  assert.equal(new Set(labels).size, labels.length)
})
