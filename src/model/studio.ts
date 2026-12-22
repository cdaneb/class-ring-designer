import * as THREE from 'three'
import type { Design } from '../catalog'

import type { Light } from '../viewOptions'

// Spherical HDR light tent. A jewelry photograph needs alternating bright
// cards and dark flags to describe the changes of curvature in polished gold.
export function environment(mode: Light) {
  const w = 1024,
    h = w / 2
  const data = new Uint16Array(w * h * 4)
  const warm = mode === 'Warm',
    day = mode === 'Daylight'
  const rotation = warm ? 0.7 : day ? -0.45 : 0
  const softboxes = [
    // Aim point (longitude and latitude), half extents at unit distance,
    // brightness, edge softness and gradient across the diffuser.
    [-1.91, 0.59, 0.85, 0.53, 5.3, 0.14, 0.65],
    [-2.73, 0.34, 0.09, 1.15, 5.2, 0.03, 0.35],
    [-0.29, 0.09, 0.34, 1.1, 3.4, 0.065, 0.65],
    [0.32, 0.04, 0.094, 1.13, 5.2, 0.035, 0.35],
    [1.29, 0.33, 0.63, 0.43, 2.8, 0.13, 0.47],
    [2.43, 0.12, 0.32, 0.88, 4.5, 0.09, 0.6],
    [2.97, 0.08, 0.09, 0.75, 3, 0.04, 0.6],
    [-0.49, -0.75, 1.29, 0.11, 1.65, 0.035, 0.45],
    [1.82, -0.57, 1.03, 0.08, 1.85, 0.023, 0.53],
    [-1.27, 1.22, 1.6, 0.37, 2.7, 0.055, 0.77],
  ].map(([az, el, w, h, power, blur, slope]) => ({
    ca: Math.cos(az),
    sa: Math.sin(az),
    ce: Math.cos(el),
    se: Math.sin(el),
    w,
    h,
    power,
    blur,
    slope,
  }))
  const clamp = (n: number) => Math.max(0, Math.min(1, n))
  const half = THREE.DataUtils.toHalfFloat
  const cos = new Float32Array(w),
    sin = new Float32Array(w)
  for (let x = 0; x < w; x++) {
    const angle = ((x + 0.5) / w - 0.5) * 2 * Math.PI + rotation
    cos[x] = Math.cos(angle)
    sin[x] = Math.sin(angle)
  }
  for (let y = 0; y < h; y++) {
    const lat = ((y + 0.5) / h - 0.5) * Math.PI
    const height = Math.sin(lat),
      radius = Math.cos(lat)
    const ground = clamp((-lat - 0.55) * 1.6)
    const ambient = (day ? 0.24 : 0.039) + 0.1 * height ** 2 + ground * 0.85
    for (let x = 0; x < w; x++) {
      const dx = cos[x] * radius,
        dz = sin[x] * radius
      let p = ambient
      for (const b of softboxes) {
        const horizon = b.ca * dx + b.sa * dz
        const depth = horizon * b.ce + height * b.se
        if (depth < 0.3) continue
        const u = (b.ca * dz - b.sa * dx) / depth
        const v = (b.ce * height - b.se * horizon) / depth
        const edge = Math.min(b.w - Math.abs(u), b.h - Math.abs(v))
        if (edge < -b.blur) continue
        const t = clamp(edge / b.blur + 0.5)
        p +=
          t *
          t *
          (3 - 2 * t) *
          b.power *
          (day ? 0.85 : 1) *
          (1 - b.slope * clamp(0.5 + (0.32 * u) / b.w + (0.28 * v) / b.h))
      }
      const i = (y * w + x) * 4
      data[i] = half(p * (warm ? 1.27 : day ? 0.91 : 1.01))
      data[i + 1] = half(p * (warm ? 0.87 : 1))
      data[i + 2] = half(p * (warm ? 0.63 : day ? 1.16 : 1.015))
      data[i + 3] = half(1)
    }
  }
  const env = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType)
  env.mapping = THREE.EquirectangularReflectionMapping
  env.magFilter = THREE.LinearFilter
  env.minFilter = THREE.LinearMipmapLinearFilter
  env.generateMipmaps = true
  env.wrapS = THREE.RepeatWrapping
  env.needsUpdate = true
  return env
}

export function metals(d: Design) {
  const bright = d.finish === 'brilliant'
  const color =
    d.family === 'battle'
      ? 0xbac0c5
      : d.metal === 'white'
        ? 0xe8e5df
        : bright
          ? 0xffc251
          : { 10: 0xf0ce90, 14: 0xffc166, 18: 0xffb64d }[d.karat]
  const surface = (rgb: number, roughness: number, metalness = 1) =>
    new THREE.MeshStandardMaterial({ color: rgb, roughness, metalness })
  const gold = surface(color, bright ? 0.135 : 0.208)
  const satin = surface(color, 0.32)
  const recess =
    d.finish === 'dark'
      ? surface(0x181411, 0.59, 0.6)
      : d.finish === 'medium'
        ? surface(0x614326, 0.48, 0.78)
        : surface(color, 0.43)
  if (d.finish === 'natural' || bright) recess.color.multiplyScalar(0.6)
  gold.onBeforeCompile = (shader) => {
    // Track reflections in object space. The inner bore is a 9.5 mm
    // cylinder. Check whether a reflected ray clears the opposite side,
    // otherwise sample a second, gold-tinted reflection there.
    shader.vertexShader =
      'varying vec3 metalPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      metalPos = (modelMatrix * vec4(position,1.)).xyz;
    `,
      )
    shader.fragmentShader =
      'varying vec3 metalPos;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 N = transformNormalByInverseViewMatrix(normal,viewMatrix);
      float radius = length(metalPos.xy);
      float inBand = 1. - smoothstep(9.5,9.80,radius);
      float depth = smoothstep(.0,1.,inBand);
      #ifdef ENVMAP_TYPE_PMREM
      if (depth > 0.) {
        vec3 dir = reflect(normalize(metalPos - cameraPosition),N);
        float travel = max(0.,-2.*dot(metalPos.xy,dir.xy)/max(.0001,dot(dir.xy,dir.xy)));
        vec3 farEdge = metalPos + travel * dir;
        vec3 bounce = reflect(dir,normalize(vec3(farEdge.xy,0.)));
        float w = 2.65 + 6.1 * smoothstep(-4.,10.,farEdge.y);
        float contact = 1. - smoothstep(w-1.8,w+1.8,abs(farEdge.z));
        vec3 reflected = textureLod(envMap,envMapRotation*bounce,roughnessToMip(.34)).rgb;
        float widthHere = 2.6 + 6.2*smoothstep(-4.,9.8,metalPos.y);
        float attenuation = mix(.47,.96,smoothstep(.0,1.,abs(metalPos.z)/widthHere));
        outgoingLight = mix(outgoingLight,mix(outgoingLight,reflected*diffuse*diffuse*.49,contact)*attenuation,depth);
      }
      #endif
      // Light occlusion under the bezel, machining grain on the polish.
      float groove = length(metalPos.xz / vec2(5.5,6.5));
      float underLip = smoothstep(12.1,13.8,metalPos.y)*(1.-smoothstep(.85,1.,groove));
      float grain = fract(sin(dot(floor(metalPos*125.),vec3(17.14,77.35,54.37)))*4237.31);
      outgoingLight *= (.959+.082*grain)*(1.-.53*underLip);
      #include <opaque_fragment>
    `,
      )
  }
  gold.customProgramCacheKey = () => 'polished-interior-v1'
  return { gold, satin, recess }
}
