import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { getStone } from '../stones'
import { centerStone } from './gem'
import { roundStone } from './inset'

const { PI, sin, cos } = Math
const TAU = 2 * PI

// The p. 13 examples show different center shapes, partial halos and engraving
// patterns. Dimensions and stone counts are visual estimates from the photos.
type Layout = {
  size: 'large' | 'medium' | 'miniature'
  center: [rx: number, rz: number]
  radius: number
  angles: number[]
  grooves: number
  overhang?: [rx: number, rz: number]
}
const around = (n: number, offset = 0) => Array.from({ length: n }, (_, i) => (TAU * (i + offset)) / n)
const ends = (angle: number, pair = false) =>
  (pair ? [-angle, angle] : [-angle, 0, angle]).flatMap((a) => [(PI * a) / 180, PI + (PI * a) / 180])
const layouts: Record<string, Layout> = {
  A120D: { size: 'large', center: [2.14, 3.04], radius: 0.92, angles: around(12), grooves: 0 },
  A122D: { size: 'large', center: [2.14, 3.04], radius: 0.88, angles: around(10), grooves: 20 },
  A125D: { size: 'large', center: [2.32, 2.32], radius: 0.92, angles: around(10), grooves: 10 },
  A128D: { size: 'large', center: [2.56, 2.56], radius: 0.85, angles: around(8), grooves: 8 },
  C485: { size: 'large', center: [2.56, 3.51], radius: 0.75, angles: around(8), grooves: 8 },
  C493: { size: 'large', center: [2.56, 3.51], radius: 0.74, angles: around(10), grooves: 10 },

  A220D: { size: 'medium', center: [1.68, 2.69], radius: 0.74, angles: around(12), grooves: 0 },
  A222D: { size: 'medium', center: [1.55, 2.34], radius: 0.79, angles: around(8), grooves: 16 },
  A225D: { size: 'medium', center: [2.03, 2.03], radius: 0.74, angles: around(10), grooves: 10 },
  C484: { size: 'medium', center: [2.03, 2.8], radius: 0.66, angles: around(8), grooves: 8 },
  C758D: { size: 'medium', center: [2.48, 2.48], radius: 0.83, angles: ends(34), grooves: 64 },

  A300: {
    size: 'miniature',
    center: [2.06, 2.06],
    radius: 0.727,
    angles: around(12, 0.5),
    grooves: 0,
    overhang: [3.78, 4.96],
  },
  A308: {
    size: 'miniature',
    center: [2.59, 3.68],
    radius: 0.529,
    angles: around(20),
    grooves: 0,
    overhang: [3.87, 5.05],
  },
  A420D: { size: 'miniature', center: [1.65, 1.65], radius: 0.54, angles: ends(34), grooves: 32 },
  A620D: { size: 'miniature', center: [1.6, 1.6], radius: 0.48, angles: ends(33), grooves: 0 },
  A621D: { size: 'miniature', center: [1.61, 1.61], radius: 0.54, angles: ends(19, true), grooves: 0 },
}
const scale = {
  large: [1, 1, 1],
  medium: [4 / 5, 0.85, 5 / 6],
  miniature: [0.5, 0.62, 3.5 / 6],
}

type Section = [x: number, z: number, y: number, occlusion?: number]

// Sweep a closed cross-section in the order inside → top → outside → back.
// Giving X and Z independent radii lets a round center blend into an oval
// deck. Cavity shading is baked into the profile to keep small grooves legible.
function sweep(count: number, profile: (angle: number) => Section[]) {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  for (let i = 0; i < count; i++) {
    const a = (TAU * i) / count
    const row = profile(a)
    const n = row.length
    for (let j = 0; j < n; j++) {
      const [x, z, y, light = 1] = row[j]
      positions.push(x * sin(a), y, -z * cos(a))
      colors.push(light, light, light)
      const left = n * i,
        right = n * ((i + 1) % count)
      const next = (j + 1) % n
      indices.push(left + j, right + j, left + next, left + next, right + j, right + next)
    }
  }
  const mesh = new THREE.BufferGeometry()
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  mesh.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  mesh.setIndex(indices)
  mesh.computeVertexNormals()
  return mesh
}

export function createCluster(
  code: string,
  surround: 'diamond' | 'cz',
  centerId: string,
  env: THREE.Texture,
  open = true,
): THREE.Group {
  const layout = layouts[code]
  if (!layout) throw new RangeError('Unknown cluster setting ' + code)
  const {
    size,
    center: [cx, cz],
    overhang,
    radius,
    angles,
    grooves,
  } = layout
  const [sx, sy, sz] = scale[size]
  const seatX = 5 * sx,
    seatZ = 6 * sz
  const [ox, oz] = overhang ?? [seatX, seatZ]
  const group = new THREE.Group()
  group.name = code + ' • White gold cluster'
  // Work in actual millimetres and compensate for the subsequent fitRing.
  // In particular, keep round brilliants circular on the longer Miniature.
  const assembly = new THREE.Group()
  assembly.scale.set(1 / sx, 1 / sy, 1 / sz)
  assembly.position.y = 14
  group.add(assembly)

  const metal = new THREE.MeshStandardMaterial({
    color: 0xe8e5df,
    roughness: 0.205,
    metalness: 1,
    vertexColors: true,
  })
  const parts: THREE.BufferGeometry[] = []
  // A300 and A308 have a broad head that stands above the lettering.
  const lift = overhang ? 0.44 : 0
  const deck = 0.17 * sy + lift
  const girdle = deck + 0.38 * sy
  const edge = Math.min((ox - cx) * 0.2, 0.43 * sy)
  const lip = overhang ? 0.11 : edge
  const head = overhang ? 0.08 : 0.23 * sx
  const center = getStone(centerId)
  const clear = centerId === 'cz-white' || centerId === 'sim-white-sapphire'
  const round = clear && cx === cz
  const stone = round
    ? roundStone(cx, centerId === 'cz-white' ? '#ffffff' : center.color, env)
    : centerStone(centerId, center.cuts[0], env, open)
  if (!round) stone.scale.set(cx / 5, Math.sqrt((cx * cz) / 30), cz / 6)
  stone.position.y = girdle
  assembly.add(stone)

  const height = girdle + (round ? 0.056 : 0.21) * stone.scale.y
  const innerX = cx * 0.978,
    innerZ = cz * 0.978
  const rx = (cx + lip + ox - head) / 2
  const rz = (cz + lip + oz - head) / 2
  // The heads in A300/A308 have a longer path at the sides than at the
  // ends. First-order arc length correction keeps their halos tightly spaced.
  const positions = angles.map((theta) => {
    const a = overhang ? theta + ((0.5 * (rz - rx)) / (rx + rz)) * sin(2 * theta) : theta
    return { a, x: rx * sin(a), z: -rz * cos(a) }
  })
  const baseX = Math.min(innerX - 0.1, seatX - 0.38),
    baseZ = Math.min(innerZ - 0.1, seatZ - 0.38)
  parts.push(
    sweep(Math.max(288, grooves > 20 ? grooves * 9 : grooves * 30), (a) => {
      // The flutes flare out from the center collar. The finer channels run
      // across the exposed sides of the partial, two-ended clusters.
      const phase = Math.abs((((grooves * a) / TAU) % 1) - 0.5)
      const fluting = !grooves
        ? 0
        : grooves > 20
          ? 0.38 * (1 - cos(grooves * a))
          : Math.exp(-(((phase - 0.12) / 0.037) ** 2))
      const groove = fluting * 0.095 * sy
      const bed: Section[] = []
      for (let j = 0; j <= 10; j++) {
        const u = j / 10
        const blend = (inner: number, outer: number) =>
          (inner + lip + 0.07) * (1 - u) + (outer - head - 0.05) * u
        const x = blend(cx, ox),
          z = blend(cz, oz)
        // Occlusion beneath the rolled edge of each diamond's seat.
        const distance =
          Math.sqrt(
            positions.reduce(
              (d, p) => Math.min(d, (p.x - x * sin(a)) ** 2 + (p.z + z * cos(a)) ** 2),
              Infinity,
            ),
          ) / radius
        const shadow = THREE.MathUtils.smoothstep(distance, 1.02, 1.49)
        const rib = sin(u * PI)
        const light = (0.1 + 0.56 * shadow) * (0.64 + 0.36 * rib) * (1 - 0.58 * fluting)
        bed.push([
          x,
          z,
          deck + sy * (0.108 - 0.127 * u + 0.026 * rib) - groove * (0.55 + 0.45 * rib),
          light,
        ])
      }
      const row: Section[] = [
        [baseX, baseZ, -0.64 * sy, 0.25],
        [innerX, innerZ, girdle - 0.08, 0.21],
        [innerX, innerZ, height - 0.048, 0.45],
        [innerX + 0.018, innerZ + 0.018, height - 0.012, 0.85],
        [cx, cz, height],
        [cx + 0.44 * lip, cz + 0.44 * lip, height + 0.012],
        [cx + 0.77 * lip, cz + 0.77 * lip, height - 0.015],
        [cx + 0.9 * lip, cz + 0.9 * lip, height - 0.06],
        [cx + lip, cz + lip, deck + 0.14 * sy, 0.61],
        [cx + lip + 0.035, cz + lip + 0.035, deck + 0.09 * sy, 0.37],
        ...bed,
        [ox - head - 0.04, oz - head - 0.04, deck - 0.035, 0.54],
        [ox - head, oz - head, deck - 0.015, 0.86],
        [ox - head * 0.69, oz - head * 0.69, deck + 0.02],
        [ox - head * 0.33, oz - head * 0.33, deck + 0.022],
        [ox - 0.012, oz - 0.012, deck - 0.01],
        [ox, oz, deck - 0.06],
      ]
      if (overhang) {
        row.push(
          [ox - 0.01, oz - 0.01, deck - 0.19],
          [ox - 0.05, oz - 0.05, deck - 0.24, 0.79],
          [ox - 0.11, oz - 0.11, deck - 0.26, 0.43],
          [seatX + 0.03, seatZ + 0.03, deck - 0.37, 0.23],
          [seatX, seatZ, deck - 0.44, 0.34],
        )
      }
      row.push(
        [seatX, seatZ, -0.43 * sy, 0.42],
        [seatX - 0.08, seatZ - 0.08, -0.54 * sy, 0.46],
        [baseX + 0.11, baseZ + 0.11, -0.69 * sy, 0.45],
      )
      return row
    }),
  )

  const sample = roundStone(radius, surround === 'diamond' ? '#fffdf8' : '#ffffff', env)
  // The white gold setting shields the pavilion from direct studio light.
  sample.material.uniforms.absorb.value.addScalar(0.135)
  const mount = sweep(36, () => [
    [0.925, 0.925, -0.13, 0.2],
    [0.925, 0.925, 0.034, 0.15],
    [0.94, 0.94, 0.078, 0.26],
    [0.995, 0.995, 0.096, 0.28],
    [1.045, 1.045, 0.097, 0.64],
    [1.08, 1.08, 0.066],
    [1.12, 1.12, -0.04, 0.22],
    [1.16, 1.16, -0.31, 0.23],
  ]).scale(radius, radius, radius)
  const claw = new THREE.SphereGeometry(radius * 0.154, 12, 8)
  claw.deleteAttribute('uv')
  const color = new THREE.Float32BufferAttribute(
    new Float32Array(claw.attributes.position.count * 3).fill(1),
    3,
  )
  claw.setAttribute('color', color)
  positions.forEach(({ a, x, z }, i) => {
    const gem = sample.clone()
    const outward = new THREE.Vector3(sin(a) / rx, 0, -cos(a) / rz).normalize()
    const slope = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(outward.z, 0, -outward.x),
      0.087,
    )
    gem.position.set(x, deck + 0.098 * sy, z)
    // Vary facet alignment so adjacent diamonds return different softboxes.
    gem.rotation.y = i * 2.39996
    gem.quaternion.premultiply(slope)
    assembly.add(gem)
    const origin = new THREE.Matrix4().makeRotationFromQuaternion(slope).setPosition(gem.position)
    parts.push(mount.clone().applyMatrix4(origin))
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        const b = a + side * 0.68 + (end === -1 ? PI : 0)
        parts.push(
          claw
            .clone()
            .scale(1, 1.7, 1)
            .translate(0.97 * radius * sin(b), 0.065 * radius, -0.97 * radius * cos(b))
            .applyMatrix4(origin),
        )
      }
  })
  const setting = new THREE.Mesh(mergeGeometries(parts), metal)
  setting.name = 'White gold • ' + code
  assembly.add(setting)
  return group
}
