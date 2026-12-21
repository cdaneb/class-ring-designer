import * as THREE from 'three'
import { shoulderPoint } from './body'
import academyElevation from './academy-elevation.png'
import classElevation from './class-elevation.png'

type Side = 1 | -1
type Metals = { gold: THREE.Material; recess: THREE.Material; satin: THREE.Material }

interface Die {
  surface: THREE.BufferGeometry
  detail: THREE.DataTexture
}

// The two dies are scalar relief fields, fitted to the taper of the shank.
// Class of 2028 (catalog p. 6) faces +X. The Academy (p. 3) faces -X.
// Millimeter-scale dimensions are estimates from the printed relief.
const RELIEF_DEPTH = 0.225
const COLUMNS = 128
const ROWS = 176
const dies = new Map<Side, Die>()
let loading: Promise<void> | undefined

export function preloadReliefs(): Promise<void> {
  loading ??= Promise.all([makeDie(1, classElevation), makeDie(-1, academyElevation)]).then(() => {})
  return loading
}

async function makeDie(side: Side, src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  const { width, height } = image
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  const pixels = context.getImageData(0, 0, width, height).data

  // Sample the macroscopic curvature first. Retaining this tangent frame after
  // displacement keeps the finer dies' normals independent of grid resolution.
  const surface = new THREE.PlaneGeometry(1, 1, COLUMNS, ROWS)
  const { position, uv } = surface.attributes
  for (let i = 0; i < position.count; ++i) {
    const point = shoulderPoint(side, uv.getX(i), 1 - uv.getY(i))
    position.setXYZ(i, point.x, point.y, point.z)
  }
  surface.computeVertexNormals()
  surface.computeTangents()

  // Box-filter a grid cell for actual displacement to avoid needle-like
  // triangles at small details. The normal map below retains these details.
  const point = new THREE.Vector3()
  const normal = new THREE.Vector3()
  for (let i = 0; i < position.count; ++i) {
    const x = uv.getX(i) * (width - 1)
    const y = (1 - uv.getY(i)) * (height - 1)
    let h = 0
    for (let j = Math.max(0, Math.round(y) - 2); j <= Math.min(height - 1, Math.round(y) + 2); ++j)
      for (let k = Math.max(0, Math.round(x) - 2); k <= Math.min(width - 1, Math.round(x) + 2); ++k)
        h += pixels[4 * (j * width + k)]
    point.fromBufferAttribute(position, i)
    normal.fromBufferAttribute(surface.attributes.normal, i)
    point.addScaledVector(normal, 0.012 + (h * RELIEF_DEPTH) / (255 * 25))
    position.setXYZ(i, point.x, point.y, point.z)
  }

  // Bake the visible sky at each sample. Pad with the height of the frame
  // so even the outermost texels catch the shadows of the rim and rails.
  const stride = width * 4
  const padding = 24,
    pitch = width + padding * 2
  const elevations = new Uint8Array(pitch * (height + 2 * padding)).fill(224)
  for (let y = 0; y < height; ++y) {
    const start = (y + padding) * pitch + padding
    for (let x = 0; x < width; ++x) elevations[start + x] = pixels[y * stride + x * 4]
  }
  const offsets = [-pitch - 1, -pitch, 1 - pitch, 1, pitch + 1, pitch, pitch - 1, -1]
  const weights = [0.21, 0.19, 0.14, 0.09, 0.06, 0.07, 0.09, 0.15]
  const slopes = new Float32Array(8)
  // Encode tangent normal XY in RG, light access in B, exposed metal in A.
  // The horizontally compressed lower shank needs a larger dH/dX scale.
  const data = new Uint8Array(pixels.length)
  for (let y = 0; y < height; ++y) {
    const v = y / (height - 1)
    const span = shoulderPoint(side, 0, v).distanceTo(shoulderPoint(side, 1, v))
    const du = span / width,
      dv = 18.5 / height
    const sx = 0.13 / (2 * 255 * du)
    const sy = 0.13 / (2 * 255 * dv)
    for (let d = 0; d < 8; ++d) {
      const distance = d % 2 === 0 ? Math.hypot(du, dv) : d === 1 || d === 5 ? dv : du
      slopes[d] = RELIEF_DEPTH / (255 * distance)
    }
    for (let x = 0; x < width; ++x) {
      const offset = (y * width + x) * 4
      const dx = x === 0 || x === width - 1 ? 0 : (pixels[offset - 4] - pixels[offset + 4]) * sx
      const dy =
        y === 0 || y === height - 1 ? 0 : (pixels[offset + stride] - pixels[offset - stride]) * sy
      const scale = 127.5 / Math.sqrt(dx * dx + dy * dy + 1)
      data[offset] = Math.round(127.5 + dx * scale)
      data[offset + 1] = Math.round(127.5 + dy * scale)
      let occlusion = 0
      const elevation = pixels[offset]
      const i = (y + padding) * pitch + x + padding
      // Eight directional horizons, weighted toward the upper softboxes.
      // Increasing steps approximate the spread of nearby light sources.
      for (let d = 0; d < 8 && elevation < 242; ++d) {
        const k = offsets[d]
        const slope = Math.max(
          0,
          (elevations[i + 2 * k] - elevation) / 2,
          (elevations[i + 4 * k] - elevation) / 4,
          (elevations[i + 7 * k] - elevation) / 7,
          (elevations[i + 11 * k] - elevation) / 11,
          (elevations[i + 17 * k] - elevation) / 17,
          (elevations[i + 24 * k] - elevation) / 24,
        )
        const horizon = slope * slopes[d]
        occlusion += (weights[d] * horizon) / Math.sqrt(1 + horizon * horizon)
      }
      data[offset + 2] = Math.round(255 * Math.exp(-2.65 * occlusion))
      data[offset + 3] = Math.round(255 * THREE.MathUtils.smoothstep(pixels[offset], 36, 173))
    }
  }
  const detail = new THREE.DataTexture(data, width, height)
  detail.flipY = true
  detail.magFilter = THREE.LinearFilter
  detail.minFilter = THREE.LinearMipMapLinearFilter
  detail.generateMipmaps = true
  detail.anisotropy = 4
  detail.needsUpdate = true
  dies.set(side, { surface, detail })
}

function dieMaterial(m: Metals, detail: THREE.DataTexture) {
  const metal = (m.gold as THREE.MeshStandardMaterial).clone()
  const patina = m.recess as THREE.MeshStandardMaterial
  metal.normalMap = detail
  metal.roughness = Math.max(metal.roughness, 0.25)
  metal.onBeforeCompile = (shader) => {
    shader.uniforms.patinaColor = { value: patina.color }
    shader.uniforms.patinaRoughness = { value: patina.roughness }
    shader.uniforms.patinaMetalness = { value: patina.metalness }
    shader.fragmentShader =
      `
      uniform vec3 patinaColor;
      uniform float patinaRoughness;
      uniform float patinaMetalness;
    ` +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `
      vec4 dieDetail = texture2D(normalMap, vNormalMapUv);
      vec2 slope = dieDetail.xy * 2.0 - 1.0;
      vec3 dieNormal = vec3(slope, sqrt(max(0.0, 1.0 - dot(slope,slope))));
      normal = normalize(tbn * dieNormal);
      float polished = dieDetail.a;
      // A subtly granular casting in the fields, smoother polished peaks.
      vec2 cells = floor(vNormalMapUv * vec2(530., 740.));
      float grain = fract(52.982 * fract(dot(cells, vec2(.06711056, .00583715)))) - .5;
      diffuseColor.rgb = mix(patinaColor, diffuseColor.rgb, polished);
      roughnessFactor = mix(patinaRoughness, roughnessFactor, polished) + grain * mix(.095,.025,polished);
      metalnessFactor = mix(patinaMetalness, metalnessFactor, polished);
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      // Occlude the incident environment after evaluating the conductor BRDF.
      outgoingLight *= dieDetail.b * (1.0 + grain * mix(.16,.045,polished));
      #include <opaque_fragment>
    `,
        )
  }
  metal.customProgramCacheKey = () => 'cast-shoulder'
  return metal
}

export function createReliefs(m: Metals): THREE.Group {
  const group = new THREE.Group()
  for (const [side, { surface, detail }] of dies) {
    const mesh = new THREE.Mesh(surface, dieMaterial(m, detail))
    mesh.name = side === 1 ? 'No Calling Too Great • 2028' : 'Duty Honor Country • USMA'
    group.add(mesh)
  }
  return group
}
