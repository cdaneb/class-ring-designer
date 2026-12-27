import {
  capital,
  estimate,
  finishLabels,
  inlayStyles,
  measurements,
  metalLabel,
  stoneLabel,
  styleName,
  type Design,
} from './catalog.ts'
import { accentName, mountName, weightLabel } from './extras.ts'
import { giftMetals, giftSetting, giftTitle, type Gift } from './gifts.ts'
import { hardness } from './guide.ts'
import { panelNames, type Panel } from './panels.ts'
import { lettering, type Engraving } from './personalization.ts'
import { cutNames } from './stones.ts'

// Plain-language choices for the order summary and comparison. Without personal
// details, keep the treatment that affects the order and leave out its words.
export type Detail = { label: string; value: string }
const join = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' · ')
const quote = (text: string) => '“' + text + '”'
const attached = 'Custom artwork attached in the app'

function panelText(p: Panel, d: Design, personal: boolean) {
  const mark = {
    plain: 'Plain',
    english: 'Old English lettering',
    antique: 'Antique Old English lettering',
    custom: 'Custom crest or design',
  }[p.mark]
  return p.style === 'domed'
    ? join(
        'Domed ' + metalLabel({ ...d, karat: p.karat ?? d.karat }),
        mark,
        personal && p.initials && quote(p.initials),
        p.mark === 'custom' && d.artwork && attached,
      )
    : join(
        panelNames[p.style],
        (p.karat ?? d.karat) + 'K ' + (p.white ? 'white gold' : 'gold'),
        accentName(p.accent) + ' accent',
      )
}
function engravingText(e: Engraving, personal: boolean) {
  if (e.style === 'facsimile') return join(lettering[e.style], e.image && attached)
  return join(
    lettering[e.style],
    e.second && 'Two lines',
    ...(personal ? [e.line1, e.line2].filter((line) => line.trim()).map(quote) : []),
  )
}
export function describe(d: Design, personal: boolean): Detail[] {
  const rows: Detail[] = []
  const add = (label: string, value: string) => rows.push({ label, value })
  add('Ring', styleName(d))
  add('Size', capital(d.size) + ' · ' + measurements[d.size] + ' mm')
  add('Metal', metalLabel(d))
  if (d.family === 'gold') add('Finish', finishLabels[d.finish])
  if (d.panel) add('Metal top', panelText(d.panel, d, personal))
  else if (d.cluster) {
    const { code, karat, surround } = d.cluster
    const stones = surround === 'diamond' ? 'Diamonds' : 'Cubic zirconia'
    add(
      'Cluster',
      join(code, karat + 'K white gold', stones, stoneLabel({ ...d, cluster: undefined }) + ' center'),
    )
  } else {
    add(
      'Center stone',
      join(stoneLabel(d), cutNames[d.cut], d.source === 'cadet' && 'Supplied by the cadet'),
    )
    const h = hardness(d.stone)
    add('Hardness', h ? (h.page === 7 ? 'Generally ' : '') + h.value : 'Not listed in the catalog')
  }
  add('Back', capital(d.back))
  add('Palmside', capital(d.palm))
  if (d.mount)
    add(
      'Setting',
      join(
        mountName(d.mount),
        accentName(d.mount.inset),
        weightLabel(d.mount.weight),
        d.mount.inset === 'diamond' && d.mount.grade,
      ),
    )
  if (d.divider) add('Base dividers', accentName(d.divider))
  if (d.inlay)
    add(
      'Gold inlay',
      join(inlayStyles[d.inlay.font], personal && d.inlay.initials && quote(d.inlay.initials)),
    )
  if (d.engraving) add('Inside engraving', engravingText(d.engraving, personal))
  if (personal && d.fitNote) add('Finger size', d.fitNote)
  return rows
}
export const describeGift = (g: Gift, personal: boolean): Detail => ({
  label: (g.quantity > 1 ? g.quantity + ' × ' : '') + giftTitle(g),
  value: join(
    g.kind === 'box' || g.kind === 'frame' ? 'As shown in the catalog' : giftMetals[g.metal],
    g.natural && 'Natural finish',
    giftSetting(g),
    g.initials !== undefined && (personal && g.initials ? 'Engraved ' + quote(g.initials) : 'Engraved'),
    g.photo && 'Photo added in the app',
  ),
})

// What to settle at the order session, for the ring, accessories and extra rings.
export function questions(d: Design): string[] {
  const rings = [d, ...(d.rings ?? []).map((r) => r.item)]
  const stones = [
    ...rings.map((r) => (r.panel ? 'onyx' : r.stone)),
    ...(d.gifts ?? []).map((g) => g.cluster?.center ?? g.stone ?? 'onyx'),
  ]
  const insets = [...rings, ...(d.gifts ?? [])].map((item) => item.mount)
  const list = estimate(d)
    .lines.filter((l) => l.amount === null)
    .map(
      ({ name, page }) =>
        (name.startsWith('Confirm ') ? name : 'Confirm the price: ' + name) + ' (p. ' + page + ').',
    )
  list.push('Confirm my finger size and hand with a sizing sample (p. 4).')
  if (stones.some((id) => id !== 'onyx'))
    list.push('Compare my stone with the actual stones on display (p. 7).')
  if (rings.some((r) => r.source === 'cadet'))
    list.push('Get the Authorization Form and confirm the stone’s arrival deadline (p. 11).')
  if (stones.includes('black-star-sapphire'))
    list.push('Confirm that black star sapphire is available (p. 9).')
  if (insets.some((m) => m?.inset === 'diamond' && m.weight === '1-2'))
    list.push('Ask about breakage coverage. The catalog’s free replacement stops at 1/3 ct (p. 2).')
  if (rings.some((r) => r.family === 'gold'))
    list.push('Ask whether gold prices have changed since this estimate (p. 5).')
  return [...new Set(list)]
}

const order = [
  'Ring',
  'Size',
  'Metal',
  'Finish',
  'Metal top',
  'Cluster',
  'Center stone',
  'Hardness',
  'Back',
  'Palmside',
  'Setting',
  'Base dividers',
  'Gold inlay',
  'Inside engraving',
  'Finger size',
  'Extras',
]
function extrasText(d: Design) {
  const rings = (d.rings ?? []).map(({ item, quantity }) => ({
    label: (quantity > 1 ? quantity + ' × ' : '') + styleName(item),
    value: join(
      ...describe(item, true)
        .slice(1)
        .map((r) => r.value),
    ),
  }))
  return [...(d.gifts ?? []).map((g) => describeGift(g, true)), ...rings]
    .map((r) => r.label + ' (' + r.value + ')')
    .join('; ')
}
export function compareRows(designs: Design[]) {
  const columns = designs.map(
    (d) =>
      new Map([
        ...describe(d, true).map((r): [string, string] => [r.label, r.value]),
        ['Extras', extrasText(d)],
      ]),
  )
  return order
    .filter((label) => columns.some((c) => c.get(label)))
    .map((label) => {
      const values = columns.map((c) => c.get(label) || '—')
      return { label, values, differs: values.some((v) => v !== values[0]) }
    })
}
