import * as THREE from 'three'
import { bakeDetail, RELIEF_DEPTH, type DieInput } from './dieDetail'
import { shoulderPoint } from './body'
import academyElevation from './academy-elevation.webp'
import classElevation from './class-elevation.webp'

type Side = 1 | -1
type Metals = { gold: THREE.Material; recess: THREE.Material; satin: THREE.Material }

interface Die {
  surface: THREE.BufferGeometry
  detail: THREE.DataTexture
}

// The two dies are scalar relief fields, fitted to the taper of the shank.
// Class of 2028 (catalog p. 6) faces +X. The Academy (p. 3) faces -X.
// Millimeter-scale dimensions are estimates from the printed relief.
const COLUMNS = 128
const ROWS = 176
const dies = new Map<Side, Die>()
let loading: Promise<void> | undefined

export function preloadReliefs(): Promise<void> {
  loading ??= Promise.all([makeDie(1, classElevation), makeDie(-1, academyElevation)])
    .then(() => {})
    .catch((error) => {
      loading = undefined
      throw error
    })
  return loading
}

// The horizon calculation is independent for each shoulder. Keep pointer
// events responsive while preparing it, and support hosts that block workers.
async function detailMap(input: DieInput) {
  let worker: Worker | undefined
  try {
    const job = new Worker(new URL('./die.worker.ts', import.meta.url), { type: 'module' })
    worker = job
    return await new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
      job.onmessage = (e) => resolve(e.data)
      job.onerror = (e) => {
        e.preventDefault()
        reject(e)
      }
      job.onmessageerror = reject
      // Keep our small copy of the height field available for fallback.
      job.postMessage(input)
    })
  } catch {
    return bakeDetail(input)
  } finally {
    worker?.terminate()
  }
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

  const spans = Float64Array.from({ length: height }, (_, row) => {
    const v = row / (height - 1)
    return shoulderPoint(side, 0, v).distanceTo(shoulderPoint(side, 1, v))
  })
  const samples = new Uint8Array(width * height)
  for (let i = 0; i < samples.length; i++) samples[i] = pixels[i * 4]
  const data = await detailMap({ width, height, pixels: samples, spans })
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
