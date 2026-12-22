import type { Texture } from 'three'
import type { Gift } from '../gifts'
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

export { giftShot } from '../viewOptions'
export { preloadKeepsakes, setBoxOpen } from './keepsakes'
