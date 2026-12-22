import * as THREE from 'three'

type Style = 'large' | 'medium' | 'miniature'
const fitted = new WeakSet<THREE.Group>()
const bore = 9.5
const junction = 11.1
const { PI, sin, cos, atan2, sqrt, abs, sign } = Math

// Page 8 gives the calibrated X/Z seat dimensions. Vertical proportions and
// distribution of gold around the unchanged finger bore are visual estimates.
const profiles = {
  medium: { sx: 4 / 5, sz: 5 / 6, sy: 0.85, lift: 0.16, wall: 0.92, foot: 0.88 },
  miniature: { sx: 2.5 / 5, sz: 3.5 / 6, sy: 0.62, lift: 0.415, wall: 0.76, foot: 0.68 },
}
type Profile = typeof profiles.medium

function shaper({ sx, sy, sz, lift, wall, foot }: Profile) {
  const ceiling = bore + sy * (junction - bore)
  const top = atan2(8.3, junction)
  const tip = 2.03
  const k = (junction * sx) / ceiling
  const a = atan2(8.3 * sx, ceiling)
  const initialSlope = k / (cos(top) ** 2 + (k * sin(top)) ** 2)
  const thickness = (Math.hypot(8.3 * sx, ceiling) - bore) / (Math.hypot(8.3, junction) - bore)
  const transition = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

  // Reparameterize the shank around the finger. A cubic from the last
  // point of the bezel to the chevron raises the lower tip of the crest
  // while keeping tangency to the compressed crown and the longer palm.
  function reangle(t: number) {
    if (t <= top) return atan2(k * sin(t), cos(t))
    if (t >= tip) return t - lift * (1 - transition((t - tip) / (PI - tip)))
    const u = (t - top) / (tip - top)
    return (
      a + (tip - lift - a) * transition(u) + (tip - top) * u * (1 - u) * ((1 - u) * initialSlope - u)
    )
  }

  function map(x: number, y: number, z: number, out: THREE.Vector3) {
    const cy = bore + (y - bore) * sy
    // A single affine transform above the shoulders keeps all the contact
    // surfaces on the same ellipse, including the root of each raised letter.
    if (y >= junction) return out.set(x * sx, cy, z * sz)
    const theta = atan2(abs(x), y)
    const angle = reangle(theta)
    const r = sqrt(x * x + y * y)
    const cap = theta <= top ? (ceiling / cos(angle) - bore) / (junction / cos(theta) - bore) : thickness
    // Equalize vertical spacing in the relief. Pure angular scaling packs
    // the upper ribbons too closely near the bezel and stretches the year.
    const v = (junction - y) / 16.2
    const offset =
      1.41 * lift * v * (1 - v) * transition(theta / 0.64) * (1 - transition((v - 1) / 0.27))
    const phi = angle + offset
    const ratio = cap + (wall - cap) * transition((theta - top) / 1.4)
    const radius = bore + (r - bore) * ratio
    const width = sz + (foot - sz) * transition((theta - top) / 1.6)
    const join = transition((y - junction + 0.56) / 0.56)
    out.set(sign(x) * radius * sin(phi), radius * cos(phi), width * z)
    out.x += (sx * x - out.x) * join
    out.y += (cy - out.y) * join
    return out
  }

  const point = new THREE.Vector3()
  const dx = new THREE.Vector3(),
    dy = new THREE.Vector3(),
    dz = new THREE.Vector3()
  const jac = new THREE.Matrix3(),
    inverse = new THREE.Matrix3(),
    axis = new THREE.Vector3()
  return (mesh: THREE.Mesh) => {
    // The two relief meshes borrow the same die buffers across rebuilds.
    // Never reshape one in place or progressively distort subsequent sizes.
    const geometry = mesh.geometry.clone()
    mesh.geometry = geometry
    const { position, normal, tangent } = geometry.attributes
    const step = 0.0001
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i)
      map(x, y, z, point)
      position.setXYZ(i, point.x, point.y, point.z)
      // Preserve the hand-smoothed lighting normals, including the distinction
      // between the relief's tangent frame and its displaced vertex positions.
      if (y >= junction) jac.set(sx, 0, 0, 0, sy, 0, 0, 0, sz)
      else {
        map(x + step, y, z, dx)
          .sub(point)
          .multiplyScalar(1 / step)
        map(x, y + step, z, dy)
          .sub(point)
          .multiplyScalar(1 / step)
        map(x, y, z + step, dz)
          .sub(point)
          .multiplyScalar(1 / step)
        jac.set(dx.x, dy.x, dz.x, dx.y, dy.y, dz.y, dx.z, dy.z, dz.z)
      }
      axis.fromBufferAttribute(normal, i).applyNormalMatrix(inverse.copy(jac).invert().transpose())
      normal.setXYZ(i, axis.x, axis.y, axis.z)
      if (tangent) {
        axis.fromBufferAttribute(tangent, i).applyMatrix3(jac).normalize()
        tangent.setXYZ(i, axis.x, axis.y, axis.z)
      }
    }
    geometry.boundingBox = null
    geometry.boundingSphere = null
  }
}

// Both masks were authored on the full-size oval. Restore that coordinate
// system for the mask lookup only. Bore reflections still use actual mm.
function fitMaterial(material: THREE.Material, p: Profile) {
  const key = material.customProgramCacheKey()
  if (key !== 'bezel-occlusion' && key !== 'polished-interior-v1') return
  const before = material.onBeforeCompile
  const fixed = (n: number) => n.toFixed(6)
  const inverse = `vec3(${fixed(p.sx)},${fixed(p.sy)},${fixed(p.sz)})`
  const delta = fixed(bore * (1 - p.sy))
  const coords = (name: string) => `((${name}-vec3(0.,${delta},0.))/${inverse})`
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    if (key === 'bezel-occlusion') {
      shader.vertexShader = shader.vertexShader.replace(
        /bezelPos\s*=\s*[^;]+;/,
        (line) => line + '\n bezelPos = ' + coords('bezelPos') + ';',
      )
    } else {
      shader.fragmentShader = shader.fragmentShader
        .replace('metalPos.xz / vec2(5.5,6.5)', coords('metalPos') + '.xz / vec2(5.5,6.5)')
        .replace('13.8,metalPos.y', '13.8,' + coords('metalPos') + '.y')
        .replace(/float (w|widthHere) = [^;]+;/g, (_, name: string) => {
          const y = name === 'w' ? 'farEdge.y' : 'metalPos.y'
          return `float ${name} = ${fixed(2.65 * p.foot)} + ${fixed(8.75 * p.sz - 2.65 * p.foot)}*smoothstep(${fixed(-4 + 9.5 * p.lift)},10.,${y});`
        })
    }
  }
  material.customProgramCacheKey = () => key + '-' + p.sx
}

/** Fit freshly constructed parts once. A stone swap may reuse the fitted body. */
export function fitRing(body: THREE.Group, gem: THREE.Group, size: Style): void {
  if (size === 'large') return
  const profile = profiles[size]
  if (!fitted.has(body)) {
    const reshape = shaper(profile)
    const materials = new Set<THREE.Material>()
    body.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        reshape(o)
        for (const material of [o.material].flat()) materials.add(material)
      }
    })
    materials.forEach((material) => fitMaterial(material, profile))
    body.name = size === 'medium' ? 'Medium • 10 × 8 mm' : 'Miniature • 7 × 5 mm'
    fitted.add(body)
  }
  if (!fitted.has(gem)) {
    gem.scale.set(profile.sx, profile.sy, profile.sz)
    gem.position.y = bore * (1 - profile.sy)
    fitted.add(gem)
  }
}
