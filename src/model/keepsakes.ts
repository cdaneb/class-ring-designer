import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { shoulderPoint } from './body'
import academyUrl from './academy-elevation.webp'
import classUrl from './class-elevation.webp'

type Photo = HTMLImageElement | HTMLCanvasElement
const { PI, sin, cos } = Math
let academy: HTMLImageElement
let crest: HTMLImageElement
let loading: Promise<void> | undefined

export function preloadKeepsakes(): Promise<void> {
  if (!loading) {
    academy = new Image()
    crest = new Image()
    academy.src = academyUrl
    crest.src = classUrl
    loading = Promise.all([academy.decode(), crest.decode()])
      .then(() => {})
      .catch((error) => {
        loading = undefined
        throw error
      })
  }
  return loading
}

function surface(color: number, roughness: number, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness })
}
function slab(
  group: T.Group,
  material: T.Material,
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  radius = 0,
) {
  const geometry = radius
    ? new RoundedBoxGeometry(width, height, depth, 4, radius)
    : new T.BoxGeometry(width, height, depth)
  const object = new T.Mesh(geometry, material)
  object.position.set(x, y, z)
  group.add(object)
  return object
}
function flat(group: T.Group, material: T.Material, w: number, d: number, y: number, z: number) {
  const plane = new T.Mesh(new T.PlaneGeometry(w, d), material)
  plane.rotation.x = -PI / 2
  plane.position.set(0, y, z)
  group.add(plane)
}

// Mitered sections. Follow the moulding from the outside wall across the
// stepped face into the recess, leaving the four seams sharply defined.
function rail(
  group: T.Group,
  material: T.Material,
  w: number,
  d: number,
  z: number,
  profile: [inset: number, y: number][],
) {
  const coords: number[] = [],
    indices: number[] = []
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]
  for (let face = 0; face < 4; face++) {
    const start = coords.length / 3
    profile.forEach(([u, y], i) => {
      for (const [sx, sz] of [corners[face], corners[(face + 1) % 4]]) {
        coords.push(sx * (w / 2 - u), y, z + sz * (d / 2 - u))
      }
      const a = start + 2 * i
      if (i) indices.push(a - 2, a, a - 1, a - 1, a, a + 1)
    })
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  group.add(new T.Mesh(geo, material))
}

// Object-space, quartersawn grain continues around the softened corners.
// Lower-frequency undulations model the figure under the clear lacquer.
function wood(color: number, clearcoat: number) {
  const mat = new T.MeshPhysicalMaterial({ color, roughness: 0.45, clearcoat, clearcoatRoughness: 0.22 })
  mat.specularIntensity = 0.52
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 timber;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n timber = position;',
      )
    shader.fragmentShader =
      /* glsl */ `
    varying vec3 timber;
    float cell(vec2 uv){
      vec3 p = fract(vec3(uv.xyx) * vec3(0.1031,0.1030,0.0973));
      p += dot(p, p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float woodNoise(vec2 uv){
      vec2 a=floor(uv), w=fract(uv);
      w=w*w*(3.-2.*w);
      return mix(mix(cell(a),cell(a+vec2(1.,0.)),w.x),
        mix(cell(a+vec2(0.,1.)),cell(a+vec2(1.)),w.x),w.y);
    }
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        /* glsl */ `
      #include <color_fragment>
      float s=timber.x*1.03+timber.z*.18;
      float r=timber.z+.83*timber.y;
      r+=.72*woodNoise(vec2(.19*s,.25*r))+.16*sin(.67*s+.35*r)+.035*woodNoise(vec2(.75*s,.5*r));
      vec2 board=vec2(s,r);
      float figure=woodNoise(board*vec2(.42,1.4));
      float band=woodNoise(board*vec2(.39,7.6));
      float strand=woodNoise(board*vec2(.79,16.));
      float pore=woodNoise(board*vec2(2.1,38.));
      float fibre=.5+.5*sin(55.*r+3.*band+.84*strand)*(1.-smoothstep(.013,.057,fwidth(r)));
      float light=.42+.43*figure+.31*band+.21*strand+.15*fibre-.32*pow(pore,4.);
      diffuseColor.rgb *= vec3(light,light*light,light*light);
    `,
      )
  }
  mat.customProgramCacheKey = () => 'keepsake-wood'
  return mat
}

function texture(source: Photo) {
  const map = new T.Texture(source)
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

// Recover a flat seal from the shoulder die, preserving the original UVs.
// The Academy mark is cut into the lacquer. The frame has a raised gold pin.
function emblem(group: T.Group, isBox: boolean, y: number, z: number) {
  const die = texture(isBox ? academy : crest)
  const geometry = new T.PlaneGeometry(1, 1, 112, 140)
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      v = 1 - uv.getY(i)
    if (isBox) {
      // Inverse of the surface projection used by scripts/academy-die.mjs.
      const p = shoulderPoint(-1, u, v)
      const depth = (-p.x + 0.2 * (p.y - 2)) / Math.hypot(1, 0.2)
      const k = (19.8 * 84.7) / (84.7 - depth)
      position.setXYZ(
        i,
        p.z * k * 0.0245,
        (((p.y - 2 + 0.2 * p.x) * k) / Math.hypot(1, 0.2)) * 0.0245,
        0,
      )
    } else {
      const width = 2.94 - 1.64 * v
      position.setXYZ(i, (u - 0.5) * width, (0.5 - v) * 2.91, 0)
    }
  }
  const mat = surface(isBox ? 0xffca87 : 0xffcb71, isBox ? 0.68 : 0.295, isBox ? 0.12 : 0.87)
  mat.map = die
  mat.alphaMap = die
  mat.alphaTest = isBox ? 0.34 : 0.092
  mat.bumpMap = die
  mat.bumpScale = isBox ? -0.032 : 0.044
  mat.displacementMap = die
  mat.displacementScale = isBox ? -0.013 : 0.075
  const mesh = new T.Mesh(geometry, mat)
  mesh.rotation.x = -PI / 2
  mesh.position.set(0, y, z)
  group.add(mesh)
}

const lids = new WeakMap<T.Group, T.Group>()
export function setBoxOpen(group: T.Group, fraction: number) {
  const lid = lids.get(group)
  if (!lid) return
  const open = T.MathUtils.clamp(fraction, 0, 1)
  lid.rotation.x = -open * 1.84
  // Keep the lid and base together in the viewer as the hinges swing.
  const box = lid.parent!
  box.position.set(0, -6.66 * sin((open * PI) / 2), 3.15 * open ** 3)
}

// Page 14. A square 4" case with a removable felt pad, hinged lid and
// separate upper and lower shells. The height is estimated from the photo.
function makeBox() {
  const group = new T.Group(),
    shell = new T.Group(),
    lid = new T.Group()
  group.name = 'Wooden keepsake box'
  lid.name = 'Hinged lid'
  group.add(shell)
  shell.add(lid)
  lids.set(group, lid)
  const size = 16.48
  const lacquer = wood(0x893418, 0.39)
  const felt = surface(0x231e1e, 0.95)
  felt.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 pad;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n pad=uv;')
    shader.fragmentShader =
      'varying vec2 pad;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float flock=fract(sin(dot(floor(pad*913.),vec2(12.99,78.231)))*42653.5)-.5;
      vec2 edge=.5-abs(pad-.5);
      float ao=smoothstep(.0,.08,min(edge.x,edge.y));
      outgoingLight *= (.35+.57*ao)*(.98+.5*flock);
      #include <opaque_fragment>`,
      )
  }
  felt.customProgramCacheKey = () => 'keepsake-felt'
  const seam = surface(0x0d0807, 0.95)
  const brass = surface(0xf3c471, 0.24, 0.94)
  slab(shell, lacquer, size - 0.064, 1.04, size - 0.064, 0, -3.51, 0, 0.22)
  rail(shell, lacquer, size, size, 0, [
    [0.18, -3.69],
    [0, -3.49],
    [0, -3.12],
    [0, 1.55],
    [0.036, 1.665],
    [0.137, 1.74],
    [0.282, 1.767],
    [0.716, 1.767],
    [0.789, 1.7],
    [0.81, 1.53],
    [0.81, -3.13],
  ])
  slab(shell, seam, 15.0, 3.3, 15.0, 0, -1.34, 0, 0.12)
  for (const side of [-1, 1]) {
    slab(shell, felt, 14.75, 1.31, 7.29, 0, 0.886, side * 3.69, 0.225)
  }
  const hinge = 1.82
  lid.position.set(0, hinge, -size / 2)
  const cover = new T.Group()
  cover.position.set(0, -hinge, size / 2)
  lid.add(cover)
  slab(cover, lacquer, size, 2.14, size, 0, 2.96, 0, 0.25)
  slab(cover, seam, 16.06, 0.166, 16.06, 0, 1.832, 0, 0.06)
  slab(cover, felt, 14.91, 0.215, 14.91, 0, 1.794, 0, 0.105)
  emblem(cover, true, 4.047, 0)
  for (const side of [-1, 1]) {
    const x = side * 4.99
    for (const part of [-1, 0, 1]) {
      const barrel = new T.Mesh(new T.CylinderGeometry(0.187, 0.187, 0.713, 24), brass)
      barrel.rotation.z = PI / 2
      barrel.position.set(x + part * 0.747, hinge, -8.284)
      shell.add(barrel)
    }
    for (const offset of [-1, 1]) {
      const parent = offset === 1 ? cover : shell
      slab(parent, brass, 2.09, 0.716, 0.063, x, hinge + offset * 0.498, -8.251, 0.031)
      for (const sx of [-0.646, 0.646]) {
        const screw = new T.Mesh(new T.SphereGeometry(0.112, 16, 10), brass)
        screw.position.set(x + sx, hinge + 0.528 * offset, -8.289)
        screw.scale.z = 0.41
        parent.add(screw)
        slab(parent, seam, 0.145, 0.023, 0.006, x + sx, hinge + 0.528 * offset, -8.335).rotation.z = 0.72
      }
    }
  }
  return group
}

function canvas(w: number, h: number) {
  const target = document.createElement('canvas')
  target.width = w
  target.height = h
  return target.getContext('2d')!
}

// A small original landscape print stands in for a personal photograph.
function landscape(ctx: CanvasRenderingContext2D) {
  const sky = ctx.createLinearGradient(0, 0, 0, 700)
  sky.addColorStop(0, '#6285a2')
  sky.addColorStop(0.45, '#efd5af')
  sky.addColorStop(0.53, '#fff0c5')
  sky.addColorStop(1, '#587991')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 500, 700)
  ctx.fillStyle = '#fff1c7'
  ctx.beginPath()
  ctx.arc(341, 219, 46, 0, 2 * PI)
  ctx.fill()
  let seed = 28
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  function bank(fill: string, l: number, r: number, y: number, slope: number, wave: number) {
    ctx.beginPath()
    ctx.moveTo(l, y + wave)
    for (let i = 0; i <= 200; i++) {
      const u = i / 200,
        x = l + (r - l) * u
      const ridge =
        0.35 * sin(i * 0.036 + y) + 0.3 * cos(i * 0.067) + 0.09 * sin(i * 0.167) + 0.042 * random()
      ctx.lineTo(x, y + slope * u + wave * (ridge - 1) * (1 - u) ** 0.53)
    }
    ctx.lineTo(l, y + slope)
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
  }
  bank('#bba595', 0, 500, 269, 81, 57)
  bank('#8b878b', 500, 0, 269, 93, 78)
  bank('#677789', 0, 461, 286, 93, 77)
  bank('#38566a', 500, 148, 312, 96, 73)
  bank('#213f50', 0, 310, 325, 140, 92)
  for (let i = 0; i < 1040; i++) {
    const x = random() * 500
    ctx.fillStyle = Math.abs(x - 339) < 55 * random() ? '#fff3c387' : '#f5ecd932'
    ctx.fillRect(x, 368 + random() * 290, random() * 19, 0.5 + random())
  }
  bank('#273d44', 500, 322, 400, 63, 82)
  // Granite battlements with arched openings and projecting turrets.
  const hall = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = '#9a7958'
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = '#63564c'
    ctx.fillRect(x, y, w * 0.39, h)
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = j === 0 ? '#28343c' : '#e0b678'
        ctx.fillRect(x + (i * w) / 5, y - 5 + j * 2, w * 0.109, 5)
      }
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < h / 23; j++) {
        ctx.fillStyle = random() > 0.87 ? '#ffe2a0' : '#263137'
        ctx.fillRect(x + ((i + 0.32) * w) / 4, y + 12 + j * 23, w * 0.11, 12)
      }
    ctx.fillStyle = '#ddac73'
    ctx.fillRect(x, y + 4, w, 2)
    for (const i of [x, x + w - 5]) {
      ctx.fillStyle = '#756357'
      ctx.fillRect(i, y - 11, 6, h + 11)
      ctx.fillStyle = '#cca472'
      ctx.fillRect(i + 4, y - 11, 2, h + 11)
    }
  }
  hall(-2, 420, 204, 180)
  hall(80, 334, 71, 263)
  hall(204, 469, 84, 122)
  hall(127, 442, 57, 144)
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 85; i++) {
      const x = random() * 510
      const y = 425 + j * 46 + x * 0.32 + random() * 46
      ctx.fillStyle = ['#7d642c', '#af602e', '#904424', '#354437', '#172d2b'][j]
      for (let k = 0; k < 7; k++) {
        ctx.beginPath()
        ctx.arc(x + random() * 20, y + random() * 17, 5 + random() * 15, 0, 2 * PI)
        ctx.fill()
      }
    }
}

function print(photo?: Photo) {
  const ctx = canvas(photo ? 900 : 500, photo ? 1260 : 700)
  if (photo) {
    const width = 'naturalWidth' in photo ? photo.naturalWidth : photo.width
    const height = 'naturalHeight' in photo ? photo.naturalHeight : photo.height
    const w = Math.min(width, (height * 5) / 7),
      h = (w * 7) / 5
    ctx.drawImage(photo, (width - w) / 2, (height - h) / 2, w, h, 0, 0, 900, 1260)
  } else landscape(ctx)
  const map = texture(ctx.canvas)
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshBasicMaterial({ map, toneMapped: false })
}

function foil() {
  const ctx = canvas(1024, 200)
  ctx.fillStyle = 'white'
  ctx.textAlign = 'center'
  for (const [s, baseline, size, width] of [
    ['UNITED STATES MILITARY ACADEMY', 55, 54, 973],
    ['WEST POINT', 180, 120, 729],
  ] as const) {
    ctx.font = size + 'px Georgia, "Times New Roman", serif'
    ctx.fillText(s, 512, baseline, width)
  }
  ctx.fillRect(32, 69, 960, 2.5)
  const mat = surface(0xf7d591, 0.315, 0.87)
  mat.map = texture(ctx.canvas)
  mat.transparent = true
  mat.bumpMap = mat.map
  mat.bumpScale = 0.011
  return mat
}

// Page 15. Scale the 12 × 14 outer frame and the 5 × 7 opening together.
function makeFrame(photo?: Photo) {
  const group = new T.Group()
  group.name = 'USMA frame'
  const unit = 1.37,
    w = unit * 12,
    d = unit * 14
  const ebony = wood(0x2e191c, 0.47),
    mat = surface(0x181718, 0.96)
  const gold = surface(0xdeb677, 0.25, 0.9)
  const back = surface(0x29231e, 0.91)
  const paper = surface(0xe8e2d6, 0.78)
  slab(group, back, w - 0.36, 0.57, d - 0.36, 0, -0.326, 0, 0.047)
  slab(group, mat, w - 1.45, 0.281, d - 1.45, 0, 0.085, 0)
  rail(group, ebony, w, d, 0, [
    [0.28, -0.611],
    [0.12, -0.611],
    [0.021, -0.57],
    [0, -0.509],
    [0, 0.485],
    [0.033, 0.604],
    [0.127, 0.665],
    [0.192, 0.65],
    [0.763, 0.31],
    [0.812, 0.3],
    [0.862, 0.325],
    [0.888, 0.384],
    [0.919, 0.39],
    [0.946, 0.364],
    [0.946, -0.061],
  ])
  rail(group, gold, w - 1.835, d - 1.835, 0, [
    [0, 0.32],
    [0, 0.379],
    [0.018, 0.396],
    [0.044, 0.385],
    [0.054, 0.21],
  ])
  const photoW = 5 * unit,
    photoH = 7 * unit
  flat(group, print(photo), photoW, photoH, 0.235, 0.04)
  rail(group, paper, photoW + 0.098, photoH + 0.098, 0.04, [
    [0, 0.225],
    [0, 0.293],
    [0.049, 0.238],
  ])
  const pane = new T.MeshPhysicalMaterial({
    color: 0xbac8db,
    transparent: true,
    opacity: 0.045,
    roughness: 0.12,
    depthWrite: false,
  })
  flat(group, pane, photoW, photoH, 0.251, 0.04)
  slab(group, back, 3.7, 0.15, 3.24, 0, 0.296, -6.65, 0.04)
  rail(group, gold, 3.68, 3.23, -6.65, [
    [0, 0.291],
    [0, 0.372],
    [0.023, 0.401],
    [0.04, 0.388],
    [0.051, 0.354],
  ])
  emblem(group, false, 0.393, -6.65)
  flat(group, foil(), 7.86, 1.535, 0.267, 5.97)

  // Folded easel, brass pivot and turn buttons on the reverse.
  slab(group, mat, w - 2.15, 0.12, d - 2.15, 0, -0.636, 0, 0.025)
  slab(group, back, 4.52, 0.223, 11.02, 0, -0.795, 2.522, 0.091)
  slab(group, gold, 2.36, 0.12, 0.85, 0, -0.93, -2.75, 0.046)
  for (const side of [-1, 1]) {
    for (const t of [-0.31, 0.31]) {
      const x = side * (w / 2 - 1.16)
      slab(group, back, 0.94, 0.114, 0.31, x, -0.696, t * d, 0.038)
      const pivot = new T.Mesh(new T.CylinderGeometry(0.085, 0.085, 0.038, 14), gold)
      pivot.position.set(x + side * 0.285, -0.763, t * d)
      group.add(pivot)
    }
  }
  return group
}

export function createKeepsake(kind: 'box' | 'frame', photo?: Photo): T.Group {
  return kind === 'box' ? makeBox() : makeFrame(photo)
}
