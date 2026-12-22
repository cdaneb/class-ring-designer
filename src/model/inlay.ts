import * as THREE from 'three'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import outlines from './inlay-fonts.json'

// The A glyphs follow the page 10 samples, including its square-cut block lettering.
// The remaining B–Z outlines in inlay-fonts.json are scaled from UnifrakturMaguntia
// and Great Vibes. Their SIL Open Font Licenses ship under public/inlay-fonts.
type Style = 'block' | 'english' | 'script'
const alphabet: Record<Style, Record<string, string>> = {
  block: {
    A: 'M0 1000L110 0H502L606 1000H474L452 783H152L130 1000Z M162 664H441L386 119H222Z',
    B: 'M0 0H456L573 104V414L499 486L582 562V886L455 1000H0Z M132 119V430H402L441 390V158L402 119Z M132 549V881H408L450 839V591L408 549Z',
    C: 'M586 0V286H454V119H132V881H454V704H586V1000H0V0Z',
    D: 'M0 0H425L592 156V845L425 1000H0Z M132 119V881H372L460 797V203L372 119Z',
    E: 'M0 0H560V119H132V431H495V550H132V881H560V1000H0Z',
    F: 'M0 0H560V119H132V437H495V556H132V1000H0Z',
    G: 'M591 0V286H459V119H132V881H459V572H290V453H591V1000H0V0Z',
    H: 'M0 0H132V437H456V0H588V1000H456V557H132V1000H0Z',
    I: 'M0 0H381V119H256V881H381V1000H0V881H125V119H0Z',
    J: 'M202 0H534V1000H0V709H132V881H402V119H202Z',
    K: 'M0 0H132V438L435 0H590L269 467L622 1000H463L188 580L132 664V1000H0Z',
    L: 'M0 0H132V881H541V1000H0Z',
    M: 'M0 0H183L365 653L548 0H731V1000H603V287L420 895H311L128 287V1000H0Z',
    N: 'M0 0H146L472 710V0H600V1000H457L128 282V1000H0Z',
    O: 'M0 0H596V1000H0Z M132 119V881H464V119Z',
    P: 'M0 0H578V572H132V1000H0Z M132 119V453H446V119Z',
    Q: 'M0 0H596V1000H514L576 1122H432L370 1000H0Z M132 119V881H314L234 716H378L464 881V119Z',
    R: 'M0 0H580V549H392L618 1000H471L245 549H132V1000H0Z M132 119V430H448V119Z',
    S: 'M0 0H570V273H438V119H132V430H570V1000H0V727H132V881H438V549H0Z',
    T: 'M0 0H583V119H358V1000H226V119H0Z',
    U: 'M0 0H132V881H464V0H596V1000H0Z',
    V: 'M0 0H134L308 840L481 0H615L400 1000H214Z',
    W: 'M0 0H134L225 749L343 136H459L577 749L668 0H802L665 1000H508L401 465L294 1000H137Z',
    X: 'M0 0H145L318 361L490 0H632L389 494L641 1000H494L316 629L138 1000H-6L243 496Z',
    Y: 'M0 0H143L317 434L491 0H634L383 589V1000H251V589Z',
    Z: 'M0 0H575V106L140 881H575V1000H-5V894L430 119H0Z',
  },
  english: {
    ...outlines.english,
    // Old English M sample on page 13, with its detached pennant and lower curl.
    M: 'M14 211C-16 39 183 99 220 49L284 0C269 209 74 50 39 201Z M66 729Q110 614 88 505L0 524Q17 427 86 402Q97 244 160 221L325 109L424 174L585 94L675 153L727 141L688 201V784L751 779L686 882L592 809V201L537 155V806L420 879L349 813V489H266V787L184 864C36 806 -21 942 117 980L102 1000C-70 975 -52 727 219 778V206C80 243 255 674 66 729Z M268 419H348V198L293 162L268 174Z M426 411H493V179L426 205Z M424 489V785L449 800L493 777V489Z',
    A: 'M0 969Q56 855 177 876L390 278Q322 209 188 240Q251 151 372 181Q307 71 185 92Q289 -12 385 21Q470 46 525 177L821 849Q844 902 897 876L795 996Q732 971 692 883L597 656H296L219 879Q326 890 374 963Q263 924 193 1000Q84 933 0 969Z M317 594H571L426 258Z',
  },
  script: {
    ...outlines.script,
    A: 'M129 808C112 894 167 970 231 951Q376 909 477 679C142 502 460 311 579 527Q730 258 830 22L888 0Q806 309 788 669Q841 623 864 546L888 557Q854 682 788 720Q782 814 819 861Q766 869 731 838Q680 795 666 753Q568 751 509 704Q370 1000 199 1000C71 1000 -16 909 27 817C46 770 104 766 129 808Z M493 651L559 557C457 372 296 590 493 651Z M533 673Q601 717 660 718Q649 510 772 214Z',
  },
}

function compose(letters: string, style: Style) {
  const loader = new SVGLoader()
  let cursor = 0
  const glyphs = Array.from(letters, (letter) => {
    const svg = loader.parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="${alphabet[style][letter]}"/></svg>`,
    )
    const contours = svg.paths[0]
      .toShapes()
      .map((s) => s.extractPoints(letter === 'A' || (style === 'english' && letter === 'M') ? 16 : 5))
    const box = new THREE.Box2().setFromPoints(contours.flatMap((c) => c.shape))
    const shift = cursor - box.min.x
    cursor += box.max.x - box.min.x + 95
    return { contours, shift, box }
  })
  const width = cursor - 95
  const top = Math.min(...glyphs.map((g) => g.box.min.y))
  const bottom = Math.max(...glyphs.map((g) => g.box.max.y))
  const height = bottom - top
  // Fit the outer corners inside the oval while leaving room for the bezel.
  const maxWidth = [0, 6.35, 7.35, 7.95][letters.length]
  const maxHeight = [0, 7.15, 5.85, 4.45][letters.length]
  const sx = Math.min(maxWidth / width, maxHeight / height)
  const sy = Math.min(maxHeight / height, sx * (style === 'script' ? 1.75 : 1.35))
  return glyphs.flatMap(({ contours, shift }) => {
    const scale = (p: THREE.Vector2) =>
      new THREE.Vector2((p.x + shift - width / 2) * sx, (p.y - (top + bottom) / 2) * sy)
    return contours.map(({ shape, holes }) => {
      const outline = new THREE.Shape(shape.map(scale))
      outline.holes = holes.map((h) => new THREE.Path(h.map(scale)))
      return outline
    })
  })
}

export function createInlay(
  initials: string,
  font: Style,
  gold: THREE.Material,
  host: string,
): THREE.Group {
  const group = new THREE.Group()
  const letters = initials
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 3)
  if (!letters) return group
  const domed = host === 'domed'
  const blank = new THREE.ExtrudeGeometry(compose(letters, font), {
    depth: domed ? 0.055 : 0.102,
    bevelSize: font === 'block' ? 0.045 : 0.031,
    bevelThickness: domed ? 0.016 : 0.038,
    bevelSegments: 3,
  })
  blank.deleteAttribute('uv')
  blank.deleteAttribute('normal')
  const smooth = mergeVertices(blank)
  smooth.computeVertexNormals()
  // Split long straight strokes before wrapping so they cannot cut into the dome.
  const geometry = new TessellateModifier(0.46, 10).modify(smooth)
  const { position, normal } = geometry.attributes
  const n = new THREE.Vector3()
  const opaque = host === 'sim-black-spinel'
  const rise = domed ? 1.12 : 2.01
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getY(i),
      h = position.getZ(i) - 0.041
    // Use the opaque or transparent crown equation from faceted.ts (mm).
    const q = (x * x) / 25 + (z * z) / 36
    const y = opaque ? 14.14 + (1 - q) * (2.01 + 0.39 * q) : 14.145 + (1 - q) * rise
    const gradient = opaque ? 1.62 + 0.78 * q : rise
    position.setXYZ(i, x, y + h, z)
    // Engraved tops use an inward-facing bevel for the illusion of a recess.
    const edge = domed ? -1 : 1
    const ny = normal.getZ(i)
    n.set(
      edge * normal.getX(i) + (2 * gradient * x * ny) / 25,
      ny,
      edge * normal.getY(i) + (2 * gradient * z * ny) / 36,
    ).normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
  }
  // SVG Y now points along +Z. Preserve outward facing triangles after the swap.
  geometry.setIndex(Array.from({ length: position.count }, (_, i) => i + 2 - 2 * (i % 3)))
  group.name = domed ? `Engraved top • ${letters}` : `Gold inlay • ${letters}`
  // Inlaid gold sits outside the shank's inner-wall shadow. A softer polish
  // retains legible hairlines when the broad top face reflects a dark flag.
  const polish = domed ? gold : gold.clone()
  if (!domed && polish instanceof THREE.MeshStandardMaterial) {
    polish.roughness = 0.3
    polish.metalness = 0.94
  }
  group.add(new THREE.Mesh(geometry, polish))
  return group
}
