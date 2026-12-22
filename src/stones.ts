// Prices are catalog additions in USD, in Large / Medium / Miniature order.
// A null price is quote-only and must not be presented as a zero-cost option.
export const cutNames = {
  imperial: 'Imperial',
  'imperial-sunburst': 'Imperial Sunburst',
  diamond: 'Diamond Faceted',
  'diamond-sunburst': 'Diamond Sunburst',
  smooth: 'Smooth',
  'smooth-sunburst': 'Smooth Sunburst',
  faceted: 'Faceted',
}
export type Cut = keyof typeof cutNames
export const categories = ['Genuine', 'Synthetic', 'Semi-precious', 'Granite', 'Cubic zirconia'] as const
export type Category = (typeof categories)[number]
export type Costs = readonly [number | null, number | null, number | null]
export type Stone = {
  id: string
  name: string
  color: string
  family: Category
  page: 7 | 8 | 9
  costs: Costs
  cuts: readonly Cut[]
  transparent?: boolean
  month?: string
  variant?: string
  series?: string
}
const solidCuts: Cut[] = ['smooth', 'imperial', 'diamond']
const syntheticCuts: Cut[] = [
  'imperial',
  'imperial-sunburst',
  'diamond',
  'diamond-sunburst',
  'smooth',
  'smooth-sunburst',
]
const months =
  'January February March April May June July August September October November December'.split(' ')
const sim = [
  ['garnet', 'Garnet', '#942032'],
  ['ultralite', 'Ultralite', '#70378e'],
  ['aquamarine', 'Aquamarine', '#6dabda'],
  ['white-sapphire', 'White Sapphire', '#f8f3fb'],
  ['emerald', 'Emerald', '#147340'],
  ['alexandrite', 'Alexandrite', '#965796'],
  ['ruby', 'Ruby', '#de142d'],
  ['peridot', 'Peridot', '#b7d565'],
  ['blue-spinel', 'Blue Spinel', '#355cc8'],
  ['pink-sapphire', 'Pink Sapphire', '#f44591'],
  ['golden-sapphire', 'Golden Sapphire', '#ff841e'],
  ['blue-zircon', 'Blue Zircon', '#267ba5'],
  ['dark-blue-spinel', 'Dark Blue Spinel', '#25417f'],
  ['padparadscha', 'Padparadscha', '#ff442b'],
  ['teal', 'Teal', '#108582'],
  ['blue-sapphire', 'Blue Sapphire', '#182c66'],
  ['tourmaline', 'Tourmaline', '#38523e'],
  ['green-sapphire', 'Green Sapphire', '#0f9c59'],
  ['black-spinel', 'Black Spinel', '#121017'],
]
const cz = [
  ['lavender', 'Lavender', '#bc75c0'],
  ['verde-green', 'Verde Green', '#d7bf23'],
  ['emerald-green', 'Emerald Green', '#08743b'],
  ['pink', 'Pink', '#eba6bf'],
  ['white', 'White', '#fafaff'],
  ['ruby-red', 'Ruby Red', '#af0f20'],
  ['ice-blue', 'Ice Blue', '#26bded'],
  ['crystal-blue', 'Crystal Blue', '#194f92'],
  ['yellow', 'Yellow', '#aa5d18'],
]
const p1: Costs = [113, 98, 98],
  p2: Costs = [185, 144, 144]
const semi: [string, string, string, Costs][] = [
  ['pearl', 'Pearl', '#e7d8c9', p1],
  ['carnelian', 'Carnelian', '#aa2118', p1],
  ['jasper', 'Jasper', '#76352b', p1],
  ['brown-tiger-eye', 'Brown Tiger Eye', '#a95825', p2],
  ['black-jade', 'Black Jade', '#241f23', p2],
  ['jade', 'Jade', '#4f632e', p2],
  ['bloodstone', 'Bloodstone', '#1a3735', p2],
  ['hematite', 'Hematite', '#494448', p2],
  ['turquoise', 'Turquoise', '#47afb2', p2],
  ['lapis-lazuli', 'Lapis Lazuli', '#203986', [50, 19, 98]],
  ['cats-eye', 'Cat’s Eye', '#c77a25', p2],
  ['marble', 'Marble', '#eadbc0', p1],
]
function natural(
  id: string,
  name: string,
  color: string,
  costs: Costs,
  series?: string,
  variant?: string,
): Stone {
  return {
    id,
    name,
    color,
    family: 'Genuine',
    page: 9,
    costs,
    transparent: true,
    cuts: ['faceted'],
    series,
    variant,
  }
}
export const stones: Stone[] = [
  {
    id: 'onyx',
    name: 'Black onyx',
    color: '#100e10',
    family: 'Genuine',
    page: 9,
    costs: [0, 0, 0],
    cuts: solidCuts,
  },
  natural('amethyst-light', 'Light amethyst', '#c490d6', [40, 35, 67], 'Amethyst', 'Light'),
  natural('amethyst-medium', 'Medium amethyst', '#8743a2', [286, 228, 174], 'Amethyst', 'Medium'),
  natural('amethyst-dark', 'Dark amethyst', '#50205a', [390, 273, 253], 'Amethyst', 'Dark'),
  natural('citrine-light', 'Light citrine', '#f3cf8d', [40, 15, 46], 'Citrine', 'Light'),
  natural('citrine-medium', 'Medium citrine', '#e79b41', [113, 72, 57], 'Citrine', 'Medium'),
  natural('citrine-dark', 'Dark citrine', '#bd5b18', [298, 267, 198], 'Citrine', 'Dark'),
  natural('blue-topaz-light', 'Light blue topaz', '#63afd6', [35, 15, 139], 'Blue topaz', 'Light'),
  natural('blue-topaz-medium', 'Medium blue topaz', '#267fac', [551, 328, 303], 'Blue topaz', 'Medium'),
  natural('blue-topaz-dark', 'Dark blue topaz', '#14527a', [649, 421, 352], 'Blue topaz', 'Dark'),
  natural('aquamarine-light', 'Light aquamarine', '#c0e3ec', [55, 25, 242], 'Aquamarine', 'Light'),
  natural('aquamarine-dark', 'Dark aquamarine', '#6597a8', [1095, 815, 644], 'Aquamarine', 'Dark'),
  natural('tanzanite', 'Tanzanite', '#49478f', [5481, 2747, 1507]),
  natural('garnet-rhodalite', 'Rhodalite garnet', '#8d123f', [889, 405, 377], 'Garnet', 'Rhodalite'),
  natural('garnet-mozambique', 'Mozambique garnet', '#87291a', [55, 25, 242], 'Garnet', 'Mozambique'),
  {
    id: 'opal',
    name: 'Opal',
    color: '#e7d6c7',
    family: 'Genuine',
    page: 9,
    costs: [377, 309, 273],
    cuts: ['smooth'],
  },
  natural('pink-tourmaline', 'Pink tourmaline', '#be2156', [3570, 1324, 469]),
  natural('green-tourmaline', 'Green tourmaline', '#194737', [55, 25, 304]),
  natural('blue-sapphire', 'Blue sapphire', '#141e46', [5018, 3119, 2112]),
  natural('peridot', 'Peridot', '#b7a738', [953, 515, 139]),
  natural('ruby', 'Ruby', '#a10922', [null, null, 3353]),
  natural('smokey-quartz', 'Smokey quartz', '#714739', [328, 267, 198]),
  {
    id: 'black-star-sapphire',
    name: 'Black star sapphire',
    color: '#241711',
    family: 'Genuine',
    page: 9,
    costs: [null, 507, 377],
    cuts: ['smooth'],
  },
  natural('emerald', 'Emerald', '#105531', [null, null, 4120]),
  ...sim.map(([id, name, color], i): Stone => ({
    id: 'sim-' + id,
    name,
    color,
    family: 'Synthetic',
    page: 7,
    month: months[i],
    costs: [0, 0, 0],
    cuts: id === 'black-spinel' ? ['imperial', 'diamond', 'smooth'] : syntheticCuts,
  })),
  {
    id: 'star-sapphire',
    name: 'Cornflower Blue star sapphire',
    color: '#213975',
    family: 'Synthetic',
    page: 8,
    costs: [60, 35, 30],
    cuts: ['smooth'],
  },
  ...semi.map(([id, name, color, costs]): Stone => ({
    id,
    name,
    color,
    family: 'Semi-precious',
    page: 8,
    costs,
    cuts: ['smooth'],
  })),
  {
    id: 'granite-natural',
    name: 'West Point granite · natural',
    color: '#948578',
    family: 'Granite',
    page: 8,
    costs: [144, 124, 103],
    cuts: ['smooth'],
  },
  {
    id: 'granite-composite',
    name: 'West Point granite · composite',
    color: '#a19a92',
    family: 'Granite',
    page: 8,
    costs: [32, 32, 32],
    cuts: ['smooth'],
  },
  ...cz.map(([id, name, color]): Stone => ({
    id: 'cz-' + id,
    name,
    color,
    family: 'Cubic zirconia',
    page: 8,
    costs: [185, 113, 113],
    cuts: ['faceted'],
  })),
]
const byId = new Map(stones.map((s) => [s.id, s]))
export const isStone = (id: string) => byId.has(id)
export function getStone(id: string): Stone {
  const s = byId.get(id)
  if (!s) throw new Error('Unknown stone ' + id)
  return s
}
export const battleEligible = (s: Stone) => s.id === 'onyx' || s.id === 'granite-composite' || !!s.month
export const variants = (s: Stone) => (s.series ? stones.filter((t) => t.series === s.series) : [])
export const renderKeys = stones.flatMap((s) => s.cuts.map((c) => s.id + '/' + c))
