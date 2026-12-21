// Source: Herff Jones USMA Class of 2028, pages 4, 5 and 9.
// Prices in whole USD, exactly as printed. The prototype covers the Large official ring.
export const choices = {
  karat: [10, 14, 18],
  metal: ['yellow', 'white'],
  finish: ['dark', 'medium', 'natural', 'brilliant'],
  stone: ['onyx', 'amethyst'],
  shade: ['light', 'medium', 'dark'],
  back: ['closed', 'open'],
  palm: ['smooth', 'sculptured'],
} as const
export type Design = { -readonly [K in keyof typeof choices]: (typeof choices)[K][number] }
export const initial: Design = {
  karat: 14,
  metal: 'yellow',
  finish: 'dark',
  stone: 'onyx',
  shade: 'light',
  back: 'closed',
  palm: 'smooth',
}
export const finishLabels = {
  dark: 'Dark Antique',
  medium: 'Medium Antique',
  natural: 'Natural',
  brilliant: 'Brilliant',
}
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const stoneLabel = (d: Design) =>
  d.stone === 'onyx' ? 'Black onyx' : capital(d.shade) + ' amethyst'
export const metalLabel = (d: Design) => d.karat + 'K ' + d.metal + ' gold'
export const money = (n: number) =>
  n.toLocaleString('en-US', { currency: 'USD', style: 'currency', maximumFractionDigits: 0 })

export function normalize(d: Design): Design {
  return {
    ...d,
    finish:
      d.metal === 'white' && (d.finish === 'medium' || d.finish === 'brilliant') ? 'dark' : d.finish,
    back: d.stone === 'amethyst' ? 'open' : d.back,
  }
}

export function lineItems(input: Design) {
  const d = normalize(input)
  const base = { closed: { 10: 2195, 14: 3490, 18: 4495 }, open: { 10: 2085, 14: 3110, 18: 4275 } }
  return [
    { name: 'Large, ' + d.karat + 'K, ' + d.back + ' back', amount: base[d.back][d.karat], page: 5 },
    { name: capital(d.metal) + ' gold', amount: d.metal === 'white' ? 60 : 0, page: 4 },
    {
      name: finishLabels[d.finish],
      amount: { dark: 0, medium: 0, natural: 45, brilliant: 50 }[d.finish],
      page: 5,
    },
    {
      name: stoneLabel(d),
      amount: d.stone === 'onyx' ? 0 : { light: 40, medium: 286, dark: 390 }[d.shade],
      page: 9,
    },
    { name: capital(d.palm) + ' palmside', amount: d.palm === 'smooth' ? 0 : 55, page: 5 },
  ]
}
export const price = (d: Design) => lineItems(d).reduce((s, x) => s + x.amount, 0)

export function serialize(d: Design) {
  return (
    '#v1/' +
    Object.keys(choices)
      .map((k) => d[k as keyof Design])
      .join('/')
  )
}
export function parseDesign(hash: string): Design | null {
  const [version, ...values] = hash.split('/')
  const keys = Object.keys(choices) as (keyof Design)[]
  if (version !== '#v1' || values.length !== keys.length) return null
  const result = { ...initial }
  for (const [i, key] of keys.entries()) {
    const value = choices[key].find((v) => String(v) === values[i])
    if (value === undefined) return null
    Object.assign(result, { [key]: value })
  }
  const d = normalize(result)
  return serialize(d) === hash ? d : null
}
