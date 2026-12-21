import * as THREE from 'three'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js'
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bezelHeight } from './body'

// Drawn for the distinctive scroll terminals and flared serifs of the 2028 bezel.
// Normalized glyph coordinates are wrapped around the actual sloping oval below.
const ink: Record<string, string> = {
  W: 'M0 0 H27 V10 Q21 11 21 20 V59 Q21 79 39 81 V12 L50 0 61 12 V81 Q79 79 79 59 V20 Q79 11 73 10 V0 H100 V10 Q95 11 95 21 V59 Q95 80 71 91 L58 100 50 89 42 100 29 91 Q5 80 5 59 V21 Q5 11 0 10Z',
  E: 'M100 2 V26 Q91 20 78 20 H48 Q28 21 25 41 H73 V36 H86 V64 H73 V59 H25 Q30 80 50 80 H79 Q91 80 100 73 V98 H45 Q12 97 5 61 L0 50 5 39 Q12 3 45 2Z',
  S: 'M98 1 V30 H87 Q86 21 74 21 H34 Q21 21 21 31 Q21 40 36 40 H65 Q99 40 99 70 Q98 98 67 98 H13 L2 100 V71 H13 Q14 79 26 79 H66 Q79 79 79 69 Q79 60 65 60 H35 Q1 60 1 31 Q1 2 33 2 H86Z',
  T: 'M1 1 H99 V30 H89 Q86 19 75 19 H62 V72 Q62 87 79 87 V98 H21 V87 Q38 87 38 72 V19 H25 Q14 19 11 30 H1Z',
  P: 'M1 0 H33 V7 Q65 -9 86 14 Q95 22 96 36 L100 44 96 51 Q91 75 65 77 H37 Q48 95 76 84 L86 94 Q55 109 27 93 L24 100 H0 V90 Q10 89 10 78 V19 Q10 10 1 10Z M32 40 Q31 20 53 20 Q75 20 75 42 Q75 60 54 60 Q32 59 32 40Z',
  O: 'M50 0 L61 5 Q89 6 95 38 L100 50 95 62 Q92 91 62 95 L50 100 38 95 Q7 92 5 62 L0 50 5 38 Q7 8 38 5Z M50 21 Q26 21 26 49 Q26 79 50 79 Q74 79 74 49 Q74 21 50 21Z',
  I: 'M0 0 H100 V11 Q75 12 75 23 V77 Q75 88 100 89 V100 H0 V89 Q25 88 25 77 V23 Q25 12 0 11Z',
  N: 'M0 0 H29 V10 Q39 3 51 3 Q91 3 92 43 V78 Q92 89 100 90 V100 H62 V90 Q70 89 70 78 V43 Q70 22 51 22 Q30 22 30 43 V78 Q30 89 38 90 V100 H0 V90 Q8 89 8 78 V21 Q8 11 0 10Z',
  '2': 'M3 29 L3 10 Q27 -2 54 2 Q81 4 93 24 L100 31 94 39 Q94 55 68 64 L29 80 H79 Q90 80 96 71 V99 H2 Q-1 76 21 65 L60 48 Q77 41 69 29 Q57 13 31 20 L12 29Z',
  '8': 'M49 0 L60 4 Q91 4 91 28 Q91 40 79 47 Q96 52 96 69 L100 76 92 82 Q84 99 50 99 Q16 99 8 82 L0 76 4 69 Q4 52 21 47 Q9 40 9 28 Q9 4 39 4Z M50 17 Q34 17 34 29 Q34 41 50 41 Q66 41 66 29 Q66 17 50 17Z M50 56 Q30 56 30 70 Q30 84 50 84 Q70 84 70 70 Q70 56 50 56Z',
  '*': 'M50 0 L62 35 100 35 69 58 81 96 50 73 19 96 31 58 0 35 38 35Z',
}
const marks: [string, number, number][] = [
  ['W', -1.7, 0.53],
  ['E', -1.193, 0.375],
  ['S', -0.788, 0.377],
  ['T', -0.333, 0.401],
  ['P', 0.328, 0.44],
  ['O', 0.765, 0.374],
  ['I', 1.083, 0.195],
  ['N', 1.401, 0.38],
  ['T', 1.827, 0.358],
  ['*', -2.25, 0.306],
  ['*', 2.25, 0.306],
  ['2', -2.602, 0.319],
  ['O', -2.963, 0.324],
  ['2', 2.963, 0.319],
  ['8', 2.602, 0.319],
]
let cached: THREE.BufferGeometry
function build() {
  const loader = new SVGLoader()
  const parts = marks.map(([key, angle, span]) => {
    const bottom = Math.abs(angle) > 2.4
    const path = loader.parse(
      '<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="' + ink[key] + '"/></svg>',
    ).paths[0]
    const blank = new THREE.ExtrudeGeometry(path.toShapes(), {
      depth: 18,
      bevelSize: 2.2,
      bevelThickness: 2.3,
      bevelSegments: 4,
      curveSegments: 8,
    })
    blank.deleteAttribute('uv')
    blank.deleteAttribute('normal')
    const smooth = mergeVertices(blank)
    smooth.computeVertexNormals()
    const g = new TessellateModifier(23, 7).modify(smooth)
    const pos = g.attributes.position
    const normals = g.attributes.normal,
      n = new THREE.Vector3()
    const jacobian = new THREE.Matrix3()
    for (let i = 0; i < pos.count; i++) {
      const t = angle + (bottom ? -1 : 1) * (pos.getX(i) / 100 - 0.5) * span
      const r = 6.94 + (bottom ? 1 : -1) * (pos.getY(i) / 100 - 0.5) * 1.85
      const h = pos.getZ(i) * 0.022 - 0.075
      const s = Math.sin(t),
        c = Math.cos(t),
        R = r + h * 0.35
      // Keep the T crossbars tangent to the oval rather than
      // curling the outer edge of each bar around the stone.
      const lift = key === 'T' ? (1 - Math.cos(t - angle)) * R * 0.59 : 0
      pos.setXYZ(i, (R + lift) * s, bezelHeight(r + lift) + h, -(R + 1 + lift) * c)
      // Inverse transpose of the wrap keeps specular highlights continuous
      // across curved faces, regardless of the triangulation of the glyph.
      const dt = ((bottom ? -1 : 1) * span) / 100,
        dr = (bottom ? 1 : -1) * 0.0185
      jacobian.set(
        R * c * dt,
        s * dr,
        s * 0.35 * 0.022,
        0,
        -0.5 * dr,
        0.022,
        (R + 1) * s * dt,
        -c * dr,
        -c * 0.35 * 0.022,
      )
      n.fromBufferAttribute(normals, i).applyNormalMatrix(jacobian.invert().transpose())
      normals.setXYZ(i, n.x, n.y, n.z)
    }
    // SVG Y points down. Reverse winding to keep the bevel highlights outside.
    g.setIndex(Array.from({ length: pos.count }, (_, i) => i + 2 - 2 * (i % 3)))
    return g
  })
  return mergeGeometries(parts)
}
export function createBezel(gold: THREE.Material) {
  cached ??= build()
  return new THREE.Mesh(cached.clone(), gold)
}

// Unroll the bezel to make one reusable shadow mask. Its mip levels
// approximate two radii of contact shading beneath the raised strokes.
let cast: THREE.CanvasTexture
export function bezelShading(m: THREE.MeshStandardMaterial) {
  if (!cast) {
    const canvas = document.createElement('canvas')
    canvas.width = 2048
    canvas.height = 128
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    // Map the inside lip to the top of the unrolled image.
    ctx.fillRect(0, 0, 2048, 8)
    ctx.fillRect(0, 120, 2048, 8)
    for (const [key, angle, span] of marks) {
      const dir = Math.abs(angle) > 2.4 ? -1 : 1
      ctx.save()
      ctx.translate(1024 + (angle * 1024) / Math.PI, 64)
      ctx.scale((dir * span * 10.24) / Math.PI, (-dir * 1.85 * 40) / 100)
      ctx.translate(-50, -50)
      ctx.fill(new Path2D(ink[key]), 'evenodd')
      ctx.restore()
    }
    cast = new THREE.CanvasTexture(canvas)
    cast.flipY = false
    cast.wrapS = THREE.RepeatWrapping
  }
  m.onBeforeCompile = (shader) => {
    shader.uniforms.letterMask = { value: cast }
    shader.vertexShader =
      'varying vec3 bezelPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      bezelPos = (modelMatrix * vec4(position,1.)).xyz;
    `,
      )
    shader.fragmentShader =
      'varying vec3 bezelPos; uniform sampler2D letterMask;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      if(bezelPos.y>11.9) {
        float r = 5.62+(13.35-bezelPos.y)*2.;
        float angle = atan(bezelPos.x/r,-bezelPos.z/(r+1.));
        vec2 coords = vec2(.5+angle/6.2831853,.5+(r-6.94)*40./128.);
        float tight = textureLod(letterMask,coords,2.6).a;
        float broad = textureLod(letterMask,coords+vec2(.0015,-.016),4.15).a;
        float grain = fract(sin(dot(floor(bezelPos*75.),vec3(32.34,17.93,67.83)))*3317.15);
        outgoingLight *= (.90+.20*grain)*(1.-.72*tight)*(1.-.81*broad);
      }
      #include <opaque_fragment>
    `,
      )
  }
  m.customProgramCacheKey = () => 'bezel-occlusion'
}
