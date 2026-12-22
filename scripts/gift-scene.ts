// Import as a single Vite module so preloaders and models share the
// same Three.js and texture caches, even after hot reloads.
export * as T from 'three'
export { giftKinds, sampleGift } from '../src/gifts'
export { createAccessory, giftShot } from '../src/model/accessories'
export { environment, metals } from '../src/model/studio'
export { createBody } from '../src/model/body'
export { preloadReliefs, createReliefs } from '../src/model/relief'
export { createBezel, bezelShading } from '../src/model/bezel'
export { createGem } from '../src/model/gem'
export { fitRing } from '../src/model/fit'
export { preloadKeepsakes } from '../src/model/keepsakes'
