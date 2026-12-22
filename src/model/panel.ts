import * as THREE from 'three'
import { roundStone } from './inset'

type Style = 'compass' | 'freedom' | 'polaris' | 'domed'
type Point = [x: number, y: number, z: number, light: number]
type Plan = [x: number, z: number]
const { PI, sin, cos, hypot } = Math
const TAU = PI * 2

// Master 12 × 10 mm seat. The panel relief and accent proportions are
// estimated from page 13. fitRing scales the assembled top with the body.
function height(x: number, z: number, dome = false) {
  const q = (x * x) / 25 + (z * z) / 36
  return 14.145 + (1 - q) * (dome ? 1.12 : 0.57)
}
function oval(a: number, r: number): Plan {
  return [5 * r * sin(a), -6 * r * cos(a)]
}

// Each row follows a meridian of the panel or the length of one embossed
// detail. The fourth value approximates light falloff into a chased recess.
class Surface {
  xyz: number[] = []
  colors: number[] = []
  indices: number[] = []

  patch(rows: Point[][], closed = false) {
    const first = this.xyz.length / 3
    const width = rows[0].length
    rows.forEach((row, i) => {
      row.forEach(([x, y, z, shade], j) => {
        this.xyz.push(x, y, z)
        this.colors.push(shade, shade, shade)
        if (j + 1 === width || (!closed && i + 1 === rows.length)) return
        const a = first + i * width + j
        const b = first + ((i + 1) % rows.length) * width + j
        this.indices.push(a, b, a + 1, a + 1, b, b + 1)
      })
    })
  }

  sweep(count: number, section: (angle: number) => Point[]) {
    this.patch(
      Array.from({ length: count }, (_, i) => section((TAU * i) / count)),
      true,
    )
  }

  mesh(metal: THREE.MeshStandardMaterial, roughness: number) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    const material = metal.clone()
    material.vertexColors = true
    material.roughness = roughness
    return new THREE.Mesh(geometry, material)
  }
}

// Estimate contact occlusion from the nearest ray's taper and length.
function compassShade(a: number, x: number, z: number) {
  const ray = Math.round((a * 8) / PI)
  const [dx, dz] = oval((ray * PI) / 8, 1)
  const length = hypot(dx, dz)
  const tip = ray % 2 ? 0.9 : ray % 4 ? 0.914 : 0.954
  const root = ray % 2 ? 0.32 : 0.34
  const r = (x * dx + z * dz) / (length * length)
  const width = (ray % 2 ? 0.86 : 0.98) * Math.max(0, (tip - r) / (tip - root))
  const distance = Math.abs(x * dz - z * dx) / length - width
  return 0.86 - 0.62 * Math.exp(-6 * Math.max(0, distance, (r - tip) * length))
}

function plate(style: Style, metal: THREE.MeshStandardMaterial) {
  const blank = new Surface()
  const dome = style === 'domed'
  const compass = style === 'compass'
  blank.sweep(dome ? 160 : 384, (a) => {
    const row: Point[] = []
    const inner = dome ? 0 : 0.32
    for (let j = 0; j <= 32; j++) {
      const r = inner + ((0.938 - inner) * j) / 32
      const [x, z] = oval(a, r)
      // Fine radiating cuts between the center stone and the laurel.
      // The compass has a flat field with shadow along the sides of its rays.
      const fluting = (0.5 + 0.5 * cos(48 * a)) ** 2
      const depth = dome || compass ? 0 : Math.max(0, Math.min(1, (0.825 - r) * 7)) * fluting
      const distance = hypot(x, z) - 2.4
      const shade = dome
        ? 1
        : compass
          ? compassShade(a, x, z)
          : (0.5 - 0.32 * depth) * (0.45 + 0.55 * THREE.MathUtils.smoothstep(distance, 0, 0.44))
      row.push([x, height(x, z, dome) - 0.084 * depth, z, Math.max(0.18, shade)])
    }
    // Rolled perimeter, seat wall and underside visible on open backs.
    for (const [r, y, s] of [
      [0.953, height(...oval(a, 0.953), dome), 0.94],
      [0.965, 14.177, 0.72],
      [0.977, 14.121, 0.44],
      [0.987, 14.04, 0.2],
      [0.99, 13.62, 0.25],
      [0.964, 13.49, 0.32],
      [0.9, 13.45, 0.45],
      [0.72, 13.52, 0.52],
      [0.42, 13.64, 0.59],
      [inner, 13.69, 0.64],
    ]) {
      const [x, z] = oval(a, r)
      row.push([x, y, z, s])
    }
    if (!dome) row.push(row[0])
    return row
  })
  const panel = blank.mesh(metal, dome ? 0.43 : 0.32)
  // Subtle parallel grain on the satin field, fixed in the panel's frame.
  panel.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 brush;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nbrush = position.xz;',
      )
    shader.fragmentShader =
      'varying vec2 brush;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 cell = floor(brush * vec2(4., 86.));
      float grit = fract(sin(dot(cell,vec2(48.27, 85.43))) * 29475.31);
      outgoingLight *= .963 + .074 * grit;
      #include <opaque_fragment>`,
      )
  }
  panel.material.customProgramCacheKey = () => 'panel-satin'
  return panel
}

// Fold a tapered strip over the curved field. Different widths, slopes
// and offsets make the bright and shaded faces of each star point.
function blade(
  surface: Surface,
  [x, z]: Plan,
  [tx, tz]: Plan,
  width: number,
  rise: number,
  leaf = false,
) {
  const dx = tx - x,
    dz = tz - z
  const length = hypot(dx, dz)
  const slices = leaf ? [0, 0.12, 0.32, 0.55, 0.78, 0.93, 1] : [0, 0.16, 0.42, 0.75, 0.925, 0.987, 1]
  const profile = leaf
    ? [
        [-1, -0.2, 0.32],
        [-0.8, 0.46, 0.77],
        [-0.07, 1, 1],
        [0.12, 0.98, 0.95],
        [0.91, 0.33, 0.68],
        [1, -0.2, 0.3],
      ]
    : [
        [-1, -0.13, 0.24],
        [-0.965, 0.12, 0.23],
        [-0.91, 0.17, 0.45],
        [-0.8, 0.27, 1],
        [-0.08, 0.98, 1],
        [0, 1, 1],
        [0.07, 0.96, 0.93],
        [0.79, 0.28, 0.67],
        [0.91, 0.17, 0.52],
        [0.965, 0.12, 0.21],
        [1, -0.13, 0.21],
      ]
  surface.patch(
    profile.map(([u, h, shade]) =>
      slices.map((t) => {
        const taper = leaf ? 0.04 + sin(PI * t) ** 0.74 : 1 - t * 0.985
        const offset = width * (u * taper + (leaf ? 0.32 * sin(PI * t) : 0))
        const px = x + t * dx - (dz / length) * offset
        const pz = z + t * dz + (dx / length) * offset
        const lift = leaf ? taper : 1 - 0.68 * t - 0.32 * t ** 8
        return [px, height(px, pz) + (h < 0 ? -0.1 : rise * h * lift), pz, shade]
      }),
    ),
  )
}

function wreath(surface: Surface, polaris: boolean) {
  // Paired laurel sprays rise from the foot of the oval. Their leaves
  // alternately turn toward the stone and toward the fluted outer rim.
  const radius = polaris ? 0.755 : 0.72
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const a = side * (PI - i * 0.244)
      const base = oval(a, radius)
      blade(surface, base, oval(a - side * 0.298, radius), 0.108, 0.145)
      for (const turn of [-1, 1]) {
        const tip = oval(a - side * (0.247 + turn * 0.037), radius + turn * (polaris ? 0.128 : 0.112))
        blade(surface, base, tip, 0.255, 0.168, true)
      }
    }
  }
  const count = polaris ? 48 : 32
  const start = polaris ? 0.882 : 0.84
  surface.sweep(count * 12, (a) => {
    const groove = (0.5 + 0.5 * cos(a * count)) ** 3
    const row: Point[] = []
    for (const [r, dy, shadow] of [
      [start - 0.024, -0.02, 0.25],
      [start - 0.012, 0.111, 0.72],
      [start, 0.146, 1],
      [start + 0.009, 0.112, 0.77],
      [start + 0.014, 0.051, 0.25],
      [start + 0.024, 0.189 - 0.15 * groove, 0.95 - 0.63 * groove],
      [0.951, 0.211 - 0.16 * groove, 1 - 0.62 * groove],
      [0.962, 0.126, 0.68],
      [0.966, -0.08, 0.25],
    ]) {
      const [x, z] = oval(a, r)
      row.push([x, height(x, z) + dy, z, shadow])
    }
    return row
  })
}

export function createPanel(
  style: Style,
  metal: THREE.MeshStandardMaterial,
  env: THREE.Texture,
  accentColor: string,
): THREE.Group {
  const group = new THREE.Group()
  group.name = style + ' • Metal top'
  group.add(plate(style, metal))
  if (style === 'domed') return group

  const relief = new Surface()
  const compass = style === 'compass',
    polaris = style === 'polaris'
  if (!compass) wreath(relief, polaris)
  const points = compass ? 8 : polaris ? 4 : 5
  for (let i = 0; i < points; i++) {
    const a = (i * TAU) / points
    if (compass) {
      const b = a + PI / points
      blade(relief, oval(b, 0.32), oval(b, 0.9), 0.86, 0.29)
    }
    const root = 0.34
    const tip = compass ? (i % 2 ? 0.914 : 0.954) : polaris ? 0.931 : 0.842
    blade(relief, oval(a, root), oval(a, tip), compass ? 0.98 : polaris ? 1.18 : 1.52, 0.57)
  }

  // A shallow polished collet with a folded lip gripping the brilliant.
  const radius = polaris ? 2.18 : 2.095
  const level = 15.134
  relief.sweep(144, (a) => {
    const claw = (0.5 + 0.5 * cos(8 * a)) ** 7
    return [
      [-0.2, -1.43, 0.24],
      [-0.154, -0.44, 0.3],
      [-0.08, 0.039, 0.52],
      [-0.084 - 0.066 * claw, 0.096 + 0.082 * claw, 0.89],
      [-0.047 - 0.063 * claw, 0.126 + 0.091 * claw, 1],
      [0.017, 0.134 + 0.082 * claw, 1],
      [0.074, 0.11 + 0.032 * claw, 0.96],
      [0.127, 0.032, 0.73],
      [0.184, -0.145, 0.53],
      [0.251, -0.225, 0.42],
      [0.302, -0.25, 0.78],
      [0.344, -0.29, 0.75],
      [0.365, -0.59, 0.32],
      [0.28, -1.43, 0.21],
      [-0.2, -1.43, 0.24],
    ].map(([dr, dy, shade]) => [(radius + dr) * sin(a), level + dy, -(radius + dr) * cos(a), shade])
  })
  const stone = roundStone(radius, accentColor, env)
  stone.position.y = level
  group.add(relief.mesh(metal, Math.max(0.19, metal.roughness)), stone)
  return group
}
