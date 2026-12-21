import * as THREE from 'three'

type Shade = 'light' | 'medium' | 'dark'

// Local origin at the center of the girdle. All distances, including optical
// path lengths in the shader, are in millimeters.
const radius = 5
const lengthRatio = 6 / 5

function cabochon() {
  const profile = [
    new THREE.Vector2(0, -1.05),
    new THREE.Vector2(4.76, -1.05),
    new THREE.Vector2(4.96, -0.94),
    new THREE.Vector2(radius, -0.76),
    new THREE.Vector2(radius, 0.06),
  ]
  // Low, gently rounded cap, with the vertical polished edge below the lip.
  for (let i = 40; i >= 0; i--) {
    const r = i / 40
    profile.push(new THREE.Vector2(r * radius, 0.14 + (1 - r * r) * (2.01 + 0.39 * r * r)))
  }
  const shape = new THREE.LatheGeometry(profile, 160)
  shape.scale(1, 1, lengthRatio)

  const stone = new THREE.MeshPhysicalMaterial({
    color: 0x100e10,
    ior: 1.54,
    roughness: 0.128,
    specularIntensity: 0.36,
  })
  return new THREE.Mesh(shape, stone)
}

// Each plane has an outward unit normal and positive distance from the origin.
// Build both the visible triangles and the refractive volume from these planes
// so internal reflections line up with the facet boundaries at all angles.
type Facet = THREE.Vector4

function facetPlanes() {
  const planes: Facet[] = []
  const sector = Math.PI / 4
  const crownEdge = 0.145
  const table = crownEdge + 0.7 * (radius - 2.75)
  const halfShift = radius * (1 - Math.cos(sector / 4))

  function add(angle: number, slope: number, vertical: number, distance: number) {
    const x = slope * Math.cos(angle)
    const z = (slope * Math.sin(angle)) / lengthRatio
    const plane = new THREE.Vector4(x, vertical, z, distance)
    planes.push(plane.multiplyScalar(1 / Math.hypot(x, vertical, z)))
  }

  function pavilion(angle: number, slope: number, distance: number) {
    // Keep the pavilion angle consistent around the oval. This gives the
    // underside its short central keel instead of a flattened long-axis cut.
    const stretch = Math.hypot(Math.cos(angle), Math.sin(angle) / lengthRatio)
    add(angle, slope / stretch, -1, 0.11 + (slope * distance) / stretch)
  }

  add(0, 0, 1, table)
  for (let i = 0; i < 8; i++) {
    const angle = i * sector
    add(angle, 0.7, 1, crownEdge + 0.7 * radius)
    add(angle + sector / 2, 0.46, 1, table + 0.46 * 2.75 * Math.cos(sector / 2))
    pavilion(angle, 0.835, radius)
    for (const sign of [-1, 1]) {
      const half = angle + (sign * sector) / 4
      add(half, 0.94, 1, crownEdge + 0.94 * (radius - halfShift))
      pavilion(half, 0.91, radius - halfShift)
    }
  }
  for (let i = 0; i < 32; i++) {
    add(((i + 0.5) * sector) / 4, 1, 0, radius * Math.cos(sector / 8))
  }
  return planes
}

// Intersect each plane with all the others by successively clipping a large
// square in its own tangent frame. This also handles non-triangular facets.
function facetedGeometry(planes: Facet[]) {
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

    for (const p of planes) {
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
      for (const p of [face[0], face[k - 1], face[k]]) {
        vertices.push(p.x, p.y, p.z)
        normals.push(n.x, n.y, n.z)
      }
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return geometry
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
  const float IOR = 1.55;

  vec3 lightFrom(vec3 dir) {
    vec3 world = normalize(mat3(modelMatrix) * dir);
    return 0.89 * textureLod(studio, equirectUv(world), 1.1).rgb;
  }

  // Ray starts just inside a convex solid. Its closest outward crossing is
  // the exit facet, even for a ray that has internally reflected many times.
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
    return max(0., nearest);
  }

  float fresnel(float cosine) {
    return 0.0465 + 0.9535 * pow(1. - clamp(cosine, 0., 1.), 5.);
  }

  vec3 trace(vec3 p, vec3 dir) {
    vec3 throughput = vec3(1.);
    vec3 radiance = vec3(0.);
    // A small diffuse contribution for light scattered within the quartz.
    // Attenuate the incident light over a representative path into the stone.
    vec3 scatter = exp(-absorb * 8.) * vec3(0.215, 0.028, 0.33);
    for (int bounce = 0; bounce < 6; bounce++) {
      vec3 n;
      float path = exitFacet(p, dir, n);
      p += path * dir;
      vec3 transmittance = exp(-absorb * path);
      radiance += throughput * (1. - transmittance) * scatter;
      throughput *= transmittance;
      vec3 outgoing = refract(dir, -n, IOR);
      // At grazing angles there is no transmitted ray. Continue along the
      // reflected path until it can escape through another facet.
      if (dot(outgoing, outgoing) > 0.5) {
        float reflection = fresnel(dot(outgoing, n));
        vec3 scene = lightFrom(outgoing);
        // The polished walls of the setting redirect studio light into the
        // pavilion. Estimate the rim normal from the exit facet and ray so
        // the reflected softboxes sweep across the stone during rotation.
        float aperture = mix(0.61, 1., smoothstep(-0.05, 0.45, outgoing.y));
        vec2 rim = normalize(0.19 * p.xz + 0.54 * n.xz + 0.29 * outgoing.xz);
        vec3 wall = normalize(vec3(rim.x, 0.065, rim.y));
        vec3 bounced = reflect(outgoing, wall);
        bounced.y = abs(bounced.y);
        scene += 0.069 + 0.79 * lightFrom(bounced) * (1. - smoothstep(0., 0.6, outgoing.y));
        radiance += throughput * scene * aperture * (1. - reflection);
        if (reflection < 0.09) break;
        throughput *= reflection;
      }
      dir = reflect(dir, n);
    }
    return radiance;
  }

  void main() {
    vec3 ray = normalize(incident);
    vec3 n = normalize(facet);
    vec3 reflected = 0.30 * lightFrom(reflect(ray, n));
    vec3 internal = trace(point, refract(ray, n, 1. / IOR));
    gl_FragColor = vec4(mix(internal, reflected, fresnel(dot(-ray, n))), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function amethyst(shade: Shade, env: THREE.Texture) {
  // Relative absorption per mm. Longer paths filter out more green light.
  const absorption = {
    light: new THREE.Vector3(0.08, 0.171, 0.068),
    medium: new THREE.Vector3(0.166, 0.347, 0.149),
    dark: new THREE.Vector3(0.293, 0.543, 0.269),
  }
  const planes = facetPlanes()
  const material = new THREE.ShaderMaterial({
    defines: { FACETS: planes.length },
    uniforms: {
      planes: { value: planes },
      absorb: { value: absorption[shade] },
      studio: { value: env },
    },
    vertexShader: gemVertex,
    fragmentShader: gemFragment,
  })
  return new THREE.Mesh(facetedGeometry(planes), material)
}

export function createGem(stone: 'onyx' | 'amethyst', shade: Shade, env: THREE.Texture): THREE.Group {
  const group = new THREE.Group()
  group.name = 'Center stone'
  const gem = stone === 'onyx' ? cabochon() : amethyst(shade, env)
  gem.name = stone === 'onyx' ? 'Black onyx cabochon' : `${shade} amethyst`
  gem.position.y = 14
  group.add(gem)
  return group
}
