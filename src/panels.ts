import type { Design, Line } from './catalog'
import { simulated, accentName } from './extras.ts'

export const panelNames = {
  compass: 'Compass',
  freedom: 'Freedom',
  polaris: 'Polaris',
  domed: 'Domed gold',
}
export type PanelStyle = keyof typeof panelNames
export const panelAccents = ['diamond', 'cz', 'emerald', 'ruby', 'blue-sapphire', ...simulated]
export type Panel = {
  style: PanelStyle
  white: boolean
  accent: string
  mark: 'plain' | 'english' | 'antique' | 'custom'
  initials: string
  karat?: Design['karat']
}
export function plainPanel(style: PanelStyle = 'compass'): Panel {
  return { style, white: false, accent: 'diamond', mark: 'plain', initials: '' }
}
export function normalizePanel(panel: Panel) {
  const p = plainPanel(panel.style)
  if (panel.karat && [10, 14, 18].includes(panel.karat)) p.karat = panel.karat
  if (p.style === 'domed') {
    p.mark = panel.mark
    if (['english', 'antique'].includes(p.mark)) p.initials = panel.initials.slice(0, 3)
  } else {
    p.white = panel.white
    if (panelAccents.includes(panel.accent)) p.accent = panel.accent
  }
  return p
}
// Page 13 gives panel costs but no accent stone table or custom die price.
export function panelLines(p: Panel, size: number, karat: Design['karat']) {
  karat = p.karat ?? karat
  const domed = p.style === 'domed'
  const table = domed
    ? [
        [306, 347, 407],
        [269, 284, 308],
        [256, 260, 270],
      ]
    : [
        [467, 480, 509],
        [464, 467, 479],
        [461, 455, 455],
      ]
  const rows: Line[] = [
    {
      name: panelNames[p.style] + ' top · ' + karat + 'K',
      amount: table[size][[10, 14, 18].indexOf(karat)],
      page: 13,
    },
  ]
  const add = (name: string, amount: number | null) => rows.push({ name, amount, page: 13 })
  if (!domed) {
    if (p.white) add('White gold panel', 21)
    add(accentName(p.accent) + ' panel accent', null)
  } else if (p.mark === 'custom') add('Custom crest or design', null)
  else if (p.mark !== 'plain') {
    const count = p.initials.length
    add('Old English lettering' + (count ? ' · ' + count + ' × $35' : ''), count ? count * 35 : null)
    if (p.mark === 'antique') add('Confirm antique lettering price', null)
  }
  return rows
}
