import * as THREE from 'three'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js'
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bezelHeight } from './body'

// Drawn for the distinctive scroll terminals and flared serifs of the 2028 bezel.
// Normalized glyph coordinates are wrapped around the actual sloping oval below.
const ink: Record<string, string> = {
  W: 'M3 1 H23 C19 32 18 61 35 84 Q45 68 42 25 Q41 12 36 12 V2 H46 L50 15 54 2 H64 V12 Q59 12 58 25 Q55 68 65 84 C82 61 81 32 77 1 H97 L100 18 Q93 14 89 15 Q89 38 97 52 C82 54 85 99 66 99 H55 L50 87 45 99 H34 C15 99 18 54 3 52 Q11 38 11 15 Q7 14 0 18Z',
  E: 'M0 51 C11 45 10 2 48 2 Q66 2 84 9 L91 1 97 31 Q80 17 56 17 Q31 18 31 42 H51 Q65 42 68 34 V67 Q63 59 50 59 H31 Q32 85 57 84 Q80 83 100 68 L94 100 85 92 Q63 100 48 98 C11 95 12 58 0 51Z',
  S: 'M0 41 C9 37 8 2 39 2 Q61 0 78 8 L85 1 96 29 Q69 18 47 18 Q27 18 27 29 Q27 38 49 39 C87 41 89 56 99 62 C89 67 96 98 58 98 Q36 100 19 92 L13 99 2 70 Q30 83 53 82 Q71 81 71 70 Q71 61 45 60 Q18 59 10 49Z',
  T: 'M3 1 H96 L100 23 Q89 17 81 17 H44 C21 19 15 82 51 84 C85 87 87 42 61 43 C49 43 47 57 58 54 L59 67 C28 79 26 30 57 29 C77 27 86 45 99 48 C87 50 94 98 52 99 C13 100 14 58 2 55 C13 49 11 33 23 17 Q13 15 0 25Z',
  P: 'M1 1 H26 L30 8 Q41 1 55 1 C88 1 88 33 99 40 C88 47 85 82 50 78 L34 76 Q45 94 83 80 Q69 106 38 96 L28 91 2 99 V86 Q14 83 14 70 V26 Q13 14 1 14Z M31 40 C31 72 74 70 74 39 C74 8 31 8 31 40Z',
  O: 'M0 50 C15 42 10 1 50 1 C90 1 85 42 100 50 C85 55 90 99 50 99 C10 99 15 55 0 50Z M30 49 C30 73 35 84 50 84 C65 84 70 73 70 49 C70 26 65 16 50 16 C35 16 30 26 30 49Z',
  I: 'M0 0 H38 L50 12 62 0 H100 V12 C68 12 69 21 69 50 C69 79 68 88 100 88 V100 H62 L50 88 38 100 H0 V88 C32 88 31 79 31 50 C31 21 32 12 0 12Z',
  N: 'M0 2 H20 L26 12 31 1 H39 V15 Q51 1 66 1 C88 1 90 36 99 43 Q90 49 86 78 Q86 87 98 86 V98 H64 C67 75 77 21 58 21 C39 21 35 46 38 75 Q39 85 50 85 V98 H30 L25 90 20 98 H0 V86 Q14 86 14 73 V27 Q14 14 0 14Z',
  '2': 'M10 29 Q17 1 49 1 C84 1 87 26 99 31 C85 34 89 55 49 60 Q16 64 11 84 Q25 76 49 81 Q74 86 95 77 L88 98 Q29 94 1 99 C2 67 9 57 46 47 C90 34 67 0 10 29Z',
  '0': 'M0 50 C18 47 8 1 50 1 C92 1 82 47 100 50 C82 53 92 99 50 99 C8 99 18 53 0 50Z M29 50 Q29 85 50 85 Q71 85 71 50 Q71 15 50 15 Q29 15 29 50Z',
  '8': 'M0 27 C14 19 14 0 50 0 C86 0 86 19 100 27 Q86 33 83 48 Q86 59 100 70 C87 75 83 100 50 100 C17 100 13 75 0 70 Q14 59 17 48 Q14 33 0 27Z M34 28 C34 48 66 48 66 28 C66 7 34 7 34 28Z M32 70 C32 93 68 93 68 70 C68 47 32 47 32 70Z',
  '*': 'M50 0 L62 35 100 35 69 58 81 96 50 73 19 96 31 58 0 35 38 35Z',
}
const marks: [string, number, number][] = [
  ['W', -1.69, 0.55],
  ['E', -1.193, 0.375],
  ['S', -0.788, 0.377],
  ['T', -0.311, 0.433],
  ['P', 0.325, 0.415],
  ['O', 0.762, 0.37],
  ['I', 1.083, 0.188],
  ['N', 1.406, 0.37],
  ['T', 1.833, 0.371],
  ['*', -2.25, 0.306],
  ['*', 2.25, 0.306],
  ['2', -2.602, 0.319],
  ['0', -2.963, 0.324],
  ['2', 2.963, 0.319],
  ['8', 2.602, 0.319],
]
const cached = new Map<boolean, THREE.BufferGeometry>()
function build(stars: boolean) {
  const loader = new SVGLoader()
  const parts = marks
    .filter(([key]) => stars || key !== '*')
    .map(([key, angle, span]) => {
      const bottom = Math.abs(angle) > 2.4
      const path = loader.parse(
        '<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="' + ink[key] + '"/></svg>',
      ).paths[0]
      const blank = new THREE.ExtrudeGeometry(path.toShapes(), {
        depth: 18,
        bevelSize: 1.48,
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
        const crossbar = 1 - THREE.MathUtils.smoothstep(pos.getY(i), 20, 54)
        const lift = key === 'T' ? (1 / Math.cos(t - angle) - 1) * (R + c * c) * crossbar : 0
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
export function createBezel(gold: THREE.Material, stars = true) {
  if (!cached.has(stars)) cached.set(stars, build(stars))
  return new THREE.Mesh(cached.get(stars)!.clone(), gold)
}

// Unroll the bezel to make one reusable shadow mask. Its mip levels
// approximate two radii of contact shading beneath the raised strokes.
const casts = new Map<boolean, THREE.CanvasTexture>()
export function bezelShading(m: THREE.MeshStandardMaterial, stars = true) {
  let cast = casts.get(stars)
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
      if (!stars && key === '*') continue
      const dir = Math.abs(angle) > 2.4 ? -1 : 1
      ctx.save()
      ctx.translate(1024 + (angle * 1024) / Math.PI, 64)
      ctx.scale((dir * span * 10.24) / Math.PI, (-dir * 1.85 * 40) / 100)
      ctx.translate(-50, -50)
      ctx.fill(new Path2D(ink[key]), 'evenodd')
      ctx.restore()
    }
    cast = new THREE.CanvasTexture(canvas)
    casts.set(stars, cast)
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
