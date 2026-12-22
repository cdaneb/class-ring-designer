import type { Design, Line } from './catalog'

// Only this normalized grayscale stencil is kept. White in the mask is a cut.
export type Artwork = { width: number; height: number; mask: string }
export const lettering = { block: 'Block', script: 'Script', facsimile: 'Facsimile' }
export type Engraving = {
  style: keyof typeof lettering
  line1: string
  line2: string
  second: boolean
  image?: Artwork
}
export const emptyEngraving = (style: Engraving['style'] = 'block'): Engraving => ({
  style,
  line1: '',
  line2: '',
  second: false,
})
export const miniLimit = (d: Design) => d.family === 'gold' && d.size === 'miniature'
export const lineLimit = (d: Design) => (miniLimit(d) ? 12 : 17)
export function cleanEngraving(e: Engraving, d: Design): Engraving {
  const result = emptyEngraving(e.style)
  if (e.style === 'facsimile') {
    if (e.image) result.image = e.image
  } else {
    result.line1 = Array.from(e.line1).slice(0, lineLimit(d)).join('')
    if (e.second && !miniLimit(d)) {
      result.second = true
      result.line2 = Array.from(e.line2).slice(0, 17).join('')
    }
  }
  return result
}
export function engravingPrice(d: Design): Line[] {
  const e = d.engraving
  if (!e) return []
  if (e.style === 'facsimile') return [{ name: 'Facsimile inside engraving', page: 12, amount: null }]
  const official = d.family === 'gold' && !miniLimit(d)
  const rows: Line[] = [
    {
      name: lettering[e.style] + ' inside engraving · line 1',
      page: official ? 5 : 12,
      amount: official ? 0 : null,
    },
  ]
  if (e.second) rows.push({ name: 'Inside engraving · line 2', page: 12, amount: null })
  return rows
}
// Public links retain the selected treatment and any unpriced second line.
// No inscription or artwork bytes are ever included in the URL.
export function engravingTag(e?: Engraving) {
  return e ? '!' + e.style + (e.second ? '-2' : '') : ''
}
export function parseEngraving(token: string) {
  const [style, second] = token.split('-')
  if (!Object.hasOwn(lettering, style)) return null
  const e = emptyEngraving(style as Engraving['style'])
  e.second = second === '2'
  return e
}
export function validArt(value?: Artwork): value is Artwork {
  if (!value || typeof value.mask !== 'string') return false
  const { width, height, mask } = value
  return (
    [width, height].every((n) => Number.isInteger(n) && n >= 1 && n <= 1024) &&
    mask.length === 4 * Math.ceil((width * height) / 3) &&
    /^[a-z0-9+/]+={0,2}$/i.test(mask) &&
    atob(mask).length === width * height
  )
}
