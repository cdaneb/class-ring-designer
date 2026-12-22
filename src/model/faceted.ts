import * as THREE from 'three'

// Local millimeter coordinates. The edge of the 10 × 12 mm seat is at y=14.
// In a closed mounting only 1.10 mm is available beneath the girdle.
const radius = 5
const lengthRatio = 6 / 5
const edge = 0.145
const dome = 2.01
const blades = 48
const sector = Math.PI / 4
type Facet = THREE.Vector4

// Opaque polished stones have a flat underside instead of a light-returning
// pavilion. The same profile is visible through the opening of an open back.
function opaqueDome() {
  const profile = [
    new THREE.Vector2(0, -1.05),
    new THREE.Vector2(4.76, -1.05),
    new THREE.Vector2(4.96, -0.94),
    new THREE.Vector2(radius, -0.76),
    new THREE.Vector2(radius, 0.06),
  ]
  for (let i = 40; i >= 0; i--) {
    const r = i / 40
    profile.push(new THREE.Vector2(r * radius, 0.14 + (1 - r * r) * (dome + 0.39 * r * r)))
  }
  return new THREE.LatheGeometry(profile, 160).scale(1, 1, lengthRatio)
}

function facetPlanes(cut: string, open: boolean) {
  const planes: Facet[] = []
  const table = edge + 0.7 * (radius - 2.75)
  const halfShift = radius * (1 - Math.cos(sector / 4))
  const smooth = cut.startsWith('smooth')
  const star = cut.endsWith('sunburst')
  const sides = star ? blades : smooth ? 96 : 32

  function add(angle: number, slope: number, vertical: number, distance: number) {
    const x = slope * Math.cos(angle)
    const z = (slope * Math.sin(angle)) / lengthRatio
    const plane = new THREE.Vector4(x, vertical, z, distance)
    planes.push(plane.multiplyScalar(1 / Math.hypot(x, vertical, z)))
  }

  function pavilion(angle: number, slope: number, distance: number) {
    // Keep the pavilion angle consistent around the oval, giving it a keel.
    const stretch = Math.hypot(Math.cos(angle), Math.sin(angle) / lengthRatio)
    const pitch = (slope * (open ? 1 : 0.22)) / stretch
    add(angle, pitch, -1, 0.11 + pitch * distance)
  }

  if (cut.startsWith('diamond')) {
    // Tangents to a paraboloid on a 45-degree lattice carve square
    // checkerboard facets. One row of steeper facets meets the setting.
    const pitch = 2.06
    const k = dome / (radius * radius)
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        const r = pitch * Math.hypot(i, j)
        if (r > radius + pitch / Math.SQRT2) continue
        add(Math.atan2(j, i) + sector, 2 * k * r, 1, edge + dome + k * r * r)
      }
    for (let i = 0; i < 16; i++) add((i * sector) / 2, 1.16, 1, edge + radius * 1.16)
  } else if (!smooth) {
    // Imperial crown with an octagonal table, eight kites, eight stars
    // and sixteen upper girdle facets.
    add(0, 0, 1, table)
    for (let i = 0; i < 8; i++) {
      const angle = i * sector
      add(angle, 0.7, 1, edge + 0.7 * radius)
      add(angle + sector / 2, 0.46, 1, table + 0.46 * 2.75 * Math.cos(sector / 2))
      for (const sign of [-1, 1])
        add(angle + (sign * sector) / 4, 0.94, 1, edge + 0.94 * (radius - halfShift))
    }
  }
  if (!star) {
    for (let i = 0; i < 8; i++) {
      const angle = i * sector
      pavilion(angle, 0.835, radius)
      for (const sign of [-1, 1]) pavilion(angle + (sign * sector) / 4, 0.91, radius - halfShift)
    }
  }
  for (let i = 0; i < sides; i++) {
    add(((i + 0.5) * 2 * Math.PI) / sides, 1, 0, radius * Math.cos(Math.PI / sides))
  }
  return { planes, smooth, star, sides }
}

function oval(i: number, sides: number, y: number, scale = 1) {
  const t = (i * Math.PI * 2) / sides
  return new THREE.Vector3(scale * 5 * Math.cos(t), y, scale * 6 * Math.sin(t))
}
// Intersect each plane with all the others by successively clipping a large
// square in its own tangent frame. This also handles non-triangular facets.
function facetedGeometry(cut: string, open: boolean) {
  const { planes, smooth, star, sides } = facetPlanes(cut, open)
  const shell = planes.slice()
  // Temporary horizontal clipping planes close the shared girdle. The
  // dome and the grooved back are sewn to the resulting perimeter.
  if (smooth) shell.push(new THREE.Vector4(0, 1, 0, edge))
  if (star) shell.push(new THREE.Vector4(0, -1, 0, 0))
  const vertices: number[] = []
  const normals: number[] = []
  for (const plane of planes) {
    const n = new THREE.Vector3(plane.x, plane.y, plane.z)
    const u = new THREE.Vector3(0, 0, 1)
    if (Math.abs(n.z) > 0.9) u.set(1, 0, 0)
    u.cross(n).normalize()
    const v = new THREE.Vector3().crossVectors(n, u)
    let face = [
      [-8, -8],
      [8, -8],
      [8, 8],
      [-8, 8],
    ].map(([x, y]) => n.clone().multiplyScalar(plane.w).addScaledVector(u, x).addScaledVector(v, y))

    for (const p of shell) {
      if (p === plane) continue
      const clipped: THREE.Vector3[] = []
      const signed = (a: THREE.Vector3) => p.x * a.x + p.y * a.y + p.z * a.z - p.w
      for (let j = 0; j < face.length; j++) {
        const a = face[j]
        const b = face[(j + 1) % face.length]
        const da = signed(a)
        const db = signed(b)
        if (da <= 0) clipped.push(a)
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
          clipped.push(a.clone().lerp(b, da / (da - db)))
        }
      }
      face = clipped
    }
    for (let k = 2; k < face.length; k++) {
      if (
        face[0].distanceToSquared(face[k]) < 1e-11 ||
        face[k - 1].distanceToSquared(face[k]) < 1e-11 ||
        face[0].distanceToSquared(face[k - 1]) < 1e-11
      )
        continue
      for (const p of [face[0], face[k - 1], face[k]]) {
        vertices.push(p.x, p.y, p.z)
        normals.push(n.x, n.y, n.z)
      }
    }
  }

  function triangle(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, normal?: THREE.Vector3) {
    for (const p of [a, b, c]) {
      vertices.push(p.x, p.y, p.z)
      const n = normal ?? new THREE.Vector3((2 * dome * p.x) / 25, 1, (2 * dome * p.z) / 36).normalize()
      normals.push(n.x, n.y, n.z)
    }
  }
  if (smooth) {
    const cap = (i: number, j: number) => oval(i, sides, edge + dome * (1 - (j / 32) ** 2), j / 32)
    for (let i = 0; i < sides; i++)
      for (let j = 0; j < 32; j++) {
        triangle(cap(i, j), cap(i + 1, j + 1), cap(i, j + 1))
        if (j > 0) triangle(cap(i, j), cap(i + 1, j), cap(i + 1, j + 1))
      }
  }

  // Sawtooth radial cut. Alternating highs/lows form actual ridges all the
  // way to the culet. A normal and angular bisector identify each sector.
  const fan: Facet[] = []
  const depth = open ? 3.93 : 1.04
  if (star) {
    const center = new THREE.Vector3(0, -depth, 0)
    const tip = (i: number) => oval(i, sides, i % 2 === 0 ? -0.204 : -0.012)
    for (let i = 0; i < sides; i++) {
      const a = tip(i),
        b = tip(i + 1)
      const angle = ((i + 0.5) * 2 * Math.PI) / sides
      const wall = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle) / lengthRatio).normalize()
      triangle(a, oval(i, sides, 0), b, wall)
      triangle(oval(i, sides, 0), oval(i + 1, sides, 0), b, wall)
      const n = new THREE.Triangle(center, a, b).getNormal(new THREE.Vector3())
      triangle(center, a, b, n)
      fan.push(new THREE.Vector4(-n.x / n.y, -n.z / n.y, Math.cos(angle), Math.sin(angle)))
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return { geometry, planes, fan, depth, smooth, star }
}

const gemVertex = /* glsl */ `
  varying vec3 point;
  varying vec3 facet;
  varying vec3 incident;
  void main() {
    point = position;
    facet = normal;
    vec4 world = modelMatrix * vec4(position, 1.);
    vec3 ray = isOrthographic
      ? -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])
      : world.xyz - cameraPosition;
    incident = inverse(mat3(modelMatrix)) * ray;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const gemFragment = /* glsl */ `
  #include <common>
  varying vec3 point;
  varying vec3 facet;
  varying vec3 incident;
  uniform mat4 modelMatrix;
  uniform sampler2D studio;
  uniform vec4 planes[FACETS];
  uniform vec3 absorb;
  uniform vec3 tint;
  uniform float IOR;
  uniform float dispersion;
  uniform bool closed;
  #if BLADES > 0
    uniform vec4 fan[BLADES];
    uniform float depth;
  #endif

  vec3 lightFrom(vec3 dir) {
    vec3 world = normalize(mat3(modelMatrix) * dir);
    return 0.89 * textureLod(studio, equirectUv(world), 1.1).rgb;
  }

  // Keep the mesh and optical volume coincident. Every cut tests its
  // polygonal faces first, then the curved or nonconvex pieces, if any.
  float exitFacet(vec3 p, vec3 dir, out vec3 hitNormal) {
    float nearest = 30.;
    hitNormal = dir;
    for (int i = 0; i < FACETS; i++) {
      vec4 plane = planes[i];
      float cosine = dot(plane.xyz, dir);
      if (cosine > 1e-5) {
        float distance = (plane.w - dot(p, plane.xyz)) / cosine;
        if (distance < nearest) {
          nearest = distance;
          hitNormal = plane.xyz;
        }
      }
    }
    #if DOME == 1
      // Positive root of the intersection with the elliptical paraboloid.
      vec2 a = dir.xz / vec2(5., 6.);
      vec2 b = p.xz / vec2(5., 6.);
      float A = 2.01 * dot(a, a);
      float B = dir.y + 4.02 * dot(a,b);
      float C = p.y - 2.155 + 2.01 * dot(b,b);
      float root = sqrt(max(0., B*B - 4.*A*C));
      float dist = B > 0. ? -2.*C/(B+root) : (root-B)/max(1e-8,2.*A);
      if(dist < nearest && dist > 1e-5) {
        nearest=dist;
        vec2 grad = 4.02*(p.xz + dist*dir.xz)/vec2(25.,36.);
        hitNormal = normalize(vec3(grad.x,1.,grad.y));
      }
    #endif
    #if BLADES > 0
      // A Sunburst fan has alternating valleys and ridges. Reject plane
      // intersections outside the angular span of the actual triangle.
      for(int j=0; j<BLADES; j++){
        vec4 blade=fan[j];
        float cosine=dot(blade.xy,dir.xz)-dir.y;
        if(cosine<=1e-5) continue;
        float dist=(depth+p.y-dot(blade.xy,p.xz))/cosine;
        if(dist>=nearest || dist<0.) continue;
        vec2 pos=(p.xz+dist*dir.xz)/vec2(5.,6.);
        if(dot(pos,blade.zw)>=length(pos)*(cos(PI/float(BLADES))-1e-6)){
          nearest=dist;
          hitNormal=normalize(vec3(blade.x,-1.,blade.y));
        }
      }
    #endif
    return max(0.,nearest);
  }

  float fresnel(float cosine) {
    float f0 = pow((IOR-1.)/(IOR+1.),2.);
    return f0 + (1. - f0) * pow(1. - clamp(cosine, 0., 1.), 5.);
  }

  vec3 trace(vec3 p, vec3 dir) {
    vec3 throughput = vec3(1.);
    vec3 radiance = vec3(0.);
    // A small diffuse contribution for light scattered within the crystal.
    // Attenuate the incident light over a representative path into the stone.
    vec3 scatter = exp(-absorb * 8.) * tint;
    for (int bounce = 0; bounce < 6; bounce++) {
      vec3 n;
      float path = exitFacet(p, dir, n);
      p += path * dir;
      vec3 transmittance = exp(-absorb * (closed ? .48 + path : path));
      radiance += throughput * (1. - transmittance) * scatter;
      throughput *= transmittance;
      // The shallow closed seat reflects light back into the gem. Sample
      // a little from the metallic backing and trace the stronger return
      // through the crown. This preserves color even near the thin lip.
      if (closed && n.y < -.05 && bounce == 0) {
        vec3 foil = normalize(vec3(n.x, -.34, n.z));
        radiance += throughput * .18 * exp(-absorb*1.95) * lightFrom(reflect(dir, foil));
        throughput *= .62;
        dir = reflect(dir, n);
        continue;
      }
      vec3 outgoing = refract(dir, -n, IOR);
      // At grazing angles there is no transmitted ray. Continue along the
      // reflected path until it can escape through another facet.
      if (dot(outgoing, outgoing) > 0.5) {
        float reflection = fresnel(dot(outgoing, n));
        vec3 scene = lightFrom(outgoing);
        // Approximate spectral separation at the final interface, with
        // a small angular offset on the low- and high-frequency bands.
        if(dispersion > 0.) {
          vec3 split = (dir - n*dot(n,dir)) * dispersion / max(.3,dot(n,outgoing));
          scene.r=lightFrom(outgoing - split).r;
          scene.b=lightFrom(outgoing + split).b;
        }
        // The polished walls of the setting redirect studio light into the
        // pavilion. Estimate the rim normal from the exit facet and ray so
        // the reflected softboxes sweep across the stone during rotation.
        float aperture = mix(0.61, 1., smoothstep(-0.05, 0.45, outgoing.y));
        vec2 rim = normalize(0.19 * p.xz + 0.54 * n.xz + 0.29 * outgoing.xz);
        vec3 wall = normalize(vec3(rim.x, 0.065, rim.y));
        vec3 bounced = reflect(outgoing, wall);
        bounced.y = abs(bounced.y);
        scene += 0.069 + 0.79 * lightFrom(bounced) * (1. - smoothstep(0., 0.6, outgoing.y));
        if(closed && n.y < -.05) {
          // A closed seat returns light reflected from the rear surface.
          vec3 back = reflect(outgoing,vec3(0.,1.,0.));
          scene = mix(scene,lightFrom(back),.55);
          aperture = .88;
        }
        radiance += throughput * scene * aperture * (1. - reflection);
        if (reflection < 0.15) return radiance;
        throughput *= reflection;
      }
      dir = reflect(dir, n);
    }
    return radiance + throughput * 0.18;
  }

  void main() {
    vec3 ray = normalize(incident);
    vec3 n = normalize(facet);
    vec3 internal = trace(point, refract(ray, n, 1. / IOR));
    #if DOME == 1
      // The uninterrupted polished surface shows broader softbox reflections.
      vec3 dir = normalize(mat3(modelMatrix) * reflect(ray,n));
      vec3 reflected = 0.82 * textureLod(studio,equirectUv(dir),5.1).rgb;
      internal *= 0.76;
    #else
      vec3 reflected = 0.34 * lightFrom(reflect(ray, n));
    #endif
    gl_FragColor = vec4(mix(internal, reflected, fresnel(dot(-ray, n))), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

// Optical presets are visual approximations. The catalog provides color
// swatches, not measured absorption or a mineral recipe for simulated gems.
function optics(id: string, color: string, open: boolean) {
  const cz = id.startsWith('cz-')
  const synthetic = id.startsWith('sim-')
  const ior = cz
    ? 2.16
    : /sapphire|ruby|alexandrite|garnet/.test(id)
      ? 1.76
      : /spinel/.test(id)
        ? 1.72
        : synthetic
          ? 1.67
          : /tanzanite|peridot/.test(id)
            ? 1.69
            : /topaz|tourmaline/.test(id)
              ? 1.63
              : /aquamarine|emerald/.test(id)
                ? 1.58
                : 1.55
  const quartz: Record<string, number[]> = {
    'amethyst-light': [0.08, 0.171, 0.068],
    'amethyst-medium': [0.166, 0.347, 0.149],
    'amethyst-dark': [0.293, 0.543, 0.269],
  }
  const channels = new THREE.Color(color).toArray()
  const max = Math.max(0.001, ...channels)
  const span = open ? 8 : 4.8
  const coefficients = quartz[id] ?? channels.map((c) => (0.12 - Math.log(Math.max(c, 0.003))) / span)
  const tint = quartz[id] ? [0.215, 0.028, 0.33] : channels.map((c) => 0.035 + (0.29 * c) / max)
  return {
    ior,
    absorption: new THREE.Vector3(...coefficients),
    tint: new THREE.Vector3(...tint),
    dispersion: cz ? 0.046 : ior >= 1.69 ? 0.015 : 0,
  }
}

export function createCutGem(
  id: string,
  cut: string,
  color: string,
  env: THREE.Texture,
  open: boolean,
): THREE.Object3D {
  const { ior, absorption, tint, dispersion } = optics(id, color, open)
  const opaque = id === 'onyx' || id === 'sim-black-spinel'
  let gem: THREE.Mesh
  if (opaque) {
    const material = new THREE.MeshPhysicalMaterial({
      color: id === 'onyx' ? 0x100e10 : 0x111116,
      ior: id === 'onyx' ? 1.54 : ior,
      roughness: cut === 'smooth' ? 0.128 : 0.114,
      specularIntensity: cut === 'smooth' ? 0.36 : 0.46,
    })
    gem = new THREE.Mesh(cut === 'smooth' ? opaqueDome() : facetedGeometry(cut, open).geometry, material)
  } else {
    const { planes, fan, depth, star, smooth, geometry } = facetedGeometry(cut, open)
    const material = new THREE.ShaderMaterial({
      defines: { FACETS: planes.length, BLADES: star ? blades : 0, DOME: smooth ? 1 : 0 },
      uniforms: {
        studio: { value: env },
        planes: { value: planes },
        fan: { value: fan },
        depth: { value: depth },
        closed: { value: !open },
        absorb: { value: absorption },
        tint: { value: tint },
        IOR: { value: ior },
        dispersion: { value: dispersion },
      },
      vertexShader: gemVertex,
      fragmentShader: gemFragment,
    })
    gem = new THREE.Mesh(geometry, material)
  }
  gem.name = id + ' • ' + cut
  gem.position.y = 14
  return gem
}
