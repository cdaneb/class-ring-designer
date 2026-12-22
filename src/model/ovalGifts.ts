import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { engravedGifts, type Gift } from '../gifts'
import { getStone } from '../stones'
import { accentColor } from '../extras'
import { bezelHeight } from './body'
import { createBezel, bezelShading } from './bezel'
import { createCluster } from './cluster'
import { createGem } from './gem'
import { createInset } from './inset'
import { createEngraving } from './engraving'

const { sin, cos, PI } = Math
const V = T.Vector3
type Part = T.BufferGeometry
const TAU = 2 * PI

// Build the links, pins and small fasteners in place, then draw the polished
// parts together. Each link still passes through its neighbours in 3D.
function hardware(name: string, parts: Part[], metal: T.Material) {
  const shaded = parts.some((p) => p.hasAttribute('color'))
  if (shaded) {
    metal = metal.clone()
    metal.vertexColors = true
  }
  for (const p of parts) {
    if (shaded && !p.hasAttribute('color')) {
      p.setAttribute(
        'color',
        new T.Float32BufferAttribute(new Float32Array(p.attributes.position.count * 3).fill(1), 3),
      )
    }
    p.deleteAttribute('uv')
    if (!p.index) p.setIndex(Array.from({ length: p.attributes.position.count }, (_, i) => i))
  }
  const group = new T.Group()
  group.name = name
  group.add(new T.Mesh(mergeGeometries(parts), metal))
  return group
}
function turned(profile: number[][]) {
  return new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    64,
  )
}
function wire(points: T.Vector3[], radius: number, segments = 32) {
  return new T.TubeGeometry(new T.CatmullRomCurve3(points), segments, radius, 10)
}
function rounded(w: number, h: number, d: number, bevel: number) {
  return new RoundedBoxGeometry(w, h, d, 3, bevel)
}
function chain(points: T.Vector3[], length: number, halfWidth: number, gauge: number) {
  const curve = new T.CatmullRomCurve3(points)
  const count = Math.round(curve.getLength() / (2 * (length - gauge * 1.1)))
  const link = new T.TubeGeometry(
    new T.CatmullRomCurve3(
      Array.from(
        { length: 16 },
        (_, i) => new V(length * cos((i * PI) / 8), halfWidth * sin((i * PI) / 8), 0),
      ),
      true,
    ),
    32,
    gauge,
    8,
    true,
  )
  // Dim the inner wall and the places where the adjacent links meet.
  // These shadows also keep polished silver readable at thumbnail sizes.
  const { position, normal } = link.attributes
  const shade: number[] = []
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / length,
      y = position.getY(i) / halfWidth
    const inside = normal.getX(i) * x + normal.getY(i) * y
    const value =
      (0.16 + 0.44 * T.MathUtils.smoothstep(inside, -0.65, 0.75)) *
      (1 - 0.61 * T.MathUtils.smoothstep(Math.abs(x), 0.57, 1.14))
    shade.push(value, value, value)
  }
  link.setAttribute('color', new T.Float32BufferAttribute(shade, 3))
  return Array.from({ length: count + 1 }, (_, i) => {
    const u = i / count
    const t = curve.getTangentAt(u)
    const n = t
      .clone()
      .cross(new V(0, 1, 0))
      .normalize()
    n.applyAxisAngle(t, (i % 2 ? 0.96 : -0.61) + 0.07 * sin(i * 1.71))
    const frame = new T.Matrix4().makeBasis(t, n, t.clone().cross(n)).setPosition(curve.getPointAt(u))
    return link.clone().applyMatrix4(frame)
  })
}

// Shared by the two necklace dies. The bail starts at the top of the casting,
// with the chain running through its two folded rails toward negative Z.
export function createPendantChain(metal: T.Material): T.Group {
  const parts: Part[] = [
    new T.TorusGeometry(0.48, 0.185, 12, 36).rotateX(PI / 2).translate(0, 0, -0.27),
    rounded(0.95, 0.87, 0.94, 0.22).translate(0, 0, -0.86),
    rounded(2.7, 0.49, 0.53, 0.19).translate(0, -0.93, -3.76),
  ]
  for (const side of [-1, 1]) {
    const p = (x: number, y: number, z: number) => new V(side * x, y, -z)
    parts.push(
      wire(
        [
          p(0.1, 0, 0.61),
          p(0.36, 0.5, 1.05),
          p(0.85, 1, 2.34),
          p(1.39, 1.05, 4.02),
          p(1.5, 0.74, 4.58),
          p(1.53, 0, 4.86),
          p(1.5, -0.74, 4.58),
          p(1.39, -1.05, 4.02),
          p(0.85, -1, 2.34),
          p(0.36, -0.5, 1.05),
          p(0.1, 0, 0.61),
        ],
        0.305,
        56,
      ),
    )
  }
  parts.push(
    ...chain(
      [
        new V(-5.82, 0.12, -15.4),
        new V(-4.18, 0, -10.28),
        new V(-2.06, 0, -4.42),
        new V(0, 0, -3.73),
        new V(2.06, 0, -4.42),
        new V(4.18, 0, -10.28),
        new V(5.82, 0.12, -15.4),
      ],
      0.86,
      0.54,
      0.176,
    ),
  )
  return hardware('Pendant bail and cable chain', parts, metal)
}

// A post, stepped pressure plate and two folded spring leaves. Place the
// origin against the back of the pin. The release tabs point away from it.
export function createPinClasp(metal: T.Material): T.Group {
  const parts: Part[] = [
    turned([
      [0, -7.65],
      [0.29, -7.2],
      [0.32, -6.91],
      [0.32, -0.8],
      [0.46, -0.47],
      [1.01, -0.32],
      [1.2, -0.08],
      [1.2, 0.08],
      [0, 0.08],
    ]),
    turned([
      [0, -5.39],
      [0.84, -5.39],
      [1.27, -5.26],
      [2.95, -5.26],
      [3.42, -5.42],
      [3.6, -5.38],
      [3.68, -5.27],
      [3.67, -5.06],
      [3.54, -4.93],
      [2.75, -4.68],
      [1.84, -4.6],
      [0.74, -4.72],
      [0, -4.77],
    ]),
    new T.TorusGeometry(2.83, 0.095, 8, 48).rotateX(PI / 2).translate(0, -5.26, 0),
  ]
  for (const side of [-1, 1]) {
    const shape = new T.Shape()
    shape.moveTo(0.32, -6.84)
    shape.bezierCurveTo(0.28, -7.81, 3.2, -8.29, 3.2, -6.19)
    shape.quadraticCurveTo(3.2, -5.2, 2.28, -5.1)
    shape.lineTo(1.39, -5.1)
    shape.lineTo(1.39, -5.36)
    shape.bezierCurveTo(4.05, -5.32, 2.71, -8.33, 0.68, -6.82)
    shape.lineTo(0.53, -5.88)
    shape.lineTo(0.31, -5.88)
    shape.closePath()
    const wing = new T.ExtrudeGeometry(shape, {
      depth: 1.84,
      curveSegments: 22,
      bevelSize: 0.055,
      bevelThickness: 0.075,
      bevelSegments: 3,
    })
    wing.translate(0, 0, -0.92)
    if (side < 0) wing.rotateY(PI)
    parts.push(wing)
  }
  return hardware('Post with butterfly clutch', parts, metal)
}

const backY = 10.14
const fits = {
  large: [1, 1, 1],
  medium: [4 / 5, 0.85, 5 / 6],
  miniature: [0.5, 0.62, 3.5 / 6],
}
function surfaces(g: Gift) {
  const color = { yellow: 0xf0ca83, white: 0xe8e5df, silver: 0xe4e9ee, vermeil: 0xffbe51 }[g.metal]
  const gold = new T.MeshStandardMaterial({ color, metalness: 1, roughness: 0.185 })
  const satin = new T.MeshStandardMaterial({ color, metalness: 1, roughness: 0.36 })
  satin.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 plate;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n plate=position.xz;',
      )
    shader.fragmentShader =
      'varying vec2 plate;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `vec2 mill = floor(plate*vec2(5.,97.));
      float grain=fract(sin(dot(mill, vec2(89.13,18.57)))*12522.);
      float edge=length(plate/vec2(7.69,8.69));
      outgoingLight*=(.92+.16*grain)*(1.-.19*smoothstep(.86,1.,edge));
      #include <opaque_fragment>`,
      )
  }
  satin.customProgramCacheKey = () => 'gift-satin'
  const recess = g.natural
    ? satin.clone()
    : new T.MeshStandardMaterial({ color: 0x181411, metalness: 0.6, roughness: 0.56 })
  if (g.natural) recess.color.multiplyScalar(0.58)
  bezelShading(recess)
  // This version of the die may move with a clip or one of two cufflinks.
  // Sample the ring's occlusion mask in local casting coordinates.
  const before = recess.onBeforeCompile
  recess.onBeforeCompile = (shader, renderer) => {
    before.call(recess, shader, renderer)
    shader.vertexShader = shader.vertexShader.replace(/bezelPos\s*=\s*[^;]+;/, 'bezelPos = position;')
  }
  recess.customProgramCacheKey = () => 'oval-accessory-occlusion'
  return { gold, satin, recess }
}

// A die shares the ring's lettering and seat, with a shallow rolled sidewall
// and a flat reverse. Sweep independent sections to retain sharp seams.
function casting(rows: number[][], material: T.Material) {
  const xyz: number[] = [],
    index: number[] = []
  const n = 160
  for (let j = 0; j < rows.length; j++) {
    const [r, y] = rows[j]
    for (let i = 0; i < n; i++) {
      const angle = (TAU * i) / n
      xyz.push(r * cos(angle), y, (r + 1) * sin(angle))
      if (!j) continue
      const a = (j - 1) * n + i,
        b = (j - 1) * n + ((i + 1) % n)
      index.push(a, b, a + n, b, b + n, a + n)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return new T.Mesh(geo, material)
}

function medallion(g: Gift, env: T.Texture, m: ReturnType<typeof surfaces>) {
  const { gold, satin, recess } = m
  const face = new T.Group()
  const [sx, sy, sz] = fits[g.size]
  face.scale.set(sx, sy, sz)
  face.position.y = -backY * sy
  const center = g.cluster?.center ?? g.stone
  const open = !!(center && getStone(center).transparent)
  const outer = [8.26, bezelHeight(8.26)],
    inner = [5.62, bezelHeight(5.62)]
  face.add(
    casting([inner, outer], recess),
    createBezel(gold),
    casting(
      [
        outer,
        [8.31, 12.12],
        [8.39, 12.17],
        [8.49, 12.16],
        [8.59, 12.09],
        [8.65, 11.91],
        [8.65, 11.76],
        [8.61, 11.66],
        [8.54, 11.63],
        [8.51, 11.57],
        [8.54, 11.5],
        [8.57, 11.43],
        [8.54, 10.85],
        [8.49, 10.62],
        [8.36, 10.39],
        [8.12, 10.2],
        [7.96, backY],
        [7.83, backY - 0.02],
        [7.74, backY + 0.02],
        [7.69, backY],
      ],
      gold,
    ),
    casting(
      [
        [4.4, 12.88],
        [4.53, 13.35],
        [5.01, 13.95],
        [5.05, 14],
        [4.88, 14.08],
        [4.91, 14.14],
        [4.99, 14.19],
        [5.09, 14.2],
        [5.24, 14.17],
        [5.39, 14.11],
        [5.48, 14.02],
        [5.52, 13.91],
        [5.57, 13.45],
        [5.59, 13.38],
        inner,
      ],
      gold,
    ),
  )
  if (open) {
    face.add(
      casting(
        [
          [7.69, backY],
          [3.58, backY],
          [3.5, backY - 0.025],
          [3.42, backY - 0.05],
          [3.29, backY],
          [3.22, backY + 0.13],
          [3.21, backY + 0.27],
          [3.33, backY + 0.82],
          [4.4, 12.88],
        ],
        satin,
      ),
    )
  } else {
    const disk = (r: number, y: number, up: boolean) =>
      new T.Mesh(
        new T.CircleGeometry(r, 160)
          .rotateX(((up ? -1 : 1) * PI) / 2)
          .scale(1, 1, (r + 1) / r)
          .translate(0, y, 0),
        satin,
      )
    face.add(disk(7.69, backY, false), disk(4.4, 12.88, true))
  }
  if (g.initials && engravedGifts.includes(g.kind)) {
    const letters = createEngraving(
      { style: 'block', line1: Array.from(g.initials).slice(0, 3).join(''), line2: '', second: false },
      'large',
      gold,
    )
    // Reuse the normal-mapped inscription on a flat patch of the reverse,
    // leaving space for the light aperture or the cufflink foot.
    letters.traverse((part) => {
      if (part instanceof T.Mesh) {
        part.geometry.dispose()
        part.geometry = new T.PlaneGeometry(18, 3.9).rotateX(PI / 2)
        part.position.set(0, backY - 0.013, open ? 6.07 : g.kind === 'cufflinks' ? 4.25 : 0)
      }
    })
    face.add(letters)
  }
  const c = g.cluster
  if (c) {
    face.add(createCluster(c.code, c.surround, c.center, env, open))
  } else if (g.stone) {
    face.add(
      createGem(
        g.stone,
        g.cut ?? getStone(g.stone).cuts[0],
        env,
        open,
        g.size === 'large' && g.stone === 'black-star-sapphire',
        gold,
      ),
    )
    if (g.mount) {
      const { style, weight, inset } = g.mount
      const [num, den] = weight.split('-').map(Number)
      face.add(createInset(style, accentColor(inset), num / den, gold, env, g.size, g.stone))
    }
  } else {
    // A flat, matte insert marks the unconfigured seat in base-only previews.
    const blank = turned([
      [0, 13.28],
      [4.76, 13.58],
      [4.98, 14],
      [4.85, 14.02],
      [0, 14.05],
    ]).scale(1, 1, 1.2)
    const insert = new T.Mesh(blank, new T.MeshStandardMaterial({ color: 0x222021, roughness: 0.62 }))
    insert.name = 'Unconfigured seat'
    face.add(insert)
  }
  return face
}

function charmRing(metal: T.Material) {
  return hardware(
    'Charm ring',
    [
      new T.TorusGeometry(1.56, 0.235, 12, 64).rotateX(PI / 2).translate(0, 0, -1.91),
      new T.TorusGeometry(0.49, 0.145, 10, 28).rotateY(PI / 2).translate(0, 0, -0.32),
      rounded(0.91, 0.92, 0.64, 0.2).translate(0, 0, 0.05),
    ],
    metal,
  )
}

function tieTack(metal: T.Material) {
  // Medium head, spring catch and safety bar. Arc-length sampling along the
  // slack chain keeps links engaged as the chain rises to each attachment.
  const parts: Part[] = [
    turned([
      [0, -7.36],
      [0.39, -6.82],
      [0.39, -0.69],
      [0.61, -0.39],
      [1.19, -0.24],
      [1.32, 0.1],
      [0, 0.1],
    ]),
    turned([
      [0, -8.52],
      [1.21, -8.52],
      [1.4, -8.36],
      [1.48, -7.9],
      [1.52, -7.71],
      [2.48, -7.61],
      [2.66, -7.52],
      [2.78, -7.31],
      [2.78, -5.59],
      [2.84, -5.47],
      [3.11, -5.35],
      [3.15, -5.14],
      [3.03, -4.93],
      [2.16, -4.81],
      [1.93, -4.6],
      [0.96, -4.57],
      [0.44, -4.69],
      [0, -4.69],
    ]),
    new T.TorusGeometry(2.77, 0.12, 8, 48).rotateX(PI / 2).translate(0, -7.07, 0),
    new T.TorusGeometry(2.77, 0.12, 8, 48).rotateX(PI / 2).translate(0, -6.01, 0),
    new T.TorusGeometry(0.73, 0.18, 10, 28).rotateX(PI / 2).translate(-3.07, -6.51, 0.58),
  ]
  const end = -35.8
  const bar = turned([
    [0, -10.95],
    [0.66, -10.94],
    [0.79, -10.83],
    [0.84, -10.59],
    [0.84, 10.59],
    [0.79, 10.83],
    [0.66, 10.94],
    [0, 10.95],
  ])
    .rotateX(PI / 2)
    .rotateY(-0.76)
    .translate(end, -6.51, -1.03)
  parts.push(
    bar,
    new T.TorusGeometry(1.06, 0.22, 10, 32).rotateX(PI / 2).translate(end + 0.37, -6.51, -0.27),
    ...chain(
      [
        new V(end + 0.9, -6.51, 0.4),
        new V(-28.2, -6.4, 7),
        new V(-19, -6.27, 9.35),
        new V(-10.7, -6.4, 7.05),
        new V(-3.8, -6.51, 1.22),
      ],
      0.94,
      0.62,
      0.21,
    ),
  )
  return hardware('Tie tack with spring catch and safety bar', parts, metal)
}

function tieClip(metal: T.Material) {
  // The rear lever opens about a riveted transverse hinge. The profile
  // includes the folded thumb rest and the row of teeth at the far jaw.
  const parts: Part[] = [
    rounded(42.2, 0.89, 5.22, 0.28).translate(0, -0.43, 0),
    rounded(2.1, 1.59, 3.24, 0.32).translate(-11.6, -1.5, 0),
    new T.CylinderGeometry(0.51, 0.51, 4.9, 32).rotateX(PI / 2).translate(-11.6, -2.02, 0),
  ]
  const shape = new T.Shape()
  shape.moveTo(-20.92, -3.94)
  shape.lineTo(-19.91, -3.87)
  shape.bezierCurveTo(-16.3, -3.49, -13.43, -1.64, -10.94, -1.54)
  shape.lineTo(6.56, -1.54)
  shape.quadraticCurveTo(7.58, -1.54, 7.9, -2.09)
  shape.lineTo(7.42, -2.42)
  shape.lineTo(-9.55, -2.5)
  shape.bezierCurveTo(-13.78, -2.59, -17.8, -4.58, -20.86, -4.79)
  shape.closePath()
  parts.push(
    new T.ExtrudeGeometry(shape, {
      depth: 3.54,
      bevelSize: 0.09,
      bevelThickness: 0.14,
      bevelSegments: 4,
    }).translate(0, 0, -1.77),
  )
  for (const sign of [-1, 1]) {
    parts.push(
      new T.CylinderGeometry(0.94, 0.94, 0.53, 36).rotateX(PI / 2).translate(-11.6, -2.02, sign * 1.95),
    )
    parts.push(
      new T.CylinderGeometry(0.36, 0.36, 0.14, 24).rotateX(PI / 2).translate(-11.6, -2.02, sign * 2.44),
    )
  }
  for (let i = 0; i < 8; i++) {
    parts.push(rounded(0.29, 0.61, 3.45, 0.09).translate(0.65 + i * 0.82, -1.22, 0))
    parts.push(rounded(0.27, 0.21, 3.45, 0.075).translate(-20.4 + i * 0.66, -4.79 + i * 0.159, 0))
  }
  return hardware('Tie clip with hinged spring jaw', parts, metal)
}

function cuffBar(metal: T.Material) {
  const stem = new V(0, -8.76, -12.68)
  const parts: Part[] = [
    turned([
      [0, -1.13],
      [1.67, -1.12],
      [1.88, -0.85],
      [2.18, -0.32],
      [2.23, 0.06],
      [0, 0.06],
    ]),
    rounded(2.48, 1.53, stem.length() + 0.4, 0.24)
      .rotateX(-Math.atan2(-stem.y, -stem.z))
      .translate(0, stem.y / 2, stem.z / 2),
    turned([
      [0, -9.07],
      [0.57, -8.99],
      [1.17, -8.63],
      [1.72, -8.18],
      [1.86, -7.82],
      [1.87, 7.82],
      [1.72, 8.18],
      [1.17, 8.63],
      [0.57, 8.99],
      [0, 9.07],
    ])
      .rotateZ(PI / 2)
      .translate(0, stem.y, stem.z),
  ]
  for (const angle of [0, PI / 2, PI, PI * 1.5]) {
    parts.push(
      rounded(15.89, 0.57, 1.64, 0.28)
        .rotateX(angle)
        .translate(0, stem.y + 1.69 * cos(angle), stem.z + 1.69 * sin(angle)),
    )
  }
  for (const side of [-1, 1]) {
    parts.push(
      new T.TorusGeometry(1.85, 0.115, 10, 36).rotateY(PI / 2).translate(7.64 * side, stem.y, stem.z),
    )
  }
  parts.push(
    turned([
      [0, -2.2],
      [0.81, -2.18],
      [0.91, -2.05],
      [0.91, 2.05],
      [0.81, 2.18],
      [0, 2.2],
    ]).translate(0, stem.y, stem.z),
  )
  return hardware('Cufflink toggle and rivet', parts, metal)
}

export function createOvalGift(g: Gift, env: T.Texture): T.Group {
  const m = surfaces(g)
  const object = new T.Group()
  const head = medallion(g, env, m)
  object.add(head)
  const [sx, sy, sz] = fits[g.size]
  if (g.kind === 'pendant' || g.kind === 'charm') {
    const charm = g.kind === 'charm'
    const loop = charm ? charmRing(m.gold) : createPendantChain(m.gold)
    loop.position.set(0, 1.12 * sy, -9.55 * sz)
    if (!charm) loop.scale.setScalar(0.69 + 0.31 * sx)
    object.add(loop)
  } else if (g.kind === 'lapel-pin') {
    const clasp = createPinClasp(m.gold)
    clasp.scale.setScalar(0.76)
    object.add(clasp)
  } else if (g.kind === 'tie-tack') object.add(tieTack(m.gold))
  else if (g.kind === 'tie-clip') object.add(tieClip(m.gold))
  else if (g.kind === 'cufflinks') {
    object.add(cuffBar(m.gold))
    const partner = object.clone()
    object.rotation.y = 0.22
    object.position.set(-9.76, 0, -0.72)
    partner.rotation.y = -0.045
    partner.position.set(9.76, 0, 0.72)
    const pair = new T.Group()
    pair.add(object, partner)
    return frame(pair, g.kind)
  }
  return frame(object, g.kind)
}

function frame(object: T.Group, kind: string) {
  const bounds = new T.Box3().setFromObject(object, true)
  const center = bounds.getCenter(new V())
  const size = bounds.getSize(new V())
  object.position.sub(center)
  const group = new T.Group()
  group.name = 'Accessory • ' + kind
  group.add(object)
  group.scale.setScalar(25.7 / Math.max(size.x, size.y, size.z))
  return group
}
