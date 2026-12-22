import type { Texture } from 'three'
import type { Gift } from '../gifts'
import type { Shot } from '../viewOptions'
import { createOvalGift } from './ovalGifts'
import { createCrestGift } from './crestGifts'
import { createKeepsake } from './keepsakes'

export function createAccessory(g: Gift, env: Texture, photo?: HTMLImageElement) {
  switch (g.kind) {
    case 'frame':
    case 'box':
      return createKeepsake(g.kind, photo)
    case 'money-clip':
    case 'crest-pendant':
    case 'pin':
      return createCrestGift(g)
    default:
      return createOvalGift(g, env)
  }
}

// Match the six keyboard-accessible views in the studio. Display scale
// varies by product. The catalog gives no overall jewelry dimensions.
export function giftShot(g: Gift, view: Shot) {
  const flat = g.kind === 'frame' || g.kind === 'box'
  const pair = g.kind === 'cufflinks' || g.kind === 'tie-clip'
  const pendant = g.kind === 'pendant' || g.kind === 'crest-pendant'
  const frame = flat ? 30 : pair ? 32 : 34
  switch (view) {
    case 'Top':
      return [0, 1, 0.001, frame, 0, 0]
    case 'Inside':
      return [0, -1, 0.001, frame, 0, 0]
    case 'Class':
      return [1, 0.42, 0.05, 35, 0, 0]
    case 'Academy':
      return [-1, 0.42, 0.05, 35, 0, 0]
    case 'Palm':
      if (pendant) return [0.1, 1, 0.19, 17.5, 0, 0, 0, 5.5]
      if (g.kind === 'tie-tack') return [0.08, 1, 0.19, 12, 0, 0, 8.75, -1.6]
      if (g.kind === 'cufflinks') return [0.08, 1, 0.19, 15, 0, 0, 6.7, 0.35]
      if (g.kind === 'tie-clip') return [0.08, 1, 0.19, 12, 0, 0]
      return [0.1, 1, 0.19, 18, 0, 0]
    default:
      if (g.kind === 'box') return [0.65, 1.36, 1, 35, 0, 0]
      if (g.kind === 'frame') return [0.13, 1, 0.16, 29, 0, 0]
      if (pair) return [0.24, 1, 0.65, 32, 0.18, 0]
      return [0.33, 1, 0.44, frame, -0.09, 0]
  }
}
