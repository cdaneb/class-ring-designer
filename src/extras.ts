import type { Design, Line } from './catalog'
import { getStone, stones } from './stones.ts'

export const simulated = stones.filter((s) => s.page === 7).map((s) => s.id)
export const dividerOptions = ['diamond', 'cz', 'emerald', 'ruby', 'blue-sapphire', ...simulated]
export const insetOptions = (style: string) =>
  style === 'crown' ? ['diamond', 'cz', ...simulated] : ['diamond', 'cz']
export const accentColor = (id: string) =>
  id === 'diamond' ? '#fffdf8' : id === 'cz' ? '#ffffff' : getStone(id).color
export const accentName = (id: string) =>
  id === 'diamond'
    ? 'Diamond'
    : id === 'cz'
      ? 'Cubic zirconia'
      : (id.startsWith('sim-') ? 'Synthetic ' : 'Genuine ') + getStone(id).name
export const weights = ['1-20', '1-10', '3-20', '1-5', '1-4', '1-3', '1-2']
export const carats = (size: Design['size']) =>
  size === 'large' ? weights.slice(1) : size === 'medium' ? weights.slice(0, 4) : weights.slice(0, 1)
export const weightLabel = (id: string) => id.replace('-', '/') + ' ct'
export type Mount = { style: 'crown' | 'royal'; inset: string; weight: string; grade: 'VS1' | 'SI1' }
export const mountName = (m: Mount) => (m.style === 'royal' ? 'Royal' : 'Crown')
export function acceptsMount(d: Design) {
  return (
    !d.cluster &&
    !d.panel &&
    d.family === 'gold' &&
    d.source === 'catalog' &&
    (d.stone === 'onyx' || d.stone === 'hematite' || getStone(d.stone).page === 7)
  )
}
export const defaultMount = (size: Design['size']): Mount => ({
  style: 'crown',
  weight: carats(size)[0],
  grade: 'VS1',
  inset: 'diamond',
})
// p. 10 grades replace one another. p. 11 Medium 1/5 ct CZ differs from Large.
export function insetPrice(m: Mount, size: Design['size']) {
  const i = weights.indexOf(m.weight)
  if (m.inset === 'diamond')
    return (
      m.grade === 'VS1'
        ? [510, 700, 1020, 1169, 1494, 1648, 3275]
        : [484, 659, 942, 1071, 1401, 1530, 2617]
    )[i]
  return size === 'medium' && i === 3 ? 232 : [118, 149, 175, 206, 232, 263, 288][i]
}
export function dividerPrice(id: string, size: Design['size']) {
  const pair: Record<string, number[]> = {
    diamond: [268, 211, 144],
    cz: [108, 93, 82],
    emerald: [299, 247, 191],
    ruby: [203, 180, 144],
    'blue-sapphire': [180, 180, 144],
  }
  return pair[id.startsWith('sim-') ? 'cz' : id][{ large: 0, medium: 1, miniature: 2 }[size]]
}
export function extraLines(d: Design) {
  const lines: Line[] = []
  if (d.mount) {
    const m = d.mount
    lines.push(
      { name: mountName(m) + ' setting', page: 10, amount: 52 },
      {
        name:
          accentName(m.inset) +
          ' · ' +
          weightLabel(m.weight) +
          (m.inset === 'diamond' ? ' · ' + m.grade : ''),
        amount: insetPrice(m, d.size),
        page: m.inset === 'diamond' ? 10 : 11,
      },
    )
  }
  if (d.divider)
    lines.push({
      name: accentName(d.divider) + ' dividers · pair',
      amount: dividerPrice(d.divider, d.size),
      page: 12,
    })
  return lines
}
