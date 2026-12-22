import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bezelHeight } from './body'

const { sin, cos, PI } = Math
const V = THREE.Vector3

// The divider seats share the star positions on the sloping oval. Both
// supports are baked into body coordinates before fitRing reshapes the shank.
function seat(angle: number) {
  const r = 6.94,
    s = sin(angle),
    c = cos(angle)
  const tangent = new V(r * c, 0, (r + 1) * s).normalize()
  const outward = new V(s, -0.5, -c)
  const normal = tangent.clone().cross(outward).normalize()
  return new THREE.Matrix4()
    .makeBasis(normal.clone().cross(tangent), normal, tangent)
    .setPosition(r * s, bezelHeight(r), -(r + 1) * c)
}

function mount() {
  // Rolled outer rim, bright upper bevel and dark, inset inner edge.
  const section = [
    [1.14, -0.12],
    [1.16, 0.02],
    [1.16, 0.175],
    [1.15, 0.215],
    [1.12, 0.252],
    [1.08, 0.267],
    [1.025, 0.266],
    [1.004, 0.249],
    [0.987, 0.215],
    [0.965, 0.154],
    [0.965, -0.12],
  ].map(([radius, height]) => new THREE.Vector2(radius, height))
  return new THREE.LatheGeometry(section, 64)
}

function brilliant(frame: THREE.Matrix4) {
  const points: number[] = []
  const returns: number[] = []
  const radial: number[] = []
  const ring = (radius: number, height: number, i: number) =>
    new V(radius * cos((i * PI) / 4), height, -radius * sin((i * PI) / 4))
  const face = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, i: number, slope: number) => {
    // Each small face sees an image of a different pavilion facet.
    // Record its virtual reflector once instead of tracing internal rays.
    const n = ring(slope, 1, i).transformDirection(frame)
    for (const p of [a, b, c]) {
      points.push(p.x, p.y, p.z)
      returns.push(n.x, n.y, n.z)
      radial.push(p.x, p.z)
    }
  }
  const center = new V(0, 0.53, 0)
  for (let i = 0; i < 8; i++) {
    const a = ring(0.58, 0.53, i)
    const b = ring(0.58, 0.53, i + 1)
    const mid = a.clone().lerp(b, 0.5)
    const star = ring(0.79, 0.422, i + 0.5)
    const edge = ring(1.05, 0.188, i)
    const half = ring(1.05, 0.188, i + 0.5)
    const next = ring(1.05, 0.188, i + 1)
    face(center, a, mid, i + 0.15, 0.39)
    face(center, mid, b, i + 3.8, 0.7)
    face(a, star, b, i + 1.1, 0.93)
    face(a, edge, star, i + 3.6, 0.52)
    face(star, next, b, i + 5.4, 0.36)
    face(star, edge, half, i + 0.8, 0.8)
    face(star, half, next, i + 2.2, 0.51)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geometry.setAttribute('pavilion', new THREE.Float32BufferAttribute(returns, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(radial, 2))
  geometry.computeVertexNormals()
  return geometry.applyMatrix4(frame)
}

function crystal(id: string, color: string, env: THREE.Texture) {
  const white = id === 'diamond' || id === 'cz'
  return new THREE.ShaderMaterial({
    uniforms: {
      studio: { value: env },
      tint: { value: new THREE.Color(color) },
      brilliance: { value: id === 'diamond' ? 0.18 : white ? 0.135 : 0.062 },
    },
    vertexShader: `
      attribute vec3 pavilion;
      varying vec3 facet;
      varying vec3 returned;
      varying vec3 eye;
      varying vec2 local;
      void main() {
        local = uv;
        facet = normalize(normalMatrix * normal);
        returned = normalize(normalMatrix * pavilion);
        vec4 p = modelViewMatrix * vec4(position, 1.);
        eye = -p.xyz;
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: `
      varying vec3 facet;
      varying vec3 returned;
      varying vec3 eye;
      varying vec2 local;
      uniform sampler2D studio;
      uniform vec3 tint;
      uniform float brilliance;
      vec3 card(vec3 direction) {
        vec3 d = transpose(mat3(viewMatrix)) * direction;
        vec2 uv = vec2(atan(d.z, d.x), asin(clamp(d.y, -1., 1.)));
        return textureLod(studio, uv * vec2(.15915494, .31830989) + .5, 1.).rgb;
      }
      void main() {
        vec3 v = normalize(eye);
        vec3 flash = card(reflect(-v, facet));
        // A second, reversed image of the cards is visible through
        // the radial breaks in the pavilion under the flat table.
        vec3 axis = reflect(-v, returned);
        vec3 light = card(axis);
        vec3 second = card(reflect(axis, facet));
        float split = abs(fract(2.54648 * atan(local.y, local.x) + .12 * v.x) - .5);
        float radius = length(local);
        float width = .11 + .61 * abs(fract(1.96 * radius + .17) - .5);
        float fire = (.013 + .16 * brilliance) * (1. - .55 * radius);
        vec3 channels = vec3(-fire, 0., fire) + split - width;
        float aa = clamp(fwidth(split), .008, .28);
        light = mix(light, second, smoothstep(vec3(-aa), vec3(aa), channels));
        float fresnel = mix(brilliance, 1., pow(1. - clamp(dot(v, facet), 0., 1.), 5.));
        float rim = 1. - .68 * smoothstep(.81, 1.04, radius);
        vec3 inside = tint * (.075 + 1.13 * light * light);
        gl_FragColor = vec4(mix(inside, flash, fresnel) * rim, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

export function createDividers(
  id: string,
  color: string,
  gold: THREE.Material,
  env: THREE.Texture,
): THREE.Group {
  const group = new THREE.Group()
  group.name = 'Base dividers'
  if (id === 'stars') return group
  const seats = [seat(-2.25), seat(2.25)]
  const metals = mergeGeometries(seats.map((frame) => mount().applyMatrix4(frame)))
  const stones = mergeGeometries(seats.map(brilliant))
  group.add(new THREE.Mesh(metals, gold), new THREE.Mesh(stones, crystal(id, color, env)))
  return group
}
