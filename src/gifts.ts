import type { Design, Line } from './catalog'
import { codesFor, type Cluster } from './clusterPrices.ts'
import { carats, insetOptions, accentName, weightLabel, type Mount } from './extras.ts'
import { getStone, stones, cutNames, isStone, type Cut } from './stones.ts'

// Pages 14–15. The three columns are 10K, 10KW, sterling silver.
// Small oval pendant uses the miniature stone preview for comparison.
export const giftNames = {
  pendant: 'Pendant with chain',
  'crest-pendant': 'Crest pendant with chain',
  charm: 'Miniature charm',
  pin: 'Crest pin',
  'lapel-pin': 'Lapel pin',
  'tie-tack': 'Tie tack',
  'tie-clip': 'Tie clip',
  cufflinks: 'Cufflinks',
  'money-clip': 'Money clip',
  box: 'Wooden keepsake box',
  frame: 'USMA frame',
}
export const giftMetals = {
  yellow: '10K gold',
  white: '10K white gold',
  silver: 'Sterling silver',
  vermeil: 'Silver with vermeil',
}
export type GiftKind = keyof typeof giftNames
export type GiftMetal = keyof typeof giftMetals
export type Gift = {
  kind: GiftKind
  size: Design['size']
  metal: GiftMetal
  natural: boolean
  quantity: number
  stone?: string
  cut?: Cut
  cluster?: Cluster
  mount?: Mount
  initials?: string
  photo?: string
}
type Fees = [number, number, number]
const jewelry: Record<'large' | 'medium' | 'miniature', Fees> = {
  large: [518, 533, 162],
  medium: [504, 519, 161],
  miniature: [465, 480, 155],
}
const jewelryMetals: GiftMetal[] = ['yellow', 'white', 'silver']
const keepsakes: GiftKind[] = ['box', 'frame']
export const engravedGifts: GiftKind[] = ['pendant', 'charm', 'cufflinks']
export const closedGifts: GiftKind[] = ['tie-tack', 'lapel-pin', 'cufflinks']
export const ovalGifts: GiftKind[] = [
  'pendant',
  'tie-tack',
  'tie-clip',
  'lapel-pin',
  'charm',
  'cufflinks',
]
export const giftKinds = Object.keys(giftNames) as GiftKind[]
export const giftPage = (kind: GiftKind) =>
  ['pendant', 'box', 'tie-tack', 'tie-clip', 'money-clip'].includes(kind) ? 14 : 15
export const fixedGift = (kind: GiftKind) => keepsakes.includes(kind) || kind === 'money-clip'
export const giftFinishes = (kind: GiftKind) => !fixedGift(kind) && kind !== 'tie-clip'
export const giftSizes = (kind: GiftKind): Design['size'][] => {
  switch (kind) {
    case 'pendant':
      return ['large', 'medium', 'miniature']
    case 'crest-pendant':
      return ['large', 'miniature']
    case 'tie-tack':
    case 'cufflinks':
      return ['medium']
    case 'tie-clip':
    case 'lapel-pin':
    case 'charm':
      return ['miniature']
    default:
      return ['large']
  }
}
export const giftSizeName = (kind: GiftKind, size: Gift['size']) =>
  size === 'large' ? 'Large' : size === 'medium' ? 'Medium' : kind === 'pendant' ? 'Small' : 'Miniature'
export const giftMetalChoices = (kind: GiftKind): GiftMetal[] =>
  kind === 'tie-clip' ? ['silver', 'vermeil'] : fixedGift(kind) ? ['silver'] : jewelryMetals
export const makeGift = (kind: GiftKind): Gift => ({
  kind,
  size: giftSizes(kind)[0],
  metal: giftMetalChoices(kind)[0],
  natural: false,
  quantity: 1,
})
export function baseGift(g: Gift): number {
  const col = jewelryMetals.indexOf(g.metal)
  switch (g.kind) {
    case 'box':
      return 79
    case 'frame':
      return 95
    case 'money-clip':
      return 195
    case 'tie-clip':
      return 175
    case 'pendant':
      return jewelry[g.size][col]
    case 'crest-pendant':
      return (g.size === 'large' ? [845, 860, 175] : [840, 855, 175])[col]
    case 'cufflinks':
      return [1195, 1210, 295][col]
    default:
      return [495, 510, 175][col]
  }
}
export const giftStones = (kind: GiftKind, cluster = false) =>
  stones.filter(
    (s) =>
      (!closedGifts.includes(kind) || !s.transparent) &&
      (!cluster || s.family === 'Genuine' || s.family === 'Synthetic'),
  )
export const giftCanMount = (id: string) => id === 'onyx' || id === 'hematite' || getStone(id).page === 7
export function normalizeGift(item: Gift): Gift {
  const g = makeGift(item.kind)
  if (giftSizes(g.kind).includes(item.size)) g.size = item.size
  if (giftMetalChoices(g.kind).includes(item.metal)) g.metal = item.metal
  g.natural = giftFinishes(g.kind) && item.natural
  g.quantity =
    Number.isSafeInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 9999
      ? item.quantity
      : 1
  if (g.kind === 'frame' && item.photo) g.photo = item.photo
  if (engravedGifts.includes(g.kind) && item.initials !== undefined)
    g.initials = Array.from(item.initials).slice(0, 3).join('')
  if (!ovalGifts.includes(g.kind)) return g
  if (item.cluster) {
    const c = { ...item.cluster }
    if (!giftStones(g.kind, true).some((s) => s.id === c.center)) c.center = 'sim-ruby'
    const codes = codesFor(g.size)
    if (!codes.includes(c.code)) c.code = codes[0]
    if (![10, 14, 18].includes(c.karat)) c.karat = 10
    if (c.surround !== 'diamond') c.surround = 'cz'
    g.cluster = c
  } else if (item.stone && isStone(item.stone) && giftStones(g.kind).some((s) => s.id === item.stone)) {
    g.stone = item.stone
    const cuts = getStone(g.stone).cuts
    g.cut = item.cut && cuts.includes(item.cut) ? item.cut : cuts[0]
    if (item.mount && giftCanMount(g.stone) && g.cut === 'smooth') {
      const m = { ...item.mount }
      if (m.style !== 'royal') m.style = 'crown'
      if (!insetOptions(m.style).includes(m.inset)) m.inset = 'cz'
      if (m.inset !== 'diamond' || m.grade !== 'SI1') m.grade = 'VS1'
      const sizes = carats(g.size)
      if (!sizes.includes(m.weight)) m.weight = sizes[0]
      g.mount = m
    }
  }
  return g
}
export const giftTitle = (g: Gift) =>
  giftNames[g.kind] + (giftSizes(g.kind).length > 1 ? ' · ' + giftSizeName(g.kind, g.size) : '')
export function giftSetting(g: Gift) {
  if (!g.cluster && !g.stone) return ''
  const c = g.cluster,
    m = g.mount,
    s = getStone(c ? c.center : g.stone!)
  const label = s.family + ' ' + s.name
  return c
    ? c.code +
        ' · ' +
        c.karat +
        'KW · ' +
        (c.surround === 'cz' ? 'CZ' : 'Diamond') +
        ' cluster · ' +
        label
    : label +
        ' · ' +
        cutNames[g.cut!] +
        (m
          ? ' · ' +
            (m.style === 'royal' ? 'Royal' : 'Crown') +
            ' with ' +
            weightLabel(m.weight) +
            ' ' +
            accentName(m.inset) +
            (m.inset === 'diamond' ? ' ' + m.grade : '')
          : '')
}
export function giftLines(g: Gift): Line[] {
  const page = giftPage(g.kind)
  const items: Line[] = []
  const title = (g.quantity > 1 ? g.quantity + ' × ' : '') + giftTitle(g)
  const add = (name: string, amount: number | null, pageRef = page) =>
    items.push({ name, page: pageRef, amount: amount === null ? null : amount * g.quantity })
  add(title + (keepsakes.includes(g.kind) ? '' : ' · ' + giftMetals[g.metal]), baseGift(g))
  if (g.natural) add('Natural finish · ' + title, 20, 14)
  // Page 14 excludes stones. The ring price tables do not give accessory
  // setting sizes, labor or a cufflink multiplier. Keep all options visible.
  const setting = giftSetting(g)
  if (setting) add(giftNames[g.kind] + ' · ' + setting, null, 14)
  if (g.initials !== undefined) add(giftNames[g.kind] + ' · engraving', null)
  return items
}
export const giftSubtotal = (g: Gift) => giftLines(g).reduce((sum, row) => sum + (row.amount ?? 0), 0)
export function encodeGifts(gifts: Gift[] | undefined) {
  return (gifts ?? [])
    .map((g) => {
      const c = g.cluster,
        m = g.mount
      const fields = [
        g.kind,
        g.size,
        g.metal,
        g.natural ? 'n' : 'a',
        g.quantity,
        g.initials !== undefined ? 'e' : '_',
      ]
      if (c) fields.push('cluster', c.code, c.karat, c.surround, c.center)
      else if (g.stone) {
        fields.push('stone', g.stone, g.cut!)
        if (m) fields.push(m.style, m.inset, m.grade, m.weight)
      }
      return '+' + fields.join('.')
    })
    .join('')
}
export function decodeGift(part: string): Gift | null {
  const [kind, size, metal, finish, count, engraved, mode, a, b, c, d, grade, weight] = part.split('.')
  if (!Object.hasOwn(giftNames, kind)) return null
  const g: Gift = {
    kind: kind as GiftKind,
    size: size as Gift['size'],
    metal: metal as GiftMetal,
    natural: finish === 'n',
    quantity: Number(count),
  }
  if (engraved === 'e') g.initials = ''
  if (mode === 'cluster') g.cluster = { code: a, karat: Number(b), surround: c, center: d } as Cluster
  if (mode === 'stone') {
    g.stone = a
    g.cut = b as Cut
    if (c) g.mount = { style: c, inset: d, grade, weight } as Mount
  }
  const result = normalizeGift(g)
  return encodeGifts([result]) === '+' + part ? result : null
}
export function sampleGift(kind: GiftKind) {
  const g = makeGift(kind)
  const stone = (
    {
      pendant: 'amethyst-medium',
      'lapel-pin': 'sim-golden-sapphire',
      'tie-clip': 'cz-white',
      charm: 'sim-blue-spinel',
      cufflinks: 'onyx',
    } as Partial<Record<GiftKind, string>>
  )[kind]
  if (kind === 'tie-tack')
    return normalizeGift({
      ...g,
      metal: 'silver',
      cluster: { code: 'A222D', center: 'onyx', karat: 10, surround: 'diamond' },
    })
  if (kind === 'crest-pendant' || kind === 'pin') g.metal = 'silver'
  if (kind === 'tie-clip') g.metal = 'vermeil'
  return normalizeGift({ ...g, stone })
}
