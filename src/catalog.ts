// Edition: Herff Jones USMA Class of 2028. Amounts in whole USD.
// Position in the size tuples is always Large, Medium, Miniature.
import { normalizeGift, giftLines, encodeGifts, decodeGift, type Gift } from './gifts.ts'
import {
  cleanEngraving,
  engravingPrice,
  engravingTag,
  parseEngraving,
  type Engraving,
  type Artwork,
} from './personalization.ts'
import { extraLines, acceptsMount, dividerOptions, carats, insetOptions, type Mount } from './extras.ts'
import { normalizePanel, panelNames, panelLines, type Panel } from './panels.ts'
import { clusterPrice, codesFor, type Cluster } from './clusterPrices.ts'
import { getStone, stones, cutNames, battleEligible, type Stone, type Cut } from './stones.ts'

export const choices = {
  family: ['gold', 'battle'],
  size: ['large', 'medium', 'miniature'],
  karat: [10, 14, 18],
  metal: ['yellow', 'white'],
  finish: ['dark', 'medium', 'natural', 'brilliant'],
  stone: stones.map((s) => s.id),
  cut: Object.keys(cutNames) as Cut[],
  back: ['closed', 'open'],
  palm: ['smooth', 'sculptured'],
  source: ['catalog', 'cadet'],
} as const
export const inlayStyles = { block: 'Block', english: 'Old English', script: 'Script' }
export type Inlay = { initials: string; font: keyof typeof inlayStyles }
export const clusterCenters = stones.filter((s) => s.family === 'Synthetic' || s.family === 'Genuine')
export type Design = { -readonly [K in keyof typeof choices]: (typeof choices)[K][number] } & {
  mount?: Mount
  divider?: string
  cluster?: Cluster
  inlay?: Inlay
  panel?: Panel
  engraving?: Engraving
  artwork?: Artwork
  gifts?: Gift[]
  fitNote?: string
  rings?: AdditionalRing[]
}
export type AdditionalRing = { item: Design; quantity: number }
export function startRing(family: Design['family']): AdditionalRing {
  const item = normalize({ ...initial, family, size: family === 'battle' ? 'large' : 'miniature' })
  return { item, quantity: 1 }
}
export const initial: Design = {
  family: 'gold',
  size: 'large',
  karat: 14,
  metal: 'yellow',
  finish: 'dark',
  stone: 'onyx',
  cut: 'smooth',
  back: 'closed',
  palm: 'smooth',
  source: 'catalog',
}
export const finishLabels = {
  dark: 'Dark Antique',
  medium: 'Medium Antique',
  natural: 'Natural',
  brilliant: 'Brilliant',
}
export const measurements = { large: '12 × 10', medium: '10 × 8', miniature: '7 × 5' }
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const metalLabel = (d: Design) =>
  d.family === 'battle' ? 'Ultrium' : d.karat + 'K ' + d.metal + ' gold'
export const money = (n: number) =>
  n.toLocaleString('en-US', { currency: 'USD', style: 'currency', maximumFractionDigits: 0 })
export const styleName = (d: Design) =>
  d.family === 'battle'
    ? 'Battle Ring'
    : d.size === 'miniature'
      ? 'Miniature Ring'
      : 'Official Class Ring'
export const panelStone = (d: Design) =>
  !d.cluster && d.stone === 'black-star-sapphire' && d.size === 'large'
export function stoneLabel(d: Design) {
  if (d.panel) return panelNames[d.panel.style] + ' top'
  const s = getStone(d.stone)
  const prefix = s.family === 'Synthetic' ? 'Synthetic ' : ''
  const suffix = s.family === 'Cubic zirconia' ? ' CZ' : panelStone(d) ? ' panel' : ''
  return (d.cluster ? d.cluster.code + ' · ' : '') + prefix + s.name + suffix
}
export const acceptsInlay = (d: Design) =>
  !d.cluster && !d.panel && d.family === 'gold' && d.source === 'catalog' && getStone(d.stone).page === 7
export const acceptsDivider = (d: Design) =>
  d.family === 'gold' && !['A300', 'A308'].includes(d.cluster?.code ?? '')
export const canSupply = (d: Design) =>
  !d.cluster &&
  !d.panel &&
  d.family === 'gold' &&
  d.size !== 'miniature' &&
  getStone(d.stone).family === 'Genuine' &&
  !panelStone(d)
export function availableCuts(d: Design): readonly Cut[] {
  return d.family === 'battle' ? ['smooth'] : getStone(d.stone).cuts
}
export function normalize(input: Design): Design {
  const d = { ...input }
  if (!d.panel || d.family !== 'gold') delete d.panel
  else {
    d.panel = normalizePanel(d.panel)
    d.stone = 'onyx'
    d.cut = 'smooth'
    d.source = 'catalog'
    delete d.cluster
  }
  if (d.family !== 'gold' || !d.cluster || !clusterCenters.some((s) => s.id === d.cluster?.center))
    delete d.cluster
  else {
    const c = { ...d.cluster }
    const codes = codesFor(d.size)
    if (!codes.includes(c.code)) c.code = codes[0]
    d.cluster = c
    d.stone = c.center
    d.cut = getStone(c.center).cuts[0]
    d.source = 'catalog'
  }
  if (!d.inlay || !acceptsInlay(d) || d.mount || !['smooth', 'smooth-sunburst'].includes(d.cut))
    delete d.inlay
  if (d.family === 'battle') {
    d.karat = 14
    d.metal = 'white'
    d.finish = 'dark'
    d.back = 'closed'
    if (!battleEligible(getStone(d.stone))) d.stone = 'onyx'
  }
  if (d.metal === 'white' && (d.finish === 'medium' || d.finish === 'brilliant')) d.finish = 'dark'
  if (getStone(d.stone).transparent) d.back = 'open'
  if (!canSupply(d)) d.source = 'catalog'
  const cuts = availableCuts(d)
  if (!cuts.includes(d.cut)) d.cut = cuts[0]
  if (!d.divider || !acceptsDivider(d) || !dividerOptions.includes(d.divider)) delete d.divider
  if (!d.mount || !acceptsMount(d) || d.cut !== 'smooth') delete d.mount
  else {
    const m = { ...d.mount }
    if (!carats(d.size).includes(m.weight)) m.weight = carats(d.size)[0]
    if (!insetOptions(m.style).includes(m.inset)) m.inset = 'cz'
    if (m.inset !== 'diamond') m.grade = 'VS1'
    d.mount = m
  }
  // Only one level of additional rings. This keeps each item's constraints,
  // fees and private fields independent of the primary ring.
  if (d.rings?.length) {
    d.rings = d.rings.map(({ item, quantity }) => ({
      item: normalize({
        ...item,
        rings: undefined,
        gifts: undefined,
        size: item.family === 'gold' ? 'miniature' : item.size,
      }),
      quantity: Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 9999 ? quantity : 1,
    }))
  } else delete d.rings
  if (d.fitNote) d.fitNote = d.fitNote.slice(0, 60)
  else delete d.fitNote
  if (d.gifts?.length) d.gifts = d.gifts.map(normalizeGift)
  else delete d.gifts
  if (d.engraving) d.engraving = cleanEngraving(d.engraving, d)
  else delete d.engraving
  if (!d.artwork || d.panel?.mark !== 'custom') delete d.artwork
  return d
}
export function selectStone(d: Design, next: Stone): Design {
  const before = getStone(d.stone)
  // Keep a selected cut when comparing simulated colors, including the three plain Black Spinel cuts.
  const cut =
    d.mount && next.cuts.includes('smooth')
      ? 'smooth'
      : before.page === 7 && next.page === 7
        ? next.cuts.includes(d.cut)
          ? d.cut
          : (d.cut.replace('-sunburst', '') as Cut)
        : next.cuts[0]
  return normalize({
    ...d,
    cluster: undefined,
    panel: undefined,
    stone: next.id,
    cut,
    source: next.id === d.stone ? d.source : 'catalog',
  })
}
export interface Line {
  name: string
  amount: number | null
  page: number
  section?: string
}
export const sizeIndex = (d: Design) => choices.size.indexOf(d.size)
export function stoneCharge(d: Design): Line {
  const s = getStone(d.stone)
  const name = stoneLabel(d) + ' · ' + cutNames[d.cut]
  if (d.family === 'battle') return { name, page: 6, amount: 0 }
  if (d.source === 'cadet') return { name: 'Cadet-supplied stone · setting fee', page: 11, amount: 150 }
  if (panelStone(d))
    return { name: stoneLabel(d), page: 13, amount: { 10: 1155, 14: 1177, 18: 1207 }[d.karat] }
  if (s.page === 7) return { name, page: 7, amount: d.cut === 'imperial' || d.cut === 'smooth' ? 0 : 62 }
  return { name, page: s.page, amount: s.costs[sizeIndex(d)] }
}
export const onyxCutCharge = 'Confirm onyx cut charge'
export function ringLines(input: Design): Line[] {
  const d = normalize(input)
  const size = sizeIndex(d)
  const base = {
    closed: [
      { 10: 2195, 14: 3490, 18: 4495 },
      { 10: 1360, 14: 2090, 18: 2745 },
      { 10: 875, 14: 1245, 18: 1645 },
    ],
    open: [
      { 10: 2085, 14: 3110, 18: 4275 },
      { 10: 1310, 14: 2050, 18: 2675 },
      { 10: 850, 14: 1220, 18: 1620 },
    ],
  }
  const rows: Line[] =
    d.family === 'battle'
      ? [{ name: capital(d.size) + ' Ultrium · closed back', page: 6, amount: [260, 245, 240][size] }]
      : [
          {
            name: capital(d.size) + ', ' + d.karat + 'K, ' + d.back + ' back',
            amount: base[d.back][size][d.karat],
            page: size === 2 ? 15 : 5,
          },
          {
            name: capital(d.metal) + ' gold',
            amount: d.metal === 'white' ? 60 : 0,
            page: size === 2 ? 15 : 4,
          },
          size === 2 && d.finish === 'natural'
            ? { name: 'Natural finish · confirm Miniature rate', amount: null, page: 14 }
            : {
                name: finishLabels[d.finish],
                amount: { dark: 0, medium: 0, natural: 45, brilliant: 50 }[d.finish],
                page: 5,
              },
        ]
  if (d.panel) rows.push(...panelLines(d.panel, size, d.karat))
  else if (d.cluster) {
    const c = d.cluster,
      s = getStone(c.center)
    const synthetic = s.page === 7 || s.id === 'star-sapphire'
    const surround = c.surround === 'diamond' ? 'Diamond' : 'CZ'
    const title = c.code + ' · ' + c.karat + 'KW · ' + surround + ' cluster'
    // The printed cluster prices all include a synthetic center. There
    // is no known separate mount price for genuine-center arrangements.
    if (!synthetic) rows.push({ name: title + ' with genuine ' + s.name, page: 13, amount: null })
    else {
      rows.push({ name: title, amount: clusterPrice(c), page: 12 })
      const star = s.id === 'star-sapphire'
      rows.push({
        name: 'Synthetic ' + s.name,
        page: 12,
        amount: !star ? 0 : c.surround === 'cz' ? 221 : null,
      })
    }
  } else rows.push(stoneCharge(d))
  if (d.inlay) rows.push({ name: 'Gold inlay · ' + inlayStyles[d.inlay.font], page: 10, amount: 40 })
  // The smooth onyx is explicitly included on p. 5. Page 9 depicts two
  // additional cuts without specifying whether the p. 7 synthetic fee applies.
  if (d.stone === 'onyx' && d.cut !== 'smooth' && d.source === 'catalog')
    rows.push({ name: onyxCutCharge, page: 9, amount: null })
  rows.push({ name: capital(d.palm) + ' palmside', amount: d.palm === 'smooth' ? 0 : 55, page: 5 })
  return rows.concat(extraLines(d), engravingPrice(d))
}
export function lineItems(d: Design): Line[] {
  const items = normalize(d)
  const additional = (items.rings ?? []).flatMap(({ item, quantity }, i) =>
    ringLines(item).map((row, j) => ({
      ...row,
      amount: row.amount === null ? null : row.amount * quantity,
      name: j
        ? row.name
        : (quantity > 1 ? quantity + ' × ' : '') + styleName(item) + ' ' + (i + 1) + ' · ' + row.name,
      section: j ? undefined : styleName(item),
    })),
  )
  return ringLines(items).concat((items.gifts ?? []).flatMap(giftLines), additional)
}
export function estimate(d: Design) {
  const lines = lineItems(d)
  const subtotal = lines.reduce((sum, line) => sum + (line.amount ?? 0), 0)
  const quote = lines.some((l) => l.amount === null)
  return { lines, subtotal, quote, total: quote ? null : subtotal }
}
export const price = (d: Design) => estimate(d).total

const fields: (keyof typeof choices)[] = [
  'family',
  'size',
  'karat',
  'metal',
  'finish',
  'stone',
  'cut',
  'back',
  'palm',
  'source',
]
export function serialize(d: Design, includeInitials = false): string {
  const url = '#v2/' + fields.map((k) => d[k]).join('/')
  const m = d.mount
  const c = d.cluster
  const p = d.panel
  const special = p
    ? '~panel/' +
      [
        p.style,
        p.white ? 'white' : 'gold',
        p.accent,
        p.mark,
        includeInitials ? p.initials : '_'.repeat(p.initials.length),
        ...(p.karat ? [p.karat] : []),
      ].join('/')
    : c
      ? '~cluster/' + [c.code, c.surround, c.karat].join('/')
      : d.inlay
        ? '~inlay/' + d.inlay.font + '/' + (includeInitials ? d.inlay.initials : '')
        : ''
  return (
    url +
    (d.divider || m ? '/' + (d.divider ?? 'stars') : '') +
    (m ? '/' + [m.style, m.inset, m.weight, m.grade].join('/') : '') +
    special +
    engravingTag(d.engraving) +
    encodeGifts(d.gifts) +
    (d.rings ?? [])
      .map(
        ({ item, quantity }) =>
          '*' +
          quantity +
          '.' +
          serialize({ ...item, rings: undefined, gifts: undefined }, includeInitials).slice(4),
      )
      .join('')
  )
}
export function parseDesign(hash: string): Design | null {
  if (typeof hash !== 'string') return null
  const [base, ...extraRings] = hash.split('*')
  if (extraRings.length) {
    if (!base.startsWith('#v2/')) return null
    const result = parseDesign(base)
    if (!result) return null
    result.rings = []
    for (const part of extraRings) {
      const split = part.indexOf('.')
      if (split < 1 || split > 4 || part.includes('+')) return null
      const quantity = Number(part.slice(0, split))
      const item = parseDesign('#v2/' + part.slice(split + 1))
      if (
        !item ||
        item.gifts ||
        item.rings ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 9999 ||
        (item.family === 'gold' && item.size !== 'miniature')
      )
        return null
      result.rings.push({ quantity, item })
    }
    return serialize(result, true) === hash ? result : null
  }
  const [ring, ...items] = hash.split('+')
  const [main, engraving] = ring.split('!')
  const chunks = main.split('~')
  if (chunks.length > 2) return null
  const [version, ...v] = chunks[0].split('/')
  if (version === '#v1') {
    if (engraving !== undefined || items.length) return null
    const [k, m, f, s, shade, back, palm] = v
    if (
      chunks.length !== 1 ||
      v.length !== 7 ||
      !['onyx', 'amethyst'].includes(s) ||
      !['light', 'medium', 'dark'].includes(shade)
    )
      return null
    return parseDesign(
      [
        '#v2',
        'gold',
        'large',
        k,
        m,
        f,
        s === 'onyx' ? s : 'amethyst-' + shade,
        s === 'onyx' ? 'smooth' : 'faceted',
        back,
        palm,
        'catalog',
      ].join('/'),
    )
  }
  if (version !== '#v2' || ![0, 1, 5].includes(v.length - fields.length)) return null
  const result = { ...initial }
  for (const [i, key] of fields.entries()) {
    const value = choices[key].find((o) => String(o) === v[i])
    if (value === undefined) return null
    Object.assign(result, { [key]: value })
  }
  const [divider, style, inset, weight, grade] = v.slice(fields.length)
  if (divider && divider !== 'stars') result.divider = divider
  if (style) {
    if (!['crown', 'royal'].includes(style) || !['VS1', 'SI1'].includes(grade)) return null
    result.mount = { style, inset, weight, grade } as Mount
  }
  if (chunks.length === 2) {
    const [kind, a, b, k, mark, letters, panelKarat] = chunks[1].split('/')
    if (
      kind === 'panel' &&
      Object.hasOwn(panelNames, a) &&
      ['white', 'gold'].includes(b) &&
      ['plain', 'english', 'antique', 'custom'].includes(mark) &&
      typeof letters === 'string' &&
      /^(?:[A-Z]{0,3}|_{1,3})$/.test(letters)
    ) {
      result.panel = { style: a, white: b === 'white', accent: k, mark, initials: letters } as Panel
      if (panelKarat) {
        const karat = choices.karat.find((k) => String(k) === panelKarat)
        if (!karat) return null
        result.panel.karat = karat
      }
    } else if (kind === 'cluster' && (b === 'diamond' || b === 'cz')) {
      const karat = choices.karat.find((n) => String(n) === k)
      if (!karat) return null
      result.cluster = { code: a, surround: b, karat, center: result.stone }
    } else if (
      kind === 'inlay' &&
      Object.hasOwn(inlayStyles, a) &&
      typeof b === 'string' &&
      /^[A-Z]{0,3}$/.test(b)
    ) {
      result.inlay = { font: a as Inlay['font'], initials: b }
    } else return null
  }
  if (engraving !== undefined) {
    const e = parseEngraving(engraving)
    if (!e) return null
    result.engraving = e
  }
  if (items.length) {
    result.gifts = []
    for (const item of items) {
      const gift = decodeGift(item)
      if (!gift) return null
      result.gifts.push(gift)
    }
  }
  return serialize(normalize(result), true) === hash ? result : null
}
