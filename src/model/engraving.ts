import * as THREE from 'three'
import type { Engraving, Artwork } from '../personalization'
import scriptUrl from './engraving-script.woff2?url'

type Size = 'large' | 'medium' | 'miniature'
type Mask = { width: number; height: number; ink: Uint8Array }
const block = '500 128px "Manrope Variable", Arial, sans-serif'
const script = '128px "Ring Script", "Snell Roundhand", "Brush Script MT", cursive'

let ready: Promise<void> | undefined
export function preloadEngraving() {
  return (ready ??= (async () => {
    if (typeof FontFace === 'undefined') return
    const face = new FontFace('Ring Script', `url("${scriptUrl}") format("woff2")`)
    document.fonts.add(face)
    // Keep the platform fallbacks available if either local font fails.
    await Promise.allSettled([face.load(), document.fonts.load(block)])
  })())
}

function decode(art: Artwork): Mask {
  const raw = atob(art.mask)
  const ink = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) ink[i] = raw.charCodeAt(i)
  return { width: art.width, height: art.height, ink }
}

// Lay out both lines at a common cap height. Ink bounds include swashes,
// accents and descenders, unlike the font's advance width alone.
function letterMask(e: Engraving, w: number, h: number): Mask {
  const canvas = document.createElement('canvas')
  const width = (canvas.width = Math.round(w * 64))
  const height = (canvas.height = Math.round(h * 64))
  const ctx = canvas.getContext('2d')!
  const flowing = e.style === 'script'
  ctx.font = flowing ? script : block
  ctx.fillStyle = ctx.strokeStyle = 'white'
  ctx.lineJoin = 'round'
  ctx.lineWidth = flowing ? 5 : 1.5
  const lines = (e.second ? [e.line1, e.line2] : [e.line1]).map((text) => ({
    text,
    box: ctx.measureText(text),
  }))
  const pitch = height / lines.length
  const maxWidth = Math.max(
    1,
    ...lines.map(({ box: b }) => b.actualBoundingBoxLeft + b.actualBoundingBoxRight),
  )
  const maxHeight = Math.max(
    125,
    ...lines.map(({ box: b }) => b.actualBoundingBoxAscent + b.actualBoundingBoxDescent),
  )
  const sy = (pitch * (lines.length > 1 ? 0.87 : 0.79)) / maxHeight
  const sx = Math.min((width - 24) / maxWidth, sy * (flowing ? 0.97 : 0.82))
  lines.forEach(({ text, box: b }, i) => {
    ctx.setTransform(sx, 0, 0, sy, width / 2, pitch * (i + 0.5))
    const x = (b.actualBoundingBoxLeft - b.actualBoundingBoxRight) / 2
    const y = (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2
    ctx.strokeText(text, x, y)
    ctx.fillText(text, x, y)
  })
  const rgba = ctx.getImageData(0, 0, width, height).data
  const ink = new Uint8Array(width * height)
  for (let i = 0; i < ink.length; i++) ink[i] = rgba[4 * i + 3]
  return { width, height, ink }
}

// Store tangent-space normals in RGB and ink coverage in A. Toward the
// middle of a cut the metal slopes away from the observer. Sample the
// derivative at a fixed bur width in mm, even with an uploaded stencil.
function cuts({ width, height, ink }: Mask, w: number, h: number, gold: THREE.MeshStandardMaterial) {
  const pixels = new Uint8Array(4 * width * height)
  const dx = Math.max(1, Math.round((0.038 * width) / w))
  const dy = Math.max(1, Math.round((0.038 * height) / h))
  const sample = (x: number, y: number) =>
    x < 0 || x >= width || y < 0 || y >= height ? 0 : ink[x + y * width]
  // Low-pass across the two sides of the tool to avoid broken highlights
  // from staircase edges in tightly curved fine strokes and handwriting.
  const horizontal = (x: number, y: number) => sample(x - 1, y) + 2 * sample(x, y) + sample(x + 1, y)
  const vertical = (x: number, y: number) => sample(x, y - 1) + 2 * sample(x, y) + sample(x, y + 1)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const gx = (vertical(x + dx, y) - vertical(x - dx, y)) / 1020
      const gy = (horizontal(x, y - dy) - horizontal(x, y + dy)) / 1020
      const length = 127.5 / Math.sqrt(1 + gx * gx + gy * gy)
      const p = 4 * ((height - 1 - y) * width + x)
      pixels[p] = Math.round(127.5 + length * gx)
      pixels[p + 1] = Math.round(127.5 + length * gy)
      pixels[p + 2] = Math.round(127.5 + length)
      pixels[p + 3] = ink[i]
    }
  }
  const texture = new THREE.DataTexture(pixels, width, height)
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  const finish = gold.clone()
  finish.normalMap = texture
  finish.transparent = true
  finish.depthWrite = false
  finish.roughness = 0.39
  finish.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec4 cut = texture2D(normalMap,vNormalMapUv);
      if(cut.a<.003) discard;
      diffuseColor.a *= cut.a;
      // The floor of each groove receives much less light than the bevels.
      float edge = smoothstep(.02,.71,length(cut.xy*2.-1.));
      diffuseColor.rgb *= mix(.115,.46,edge);
    `,
    )
  }
  finish.customProgramCacheKey = () => 'engraved-metal-v1'
  finish.addEventListener('dispose', () => texture.dispose())
  return finish
}

// The bore remains 9.5 mm across all shank fits. This thin surface sits just
// inside it, centered on the palm, so an open back cannot interrupt the text.
export function createEngraving(
  e: Engraving,
  size: Size,
  gold: THREE.MeshStandardMaterial,
): THREE.Group {
  const group = new THREE.Group()
  group.name = 'Interior engraving'
  let w = size === 'miniature' ? 14 : 18
  let h = { large: 3.9, medium: 3.45, miniature: 2.42 }[size]
  let mask: Mask
  if (e.style === 'facsimile') {
    if (!e.image) return group
    mask = decode(e.image)
    const scale = Math.min(w / mask.width, h / mask.height)
    w = mask.width * scale
    h = mask.height * scale
  } else {
    if (!e.line1.trim() && !(e.second && e.line2.trim())) return group
    mask = letterMask(e, w, h)
  }
  const geometry = new THREE.PlaneGeometry(w, h, 128, 1)
  const { position, normal } = geometry.attributes
  const radius = 9.488
  for (let i = 0; i < position.count; i++) {
    const a = position.getX(i) / 9.5
    const c = Math.cos(a),
      s = Math.sin(a)
    position.setXYZ(i, radius * s, -radius * c, -position.getY(i))
    normal.setXYZ(i, -s, c, 0)
  }
  group.add(new THREE.Mesh(geometry, cuts(mask, w, h, gold)))
  return group
}

// The domed panel is a shallow paraboloid in the master 10 × 12 mm seat.
// Fit the entire image inside the oval before fitRing scales the assembly.
export function createCustomTop(art: Artwork, gold: THREE.MeshStandardMaterial): THREE.Group {
  const group = new THREE.Group()
  group.name = 'Custom engraved top'
  const mask = decode(art)
  const scale = 0.91 / Math.hypot(mask.width / 10, mask.height / 12)
  const w = mask.width * scale,
    h = mask.height * scale
  const geometry = new THREE.PlaneGeometry(w, h, 64, 64)
  const { position, normal } = geometry.attributes
  const n = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = -position.getY(i)
    const q = (x * x) / 25 + (z * z) / 36
    position.setXYZ(i, x, 14.145 + 1.12 * (1 - q) + 0.006, z)
    n.set((2.24 * x) / 25, 1, (2.24 * z) / 36).normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
  }
  group.add(new THREE.Mesh(geometry, cuts(mask, w, h, gold)))
  return group
}
