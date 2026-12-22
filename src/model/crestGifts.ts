import * as THREE from 'three'
import type { Gift } from '../gifts'
import { shoulderPoint } from './body'
import { createReliefs } from './relief'
import { createPendantChain, createPinClasp } from './ovalGifts'

// The page 15 pin and pendants use a flat version of the class die. Preserve
// the banner width and taper the bottom edge into the eagle's tail feathers.
// Relative dimensions are estimated from the printed photographs.
const half = 8.99
function outline(u: number, v: number) {
  const t = 2 * u - 1
  const x = half * t * (1 - 0.735 * v - 0.055 * v * (1 - v))
  const flag = 0.12 * Math.sin(6 * t) + 0.23 * Math.exp(-75 * (Math.abs(t) - 0.8) ** 2)
  const z = half * (2 * v - 1) + flag * (1 - v) ** 9 - 1.03 * t * t * v ** 9
  return { x, z }
}

// Reuse the shoulder's baked ambient occlusion, tangent normals and patina.
// preloadReliefs() prepares these once for the whole viewer. The order the two
// images decode in can vary. The class shoulder is the one on the +X side.
function classDie(metal: THREE.MeshStandardMaterial, natural: boolean) {
  const recess = new THREE.MeshStandardMaterial({
    color: natural ? metal.color : 0x191716,
    metalness: natural ? 1 : 0.62,
    roughness: natural ? 0.49 : 0.59,
  })
  if (natural) recess.color.copy(metal.color).multiplyScalar(0.64)
  const group = createReliefs({ gold: metal, satin: metal, recess })
  const parts = group.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[]
  const die = parts.find((part) => part.geometry.attributes.position.getX(0) > 0)!
  for (const part of parts) if (part !== die) part.material.dispose()
  return die
}

let master: THREE.BufferGeometry
function flatDie(source: THREE.BufferGeometry) {
  if (!master) {
    master = source.clone()
    const { position, uv, normal, tangent } = master.attributes
    const p = new THREE.Vector3()
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i),
        v = 1 - uv.getY(i)
      // Recover the die's physical height above the original curved shank.
      const depth = p.fromBufferAttribute(position, i).distanceTo(shoulderPoint(1, u, v))
      const { x, z } = outline(u, v)
      position.setXYZ(i, x, 0.095 + 1.63 * depth, z)
      normal.setXYZ(i, 0, 1, 0)
      tangent.setXYZW(i, 1, 0, 0, 1)
    }
    master.boundingBox = null
    master.boundingSphere = null
  }
  return master.clone()
}

function casting(metal: THREE.MeshStandardMaterial, natural: boolean) {
  const group = new THREE.Group()
  const front = classDie(metal, natural)
  front.geometry = flatDie(front.geometry)
  group.add(front)

  // A narrow polished return wraps around the textured face and bevels
  // into the solid back where the pin post or chain bail is soldered.
  const perimeter = new THREE.Shape()
  for (let edge = 0; edge < 4; edge++) {
    for (let i = 0; i < 48; i++) {
      const f = i / 48
      const { x, z } = outline([0, f, 1, 1 - f][edge], [f, 1, 1 - f, 0][edge])
      if (!edge && !i) perimeter.moveTo(x, -z)
      else perimeter.lineTo(x, -z)
    }
  }
  perimeter.closePath()
  const back = new THREE.ExtrudeGeometry(perimeter, {
    depth: 0.79,
    bevelSize: 0.122,
    bevelThickness: 0.092,
    bevelSegments: 5,
  })
  back.rotateX(-Math.PI / 2)
  back.translate(0, -0.79, 0)
  group.add(new THREE.Mesh(back, metal))
  return group
}

// Page 14 shows the crest incised in a bent sheet of sterling silver. A
// half-round spring returns toward the free end and flares to admit bills.
function moneyClip(metal: THREE.MeshStandardMaterial) {
  const group = new THREE.Group()
  const strip = new THREE.Shape()
  strip.moveTo(11.75, 0.87)
  strip.lineTo(-10.86, 0.87)
  strip.absarc(-10.86, -0.02, 0.89, Math.PI / 2, 1.5 * Math.PI, false)
  strip.bezierCurveTo(-4.5, -0.91, 3.8, 0.76, 7.35, 0.76)
  strip.quadraticCurveTo(8.24, 0.76, 9.27, 0.21)
  strip.lineTo(9.17, 0.02)
  strip.quadraticCurveTo(8.16, 0.53, 7.35, 0.53)
  strip.bezierCurveTo(3.8, 0.53, -4.5, -1.14, -10.86, -1.14)
  strip.absarc(-10.86, -0.02, 1.12, 1.5 * Math.PI, Math.PI / 2, true)
  strip.lineTo(11.75, 1.1)
  strip.closePath()
  const plate = new THREE.ExtrudeGeometry(strip, {
    depth: 9.12,
    bevelSize: 0.055,
    bevelThickness: 0.09,
    bevelSegments: 4,
    curveSegments: 32,
  })
  plate.translate(0, 0, -4.56)
  plate.rotateY(-Math.PI / 2)
  metal.roughness = 0.34
  metal.color.multiplyScalar(0.77)
  metal.onBeforeCompile = (shader) => {
    const varying = 'varying vec3 sheetPosition; varying vec3 sheetNormal;\n'
    shader.vertexShader =
      varying +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
       #include <begin_vertex>
       sheetPosition = position;
       sheetNormal = normal;
    `,
      )
    shader.fragmentShader =
      varying +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
       // Shadow the opposed faces of the folded spring. The edge and the
       // flared opening still receive the studio lights from outside.
       vec3 p=sheetPosition;
       float across=mix(sheetNormal.y,-sheetNormal.y,step(.80,p.y));
       float hidden=smoothstep(.18,.92,across)*step(-10.86,p.z);
       float exposure=max(.45*smoothstep(3.4,4.62,abs(p.x)),smoothstep(7.5,9.4,p.z));
       vec2 grain=floor(p.xz*vec2(176.,4.2));
       float brush=fract(52.982*fract(dot(grain,vec2(.06711056,.00583715))))-.5;
       outgoingLight *= (1.+.068*brush)*(1.-.92*hidden*(1.-exposure));
       #include <opaque_fragment>
    `,
      )
  }
  metal.customProgramCacheKey = () => 'sterling-spring-v1'
  group.add(new THREE.Mesh(plate, metal))

  // The silver between the engraved outlines has the same brushed
  // reflection as the rest of the sheet. Shade only the incised edges.
  const mark = classDie(metal, true)
  mark.geometry = flatDie(mark.geometry)
  const { position } = mark.geometry.attributes
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(i, position.getX(i) * 0.397, 1.162, position.getZ(i) * 0.397 - 1.28)
  }
  mark.geometry.boundingBox = null
  mark.geometry.boundingSphere = null
  const etched = metal.clone()
  etched.normalMap = mark.material.normalMap
  mark.material.dispose()
  etched.transparent = true
  etched.depthWrite = false
  etched.roughness = 0.43
  etched.color.multiplyScalar(0.23)
  etched.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
        vec4 die=texture2D(normalMap,vNormalMapUv);
        vec2 slope=die.xy*2.-1.;
        float rim=length(slope);
        float coverage=clamp(max(1.-die.b,rim)*1.22,0.,1.);
        if(coverage<.025)discard;
        diffuseColor.a*=coverage;
        normal=normalize(tbn*vec3(-slope,.84));
    `,
    )
  }
  etched.customProgramCacheKey = () => 'etched-clip-v1'
  mark.material = etched
  group.add(mark)
  return group
}

export function createCrestGift(g: Gift): THREE.Group {
  const color = { yellow: 0xf0ce90, white: 0xe8e5df, silver: 0xe3e5e9, vermeil: 0xffc566 }[g.metal]
  const metal = new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.219 })
  if (g.kind === 'money-clip') return moneyClip(metal)
  const crest = casting(metal, g.natural)
  if (g.kind === 'pin') {
    const clasp = createPinClasp(metal)
    clasp.position.set(0, -0.882, -0.7)
    crest.add(clasp)
    return crest
  }

  // Keep the chain gauge consistent across the two pendant sizes. The
  // miniature crest is approximately 61% of the large crest's height.
  const scale = g.size === 'miniature' ? 0.61 : 1
  crest.scale.setScalar(scale)
  const links = metal.clone()
  // The closely spaced links reflect and occlude each other.
  links.color.multiplyScalar(0.35)
  links.roughness = 0.265
  const chain = createPendantChain(links)
  chain.position.set(0, -0.28, -half * scale)
  const group = new THREE.Group()
  group.add(crest, chain)
  const box = new THREE.Box3().setFromObject(group)
  const center = box.getCenter(new THREE.Vector3())
  const fit = 23.65 / box.getSize(new THREE.Vector3()).z
  group.scale.setScalar(fit)
  group.position.copy(center).multiplyScalar(-fit)
  return group
}
