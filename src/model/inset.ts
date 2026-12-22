import * as THREE from 'three'

type Style = 'large' | 'medium' | 'miniature'
const TAU = Math.PI * 2
const { cos, sin, sqrt } = Math

// Physical space above the crown, relative to the host's girdle. The setting
// is made in millimeters and compensates for fitRing's subsequent rescaling.
const scale: Record<Style, [number, number, number]> = {
  large: [1, 1, 1],
  medium: [4 / 5, 0.85, 5 / 6],
  miniature: [2.5 / 5, 0.62, 3.5 / 6],
}

// A round brilliant with 33 crown and 24 pavilion facets. Build a plane
// equation with each polygon so the internal reflections meet its edges.
function cutBrilliant() {
  const planes: THREE.Vector4[] = []
  const positions: number[] = []
  const normals: number[] = []
  const ring = (i: number, r: number, y: number) =>
    new THREE.Vector3(r * cos((i * TAU) / 8), y, r * sin((i * TAU) / 8))
  function face(...points: THREE.Vector3[]) {
    const n = new THREE.Triangle(points[0], points[1], points[2]).getNormal(new THREE.Vector3())
    if (n.dot(points[0]) < 0) {
      n.negate()
      points.reverse()
    }
    planes.push(new THREE.Vector4(n.x, n.y, n.z, n.dot(points[0])))
    for (let i = 2; i < points.length; i++) {
      for (const p of [points[0], points[i - 1], points[i]]) {
        positions.push(p.x, p.y, p.z)
        normals.push(n.x, n.y, n.z)
      }
    }
  }
  const table = (i: number) => ring(i, 0.565, 0.03 + 0.69 * (1 - 0.565))
  const upper = (i: number) => ring(i, 1, 0.03)
  const lower = (i: number) => ring(i, 1, -0.03)
  const star = (i: number) => ring(i + 0.5, 0.805, 0.03 + 0.69 * (1 - 0.805 * cos(TAU / 16)))
  const split = (i: number) => ring(i + 0.5, 0.255, -0.9 + 0.87 * 0.255 * cos(TAU / 16))
  const tip = new THREE.Vector3(0, -0.9, 0)
  face(...Array.from({ length: 8 }, (_, i) => table(i)))
  for (let i = 0; i < 8; i++) {
    face(table(i), star(i), table(i + 1))
    face(table(i), star(i - 1), upper(i), star(i))
    face(tip, split(i), lower(i), split(i - 1))
    for (const k of [i, i + 1]) {
      face(star(i), upper(k), upper(i + 0.5))
      face(split(i), lower(k), lower(i + 0.5))
      face(upper(k), lower(k), lower(i + 0.5), upper(i + 0.5))
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return { geometry, planes }
}

const brilliant = cutBrilliant()

export function roundStone(radius: number, color: string, env: THREE.Texture) {
  const diamond = color.toLowerCase() === '#fffdf8'
  const clear = diamond || color.toLowerCase() === '#ffffff'
  const ior = diamond ? 2.417 : clear ? 2.16 : 1.72
  const absorb = new THREE.Color(color).toArray().map((c) => -Math.log(Math.max(0.002, c)) / 3.1)
  const material = new THREE.ShaderMaterial({
    defines: { COUNT: brilliant.planes.length },
    uniforms: {
      planes: { value: brilliant.planes },
      studio: { value: env },
      ior: { value: ior },
      absorb: { value: new THREE.Vector3(...absorb) },
      spread: { value: diamond ? 0.028 : clear ? 0.036 : 0.009 },
    },
    vertexShader: /* glsl */ `
      varying vec3 pos;
      varying vec3 facet;
      varying vec3 ray;
      void main() {
        pos = position;
        facet = normal;
        vec4 world = modelMatrix * vec4(position,1.);
        ray = inverse(mat3(modelMatrix)) * (world.xyz - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      varying vec3 pos;
      varying vec3 facet;
      varying vec3 ray;
      uniform vec4 planes[COUNT];
      uniform sampler2D studio;
      uniform mat4 modelMatrix;
      uniform vec3 absorb;
      uniform float ior;
      uniform float spread;
      vec3 illuminate(vec3 dir) {
        vec3 world=normalize(mat3(modelMatrix)*dir);
        return textureLod(studio,equirectUv(world),.7).rgb;
      }

      // Total internal reflection at the pavilion returns light to the
      // crown. Approximate dispersion at the final exit into the studio.
      vec3 internal(vec3 p,vec3 dir) {
        float path=0.;
        for (int bounce=0; bounce<8; bounce++) {
          float dist=10.;
          vec3 n=dir;
          for(int j=0;j<COUNT;j++) {
            vec4 f=planes[j];
            float c=dot(dir,f.xyz);
            if (c>1e-5) {
              float t=(f.w-dot(p,f.xyz))/c;
              if(t<dist) {dist=t; n=f.xyz;}
            }
          }
          p+=dist*dir;
          path+=dist;
          vec3 outgoing=refract(dir,-n,ior);
          if(dot(outgoing,outgoing)>.5) {
            vec3 offset=spread*(dir-n*dot(n,dir))/max(.28,dot(outgoing,n));
            vec3 light=illuminate(outgoing);
            light.r=illuminate(outgoing-offset).r;
            light.b=illuminate(outgoing+offset).b;
            // A small reflected contribution from the collet below.
            light+=.12*illuminate(reflect(outgoing,vec3(0.,1.,0.)))+.06;
            return exp(-absorb*path)*light;
          }
          dir=reflect(dir,n);
        }
        return exp(-absorb*path)*.2;
      }
      void main() {
        vec3 n=normalize(facet);
        vec3 d=normalize(ray);
        vec3 highlight=illuminate(reflect(d,n));
        float f0=pow((ior-1.)/(ior+1.),2.);
        float f=f0+(1.-f0)*pow(1.-clamp(dot(-d,n),0.,1.),5.);
        vec3 body=internal(pos,refract(d,n,1./ior));
        gl_FragColor=vec4(mix(1.35*body,highlight,f),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new THREE.Mesh(brilliant.geometry.clone(), material)
  mesh.scale.setScalar(radius)
  mesh.rotation.y = Math.PI / 16
  mesh.name = diamond
    ? 'Round brilliant diamond'
    : clear
      ? 'Round brilliant CZ'
      : 'Round simulated inset'
  return mesh
}

export function createInset(
  type: 'crown' | 'royal',
  color: string,
  carat: number,
  gold: THREE.Material,
  env: THREE.Texture,
  size: Style,
  host: string,
): THREE.Group {
  const group = new THREE.Group()
  const royal = type === 'royal'
  group.name = royal ? 'Royal setting' : 'Crown setting'
  const [sx, sy, sz] = scale[size]
  // Estimate diameter for a proportionally cut round stone. CZ and
  // simulated accents use the equivalent diamond size of the same mount.
  const r = 3.225 * Math.cbrt(carat)
  const rounded = host === 'onyx' || host === 'sim-black-spinel'
  const base = rounded || host === 'hematite' ? 0.14 : 0.145
  const shoulder = rounded ? 0.39 : host === 'hematite' ? 0.18 * 2.01 : 0
  function surface(x: number, z: number) {
    const t = (x / (5 * sx)) ** 2 + (z / (6 * sz)) ** 2
    return sy * (base + (1 - t) * (2.01 + shoulder * t))
  }
  const level = surface(0, 0.94 * r) + 0.015
  group.position.y = 14 + level / sy
  group.scale.set(1 / sx, 1 / sy, 1 / sz)
  group.add(roundStone(r, color, env))

  // Sweep a burnished inner lip into the curved host. On the Royal the
  // outside follows a square rotated 45 degrees with radiused corners.
  const count = royal ? 192 : 112
  const width = 0.145 + 0.12 * r
  const lip = 0.065 * r + 0.038
  const xyz: number[] = [],
    indices: number[] = []
  for (let i = 0; i < count; i++) {
    const t = (i * TAU) / count
    const x = cos(t),
      z = sin(t)
    const square = Math.SQRT2 / (sqrt(x * x + 0.0006) + sqrt(z * z + 0.0006))
    const outer = (r + width) * (royal ? square : 1)
    const seat = surface(x * outer, z * outer) - level
    const roll = Math.max(0.01, lip - seat - 0.124)
    const decorate = royal ? (square - 1) * 0.13 * cos(40 * t) : 0
    const row = [
      [r, -0.12],
      [0.948 * r, 0.052 * r],
      [0.949 * r, lip - 0.044],
      [0.962 * r, lip - 0.015],
      [0.98 * r, lip],
      [r, lip + 0.007],
      [r + 0.04, lip],
      [r + 0.058, lip - 0.012],
      ...[0.26, 0.47, 0.68, 0.82].map((u) => [r + u * (outer - r), lip - roll * u - 0.023 + decorate]),
      [0.87 * outer + 0.13 * r, lip - 0.87 * roll - 0.016],
      [0.91 * outer + 0.09 * r, lip - 0.91 * roll + 0.008],
      [0.95 * outer + 0.05 * r, lip - 0.95 * roll + 0.004],
      [outer, lip - roll - 0.037],
      [outer, seat - 0.13],
    ]
    for (const [a, y] of row) xyz.push(a * x, y, a * z)
    const length = row.length
    for (let j = 0; j < length - 1; j++) {
      const a = length * i + j,
        b = length * ((i + 1) % count) + j
      indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
    if (royal && i % (count / 4) === 0) {
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.066 * r, 16, 10), gold)
      const dist = r + 0.55 * (outer - r)
      bead.position.set(dist * x, lip - 0.55 * roll + 0.006, dist * z)
      group.add(bead)
    }
  }
  const rim = new THREE.BufferGeometry()
  rim.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
  rim.setIndex(indices)
  rim.computeVertexNormals()
  group.add(new THREE.Mesh(rim, gold))
  return group
}
