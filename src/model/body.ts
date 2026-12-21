import { BufferGeometry, Float32BufferAttribute, Group, Material, Mesh, Vector3 } from 'three'

// Millimetres. Y points through the crown, Z through the finger opening.
// The published 12 x 10 stone sets the scale. The shank and relief depths
// are visual estimates from the two photographed shoulder elevations.
type Side = 1 | -1
type Metals = { gold: Material; recess: Material; satin: Material }
const bore = 9.5
const { abs, max, min, sqrt, sin, cos, PI, atan2, hypot } = Math
const mix = (a: number, b: number, f: number) => a + f * (b - a)
const ramp = (t: number) => {
  t = min(1, max(0, t))
  return t * t * (3 - 2 * t)
}

export function bezelHeight(rx: number) {
  return 13.35 - (rx - 5.62) * 0.5
}

function halfWidth(v: number) {
  return 2.54 + 0.78 * (1 - v) + (1 - v) ** 2 * (5.1 + 6.44 * v)
}

// t runs from -1 to 1 across the crest. The top arc is coincident with the
// base of the bezel. Lower down a central arris emerges under the year shield.
function shoulder(t: number, v: number) {
  const w = halfWidth(v)
  const flare = ramp((v - 0.36) / 0.64)
  const y = 11.1 - 16.2 * v + (hypot(t, 0.035) - 0.035) * 1.64 * flare
  const z = t * w
  const xMid =
    y >= 0 ? 11.82 - (11.82 - 8.3) * (y / 11.1) ** 2 : sqrt((11.82 - 0.42 * ramp(-y / 5.1)) ** 2 - y * y)
  const curvature = 0.15 + (8.42 / 9.3 - 0.15) * (1 - v) ** 1.8
  const x = xMid * sqrt(1 - (t * curvature) ** 2) - flare * 0.1 * abs(t)
  return new Vector3(x, y, z)
}

export function shoulderPoint(side: Side, u: number, v: number) {
  const p = shoulder(1 - 2 * u, min(1, v))
  p.x *= side
  p.z *= side
  return p
}

// Skin one or more rows, welding periodic seams for smooth metal highlights.
function skin(rows: Vector3[][], material: Material, flip = false, loop = false) {
  const xyz: number[] = [],
    triangles: number[] = []
  const n = rows[0].length
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i < n; i++) {
      const p = rows[j][i]
      xyz.push(p.x, p.y, p.z)
      if (j === 0 || (!loop && i === n - 1)) continue
      const a = n * (j - 1) + i,
        b = n * (j - 1) + ((i + 1) % n)
      if (flip) triangles.push(a, a + n, b, b, a + n, b + n)
      else triangles.push(a, b, a + n, b, b + n, a + n)
    }
  }
  return indexedMesh(xyz, triangles, material)
}

function indexedMesh(xyz: number[], triangles: number[], material: Material) {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  g.setIndex(triangles)
  g.computeVertexNormals()
  return new Mesh(g, material)
}

const samples = <T>(n: number, fn: (t: number, i: number) => T) =>
  Array.from({ length: n + 1 }, (_, i) => fn(i / n, i))

function radial(p: Vector3, h: number) {
  const r = hypot(p.x, p.y)
  p.x += (p.x / r) * h
  p.y += (p.y / r) * h
  return p
}

// On the palm, maintain the smoothly rolled edges of the shoulders. Flatten
// the chevron into the lower shank as it approaches the six o'clock point.
function palm(t: number, v: number, h: number, sculptured: boolean, side: Side = 1) {
  const start = shoulder(t, 1)
  const theta = mix(atan2(start.x, start.y), PI, v)
  const r = mix(hypot(start.x, start.y), 11.12 - 0.12 * t * t, ramp(v / 0.72))
  let grain = 0
  if (sculptured) {
    // Signed distance keeps the chased texture continuous at the bottom.
    const d = (1 - v) * side
    const w = t * side + 0.024 * cos(19 * d + t * side * 7) + 0.018 * cos(52 * d - t * side * 12)
    grain =
      (0.036 * sin(44 * w) + 0.042 * sin(26 * w + 3 * cos(d * 25)) + 0.021 * sin(71 * w + cos(50 * d))) *
      ramp(v / 0.14) *
      ramp((1 - abs(t)) / 0.12)
  }
  const x = (r + h + grain) * sin(theta),
    y = (r + h + grain) * cos(theta)
  const z = t * mix(2.32, 2.54, (1 - v) ** 3)
  return new Vector3(x, y, z)
}

function orient(p: Vector3, side: Side) {
  p.x *= side
  p.z *= side
  return p
}

// Fillet from the outer edge towards the gently rounded finger contact.
// All sections meet on this common profile including the two short end caps.
function borePoint(p: Vector3) {
  const s = bore / hypot(p.x, p.y)
  return new Vector3(p.x * s, p.y * s, p.z - Math.sign(p.z) * 0.2)
}
function edgeProfile(p: Vector3) {
  const q = borePoint(p)
  const out = Math.sign(p.z)
  return [
    p,
    radial(p.clone(), -0.024).setZ(p.z + out * 0.068),
    radial(p.clone(), -0.102).setZ(p.z + out * 0.103),
    radial(p.clone(), -0.24).setZ(p.z + out * 0.109),
    p
      .clone()
      .lerp(q, 0.47)
      .setZ(p.z + out * 0.082),
    radial(q.clone(), 0.35).setZ(q.z + out * 0.229),
    radial(q.clone(), 0.18).setZ(q.z + out * 0.178),
    radial(q.clone(), 0.06).setZ(q.z + out * 0.107),
    radial(q.clone(), 0.012).setZ(q.z + out * 0.05),
    q,
  ]
}

function rightAngleTo(p: Vector3) {
  return atan2(p.z / 9.3, p.x / 8.3)
}

function bridge(p: Vector3) {
  const a = rightAngleTo(p)
  const r = hypot(p.x / 8.3, p.z / 9.3)
  return samples(28, (t) => {
    const angle = mix(a, PI - a, t)
    return new Vector3(8.3 * r * cos(angle), p.y, mix(p.z, p.z + 0.23, 4 * t * (1 - t)))
  })
}

function crown(group: Group, m: Metals, boundary: Vector3[]) {
  const angles = boundary.map(rightAngleTo)
  function oval(r: number, y: number) {
    return angles.map((a) => new Vector3(r * cos(a), y, (r + 1) * sin(a)))
  }
  const moulding = [
    boundary,
    oval(8.3, 11.22),
    oval(8.33, 11.27),
    oval(8.34, 11.31),
    oval(8.32, 11.37),
    oval(8.25, 11.44),
    oval(8.25, 11.49),
    oval(8.28, 11.54),
    oval(8.54, 11.61),
    oval(8.61, 11.65),
    oval(8.64, 11.74),
    oval(8.62, 11.91),
    oval(8.57, 12.1),
    oval(8.53, 12.16),
    oval(8.48, 12.18),
    oval(8.39, 12.19),
    oval(8.33, 12.16),
    oval(8.3, 12.12),
    oval(8.26, bezelHeight(8.26)),
  ]
  // The rails end in closely spaced vertices. Derive the meridian normals
  // analytically to avoid visible seams from unequal angular weights.
  function polished(rows: Vector3[][], metal: Material, start = 0) {
    const mesh = skin(rows, metal, true, true)
    const normals = mesh.geometry.attributes.normal
    const radii = rows.map((row) => row[frameSteps / 2 + railSection.length - 1].x)
    for (let i = start; i < rows.length; i++) {
      const r = radii[i]
      const slope = new Vector3()
      for (const j of [i - 1, i])
        if (j >= start && j + 1 < rows.length)
          slope.add(new Vector3(radii[j + 1] - radii[j], rows[j + 1][0].y - rows[j][0].y).normalize())
      const { x: dr, y: dy } = slope
      angles.forEach((a, k) => {
        const c = cos(a),
          s = sin(a)
        const l = hypot(dy * (r + 1) * c, -dr * (r + c * c), dy * r * s)
        normals.setXYZ(
          i * angles.length + k,
          (dy * (r + 1) * c) / l,
          (-dr * (r + c * c)) / l,
          (dy * r * s) / l,
        )
      })
    }
    group.add(mesh)
  }
  polished(moulding, m.gold, 1)
  polished(
    [
      oval(8.26, bezelHeight(8.26)),
      oval(7.95, bezelHeight(7.95)),
      oval(5.93, bezelHeight(5.93)),
      oval(5.62, bezelHeight(5.62)),
    ],
    m.recess,
  )
  polished(
    [
      oval(5.62, bezelHeight(5.62)),
      oval(5.59, 13.38),
      oval(5.57, 13.45),
      oval(5.52, 13.91),
      oval(5.48, 14.02),
      oval(5.39, 14.11),
      oval(5.24, 14.17),
      oval(5.09, 14.2),
      oval(4.99, 14.19),
      oval(4.91, 14.14),
      oval(4.88, 14.08),
      oval(5.04, 14.0),
      oval(5.06, 13.85),
      oval(4.62, 13.5),
    ],
    m.gold,
  )
  return oval(4.62, 13.5)
}

// Join two concentric courses of different resolutions without a crack at
// the seat. Both are traversed in increasing azimuth around the Y axis.
function seatWall(bottom: Vector3[], top: Vector3[], metal: Material) {
  const azimuth = (p: Vector3) => atan2(p.z, p.x)
  const ordered = (points: Vector3[]) => points.slice().sort((a, b) => azimuth(a) - azimuth(b))
  const a = ordered(bottom),
    b = ordered(top)
  const xy = a.concat(b).flatMap((p) => p.toArray())
  const triangles: number[] = []
  let i = 0,
    j = 0
  const angle = (points: Vector3[], k: number) =>
    k < points.length ? azimuth(points[k]) : k === points.length ? azimuth(points[0]) + 2 * PI : Infinity
  while (i < a.length || j < b.length) {
    const start = i % a.length,
      end = a.length + (j % b.length)
    if (angle(a, i + 1) < angle(b, j + 1)) triangles.push(start, ++i % a.length, end)
    else triangles.push(start, a.length + (++j % b.length), end)
  }
  return indexedMesh(xy, triangles, metal)
}

// Opening entirely contained inside the shank. The rim follows the bore,
// turns a rounded corner and widens into the pavilion seat.
function gallery(group: Group, m: Metals, loop: Vector3[], seat: Vector3[]) {
  const aperture = loop.map((p) => atan2(p.z / 5.02, p.x / 4.02))
  function oval(r: number, lift: number) {
    return aperture.map((a) => {
      const x = r * cos(a)
      return new Vector3(x, sqrt(bore * bore - x * x) + lift, (r + 1) * sin(a))
    })
  }
  const rim = oval(4.35, 0)
  const rows = samples(12, (t) =>
    loop.map((p, i) => {
      const x = mix(p.x, rim[i].x, t)
      return new Vector3(x, sqrt(bore * bore - x * x), mix(p.z, rim[i].z, t))
    }),
  )
  rows.push(
    oval(4.18, 0.014),
    oval(4.08, 0.068),
    oval(4.02, 0.177),
    oval(4.02, 0.295),
    oval(4.08, 0.66),
    oval(4.3, 1.84),
  )
  group.add(skin(rows, m.gold, false, true), seatWall(rows[rows.length - 1], seat, m.gold))
}

const railSection = [
  [0, 0],
  [0.08, 0.046],
  [0.15, 0.155],
  [0.26, 0.212],
  [0.4, 0.245],
  [0.6, 0.252],
  [0.77, 0.227],
  [0.9, 0.175],
  [1, 0.093],
]

function sideRails(v: number, isPalm: boolean, sign: Side, isChased: boolean) {
  const width = isPalm ? 2.54 : halfWidth(v)
  const lip = isPalm ? 0.46 : mix(0.24, 0.46, ramp(v / 0.38))
  return railSection.map(([offset, h]) => {
    const t = (1 + (offset * lip) / width) * sign
    return isPalm ? palm(t, v, h, isChased) : radial(shoulder(t, v), h * mix(0.22, 1, ramp(v / 0.1)))
  })
}

const shankSteps = 72
const frameSteps = 72

// Half of a perimeter loop. The other half is a half turn about Y.
function fullLoop(half: Vector3[]) {
  return half.concat(half.map((p) => orient(p.clone(), -1)))
}

export function createBody(m: Metals, open: boolean, sculptured: boolean): Group {
  const group = new Group()
  group.name = 'Official Large • 12 × 10 mm'
  const upper = samples(shankSteps, (v) => samples(frameSteps, (t) => shoulder(2 * t - 1, v)))
  const palmSteps = [
    0,
    0.003,
    0.007,
    0.012,
    0.024,
    0.058,
    0.066,
    0.07,
    0.073,
    0.074,
    0.081,
    0.082,
    0.085,
    0.091,
    ...samples(sculptured ? 100 : 42, (t) => 0.099 + 0.901 * t),
  ]
  const palmOffsets = [
    0, 0.114, 0.165, 0.18, 0.185, 0.185, 0.18, 0.15, 0.07, 0.005, 0.005, 0.07, 0.12, 0.124,
  ]
  const lowerShank = (side: Side) =>
    palmSteps.map((v, i) =>
      samples(frameSteps, (t) => {
        const lip = (palmOffsets[i] ?? 0.105) * (1 - ramp((v - 0.1) / 0.22))
        return palm(t * 2 - 1, v, lip * ramp((1 - abs(t * 2 - 1)) / 0.07), sculptured, side)
      }),
    )

  const plus = samples(shankSteps, (v) => sideRails(v, false, 1, false)).concat(
    palmSteps.slice(1).map((v) => sideRails(v, true, 1, sculptured)),
  )
  const minus = plus.map((row) => row.map((p) => new Vector3(p.x, p.y, -p.z)))
  const rim = plus.map((row) => row[row.length - 1])
  const cap = bridge(rim[0])
  const seat = crown(
    group,
    m,
    fullLoop(
      [...minus[0].slice(1).reverse(), ...upper[0], ...plus[0].slice(1, -1), ...cap].slice(0, -1),
    ),
  )

  const apertureStart = 14
  const inside = rim.map((p) => {
    const q = borePoint(p)
    return samples(24, (t) => new Vector3(q.x, q.y, q.z * (1 - 2 * t)))
  })
  if (open) {
    gallery(
      group,
      m,
      fullLoop([
        ...inside[apertureStart].slice(1).reverse(),
        ...rim
          .slice(1, apertureStart + 1)
          .reverse()
          .map(borePoint),
        ...cap.slice(0, -1).map(borePoint),
        ...rim
          .slice(0, apertureStart)
          .map((p) => new Vector3(-p.x, p.y, p.z))
          .map(borePoint),
      ]),
      seat,
    )
  } else {
    const floor = seat.map((p) => new Vector3(p.x, 12.9, p.z))
    const center = new Vector3(0, 12.9, 0)
    const triangles = floor.flatMap((_, i) => [i, floor.length, (i + 1) % floor.length])
    group.add(
      skin([floor, seat], m.satin, false, true),
      indexedMesh(
        [...floor, center].flatMap((p) => p.toArray()),
        triangles,
        m.satin,
      ),
    )
    inside.unshift(
      ...cap.slice(cap.length >> 1, -1).map((p) => {
        const q = borePoint(new Vector3(-p.x, p.y, p.z))
        return samples(24, (t) => new Vector3(q.x, q.y, q.z * (1 - 2 * t)))
      }),
    )
  }

  // A single continuous side wall around each opening, including the rolled
  // finger-contact edge. Reverse the sweep on the opposite side of the band.
  const wall = [
    ...rim.slice(1).reverse(),
    ...cap.slice(0, -1),
    ...rim.slice(0, -1).map((p) => new Vector3(-p.x, p.y, p.z)),
  ].map(edgeProfile)
  for (const side of [1, -1] as const) {
    const half = new Group()
    const lower = lowerShank(side)
    half.rotation.y = side === 1 ? 0 : PI
    half.add(skin(upper, m.recess))
    half.add(skin(plus, m.gold))
    half.add(skin(minus, m.gold, true))
    half.add(skin(lower.slice(0, 10), m.gold))
    half.add(skin(lower.slice(9, 11), m.recess))
    half.add(skin(lower.slice(10), m.gold))
    half.add(skin(open ? inside.slice(apertureStart) : inside, m.gold))
    half.add(
      skin(
        edgeProfile(rim[0]).map((_, i) => wall.map((row) => row[i])),
        m.gold,
        false,
        true,
      ),
    )
    group.add(half)
  }
  return group
}
