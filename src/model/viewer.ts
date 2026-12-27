import * as T from 'three'
import { createBody } from './body'
import { createReliefs, preloadReliefs } from './relief'
import { createGem } from './gem'
import { createBezel, bezelShading } from './bezel'
import { environment, metals } from './studio'
import { giftShot, views, type Shot, type Light } from '../viewOptions'
import { panelStone, type Design } from '../catalog'
import { fitRing } from './fit'
import { preloadEngraving, createCustomTop, createEngraving } from './engraving'
import type { Gift } from '../gifts'
import { accessoryShadow } from './accessoryShadow'
import { accentColor } from '../extras'

const { Vector3: V, Quaternion: Q } = T
// Direction to the camera, framing in millimeters, roll and target height.
const shots: Record<Shot, number[]> = {
  Perspective: [0.87, 0.96, 1, 35.4, -0.24, 1.9],
  Top: [0, 1, 0.001, 30, 0, 5],
  Class: [1, 0.2, 0, 36, 0, 2],
  Academy: [-1, 0.2, 0, 36, 0, 2],
  Inside: [0.12, -0.66, 1, 39, 0, 1],
  Palm: [0, -1, 0.001, 34, 0, 0],
}

function pose(shot: Shot, inscription = false, gift?: Gift) {
  const [x, y, z, frame, roll, cy, cx = 0, cz = 0] = gift
    ? giftShot(gift, shot)
    : shot === 'Inside' && inscription
      ? [0, 1.2, 1, 17.5, 0, -8.25]
      : shots[shot]
  const q = new Q().setFromRotationMatrix(
    new T.Matrix4().lookAt(
      new V(x, y, z),
      new V(),
      gift && shot !== 'Inside' ? new V(0, 0, -1) : new V(0, 1, 0),
    ),
  )
  q.multiply(new Q().setFromAxisAngle(new V(0, 0, 1), roll))
  return { q, frame, cy, cx, cz }
}
function dispose(group: T.Object3D) {
  const mats = new Set<T.Material>()
  group.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose()
      for (const mat of [o.material].flat()) mats.add(mat)
    }
  })
  mats.forEach((m) => m.dispose())
  group.removeFromParent()
}
function shadow() {
  const plane = new T.Mesh(
    new T.PlaneGeometry(61, 46),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 coord;
      varying vec3 screen;
      void main(){
        coord=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        screen=gl_Position.xyw;
      }`,
      fragmentShader: `varying vec2 coord;
    varying vec3 screen;
    void main(){
      vec2 p=coord*vec2(61.,46.);
      float contact=exp(-dot(p*p,vec2(.046,.132)))*.55;
      p+=vec2(1.6,0.);
      float penumbra=exp(-dot(p*p,vec2(.008,.022)))*.26;
      float diffuse=exp(-dot(p*p,vec2(.004,.006)))*.11;
      vec2 edge=abs(screen.xy/screen.z);
      float fade=1.-smoothstep(.73,1.,max(edge.x,edge.y));
      fade*=1.-smoothstep(.39,.5,max(abs(coord.x),abs(coord.y)));
      gl_FragColor=vec4(.179,.116,.055,(contact+penumbra+diffuse)*fade);
    }`,
    }),
  )
  plane.rotation.x = -Math.PI / 2
  plane.position.y = -11.38
  return plane
}
export async function prepare() {
  await preloadReliefs()
}

export function createViewer(
  canvas: HTMLCanvasElement,
  onOrbit: () => void,
  onThumbs: (images: string[]) => void,
  onFirstDraw: () => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: false,
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.76
  let version = 0
  let parts: typeof import('./specialty')
  let gifts: typeof import('./accessories')
  let firstDraw = true
  const touch = matchMedia('(pointer: coarse)')
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(24, 1, 1, 240)
  const floor = shadow()
  const contact = accessoryShadow(renderer)
  scene.add(floor, contact.plane)
  let body = new T.Group(),
    engraving = new T.Group(),
    gem = new T.Group(),
    env: T.DataTexture,
    light: Light
  let current = pose('Perspective')
  let activeGift: Gift | undefined
  let accessory = new T.Group()
  let photo: HTMLImageElement | undefined
  function appearance(g?: Gift) {
    if (!g) return ''
    const { quantity, photo, ...visible } = g
    return JSON.stringify(visible)
  }
  function releaseAccessory() {
    if (activeGift?.kind === 'frame' || activeGift?.kind === 'box') {
      accessory.traverse((o) => {
        if (o instanceof T.Mesh) for (const mat of [o.material].flat()) mat.map?.dispose()
      })
    }
    dispose(accessory)
  }
  function renderAccessory() {
    if (!activeGift) return
    accessory = gifts.createAccessory(activeGift, env, photo?.naturalWidth ? photo : undefined)
    scene.add(accessory)
  }
  let needsThumbs = false
  let visible = false
  function refresh() {
    needsThumbs = true
    clearTimeout(thumbTimer)
    if (!visible) return
    render()
    thumbTimer = window.setTimeout(thumbnails, 350)
  }
  let width = 1,
    height = 1,
    request = 0,
    animation = 0,
    thumbTimer = 0
  const a11y = matchMedia('(prefers-reduced-motion: reduce)')
  function draw(state = current, aspect = width / height) {
    const { q, frame, cy } = state
    const distance = frame / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.min(1, aspect))
    camera.aspect = aspect
    camera.quaternion.copy(q)
    camera.position.set(0, 0, distance).applyQuaternion(q)
    contact.plane.visible = !!activeGift && camera.position.y > 2
    floor.visible = !activeGift && camera.position.y > 2 && camera.position.y < distance * 0.94
    camera.position.x += state.cx
    camera.position.z += state.cz
    camera.position.y += cy
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    if (firstDraw && previous) {
      firstDraw = false
      onFirstDraw()
    }
  }
  function render() {
    if (visible && !request)
      request = requestAnimationFrame(() => {
        request = 0
        if (visible) draw()
      })
  }
  let moving = false
  let settle = 0
  // On high-density touchscreens only, use one logical pixel per screen
  // pixel while moving. Restore fine detail once the gesture finishes.
  function resolution() {
    const maxPixels = touch.matches ? 1_600_000 : 4_410_000
    const scale = Math.min(
      window.devicePixelRatio || 1,
      moving ? 1 : 2,
      2100 / Math.max(width, height),
      Math.sqrt(maxPixels / (width * height)),
    )
    const w = Math.max(1, Math.round(width * scale)),
      h = Math.max(1, Math.round(height * scale))
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
  }
  function interactive() {
    if (!touch.matches || window.devicePixelRatio <= 1) return
    clearTimeout(settle)
    if (!moving) {
      moving = true
      resolution()
    }
    settle = window.setTimeout(() => {
      moving = false
      resolution()
      render()
    }, 160)
  }
  function size() {
    // The keyboard hides the canvas during text entry. Keep the last
    // usable buffer for saved thumbnails and resume on the next resize.
    visible = !!(canvas.clientWidth && canvas.clientHeight && !document.hidden)
    if (!visible) {
      clearTimeout(thumbTimer)
      return
    }
    width = canvas.clientWidth
    height = canvas.clientHeight
    resolution()
    if (needsThumbs) refresh()
    else render()
  }
  const resize = new ResizeObserver(size)
  resize.observe(canvas)
  size()
  let overview = ''
  function thumbnails(force = false) {
    if (!force && !visible) return
    if (!force && (moving || animation)) {
      thumbTimer = window.setTimeout(thumbnails, 450)
      return
    }
    needsThumbs = false
    thumbTimer = 0
    const result: string[] = []
    const target = document.createElement('canvas')
    const cell = touch.matches ? 100 : 144
    target.width = target.height = cell
    const ctx = target.getContext('2d')!
    // Draw one small contact sheet. Only read the GPU buffer once,
    // so a metal change doesn't trigger six full-resolution downloads.
    const n = Math.max(1, Math.min(Math.floor(canvas.width / 3), Math.floor(canvas.height / 2), cell))
    renderer.setScissorTest(true)
    views.forEach((key, i) => {
      const x = (i % 3) * n,
        y = i < 3 ? n : 0
      renderer.setViewport(x, y, n, n)
      renderer.setScissor(x, y, n, n)
      draw(pose(key, !!previous?.engraving, activeGift), 1)
    })
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, canvas.width, canvas.height)
    const sheet = document.createElement('canvas')
    sheet.width = 3 * n
    sheet.height = 2 * n
    sheet.getContext('2d')!.drawImage(canvas, 0, canvas.height - 2 * n, 3 * n, 2 * n, 0, 0, 3 * n, 2 * n)
    views.forEach((_, i) => {
      ctx.clearRect(0, 0, cell, cell)
      ctx.drawImage(sheet, (i % 3) * n, i < 3 ? 0 : n, n, n, 0, 0, cell, cell)
      result.push(target.toDataURL())
    })
    draw()
    overview = result[0]
    onThumbs(result)
  }
  let previous: Design | undefined
  let lastBox = false
  let pending = false
  async function update(d: Design, mode: Light, preview?: Gift, openBox = false) {
    // An older import may finish after the user switched designs or
    // dismissed an accessory. Never display or save the stale selection.
    const token = ++version
    pending = true
    const work: Promise<unknown>[] = []
    if (!parts && (d.panel || d.inlay || d.mount || d.cluster || d.divider))
      work.push(
        import('./specialty').then((mod) => {
          parts = mod
        }),
      )
    if (preview) {
      const needsCase = preview.kind === 'frame' || preview.kind === 'box'
      if (!gifts || needsCase)
        work.push(
          import('./accessories').then(async (mod) => {
            gifts = mod
            if (needsCase) await mod.preloadKeepsakes()
          }),
        )
    }
    if (d.engraving?.style === 'script') work.push(preloadEngraving())
    if (work.length) await Promise.all(work)
    if (token !== version) return
    pending = false
    let dirty = false
    const changeLight = mode !== light
    if (changeLight) {
      light = mode
      env?.dispose()
      env = environment(mode)
      scene.environment = env
    }
    if (
      !previous ||
      d.divider !== previous.divider ||
      (changeLight && !!d.divider) ||
      d.size !== previous.size ||
      d.family !== previous.family ||
      d.karat !== previous.karat ||
      d.metal !== previous.metal ||
      d.finish !== previous.finish ||
      d.palm !== previous.palm ||
      d.back !== previous.back
    ) {
      dirty = true
      dispose(body)
      const m = metals(d)
      bezelShading(m.recess, !d.divider)
      body = createBody(m, d.back === 'open', d.palm === 'sculptured')
      body.add(createBezel(m.gold, !d.divider), createReliefs(m))
      if (d.divider) body.add(parts.createDividers(d.divider, accentColor(d.divider), m.gold, env))
      scene.add(body)
    }
    if (
      changeLight ||
      !previous ||
      JSON.stringify([d.mount, d.cluster, d.inlay, d.panel]) !==
        JSON.stringify([previous.mount, previous.cluster, previous.inlay, previous.panel]) ||
      d.artwork !== previous.artwork ||
      d.stone !== previous.stone ||
      d.cut !== previous.cut ||
      d.size !== previous.size ||
      d.back !== previous.back ||
      ((panelStone(d) || d.mount || d.inlay || d.panel) &&
        (d.karat !== previous.karat || d.metal !== previous.metal || d.finish !== previous.finish))
    ) {
      dirty = true
      dispose(gem)
      const c = d.cluster
      if (d.panel) {
        const p = d.panel
        const { gold } = metals({
          ...d,
          karat: p.karat ?? d.karat,
          metal: p.style === 'domed' ? d.metal : p.white ? 'white' : 'yellow',
        })
        gem = parts.createPanel(p.style, gold, env, accentColor(p.accent))
        if (p.mark === 'custom' && d.artwork) gem.add(createCustomTop(d.artwork, gold))
        if (p.mark === 'english' || p.mark === 'antique') {
          const ink = gold.clone()
          ink.color.multiplyScalar(p.mark === 'english' ? 0.63 : 0.03)
          ink.roughness = 0.34
          gem.add(parts.createInlay(p.initials, 'english', ink, 'domed'))
        }
      } else if (c) gem = parts.createCluster(c.code, c.surround, c.center, env, d.back === 'open')
      else gem = createGem(d.stone, d.cut, env, d.back === 'open', panelStone(d), metals(d).gold)
      if (d.inlay)
        gem.add(parts.createInlay(d.inlay.initials || 'A', d.inlay.font, metals(d).gold, d.stone))
      if (d.mount) {
        const m = d.mount
        const [num, den] = m.weight.split('-').map(Number)
        gem.add(
          parts.createInset(
            m.style,
            accentColor(m.inset),
            num / den,
            metals(d).gold,
            env,
            d.size,
            d.stone,
          ),
        )
      }
      scene.add(gem)
    }
    floor.position.y = { large: -11.38, medium: -11.23, miniature: -10.93 }[d.size]
    fitRing(body, gem, d.size)
    const a = d.engraving,
      b = previous?.engraving
    if (
      !previous ||
      a?.style !== b?.style ||
      a?.line1 !== b?.line1 ||
      a?.line2 !== b?.line2 ||
      a?.image !== b?.image ||
      a?.second !== b?.second ||
      (a &&
        (d.size !== previous.size ||
          d.metal !== previous.metal ||
          d.family !== previous.family ||
          d.karat !== previous.karat ||
          d.finish !== previous.finish))
    ) {
      dirty = true
      dispose(engraving)
      engraving = a ? createEngraving(a, d.size, metals(d).gold) : new T.Group()
      scene.add(engraving)
    }
    previous = d
    body.visible = gem.visible = engraving.visible = !preview
    if (preview?.kind !== activeGift?.kind) {
      cancelAnimationFrame(animation)
      animation = 0
      current = pose('Perspective', false, preview)
    }
    if (preview?.photo !== activeGift?.photo) {
      if (photo) photo.onload = null
      photo = undefined
      if (preview?.photo) {
        const image = new Image()
        photo = image
        image.onload = () => {
          if (photo !== image) return
          releaseAccessory()
          renderAccessory()
          refresh()
        }
        image.src = preview.photo
      }
    }
    // Quantities affect only pricing. Skip geometry, shadow and six
    // thumbnails when an otherwise identical item's count changes.
    const rebuild =
      changeLight ||
      activeGift?.photo !== preview?.photo ||
      (activeGift !== preview && appearance(activeGift) !== appearance(preview))
    if (rebuild) {
      dirty = true
      releaseAccessory()
      accessory = new T.Group()
      activeGift = preview
      if (activeGift) renderAccessory()
    }
    if (activeGift) {
      if (activeGift.kind === 'box') gifts.setBoxOpen(accessory, openBox ? 1 : 0)
      if (rebuild || (activeGift.kind === 'box' && lastBox !== openBox)) {
        dirty = true
        floor.visible = false
        contact.bake(scene, accessory)
      }
    }
    lastBox = openBox
    if (dirty) refresh()
  }
  function go(shot: Shot, inscription = !!previous?.engraving) {
    cancelAnimationFrame(animation)
    const start = performance.now(),
      to = pose(shot, inscription, activeGift),
      from = current
    function move(now: number) {
      const t = a11y.matches ? 1 : Math.min(1, (now - start) / 500)
      const f = t * t * (3 - 2 * t)
      current = {
        q: from.q.clone().slerp(to.q, f),
        cy: from.cy + (to.cy - from.cy) * f,
        cx: from.cx + (to.cx - from.cx) * f,
        cz: from.cz + (to.cz - from.cz) * f,
        frame: from.frame + (to.frame - from.frame) * f,
      }
      if (t < 1) interactive()
      if (visible) draw()
      animation = t < 1 ? requestAnimationFrame(move) : 0
    }
    animation = requestAnimationFrame(move)
  }
  function zoom(factor: number) {
    cancelAnimationFrame(animation)
    animation = 0
    current.frame = T.MathUtils.clamp(current.frame / factor, 12, 60)
    render()
  }
  function orbit(dx: number, dy: number) {
    cancelAnimationFrame(animation)
    animation = 0
    current.q.multiply(new Q().setFromEuler(new T.Euler(-dy, -dx, 0, 'YXZ')))
    onOrbit()
    render()
  }
  const pointers = new Map<number, T.Vector2>()
  const events = new AbortController(),
    opts = { signal: events.signal }
  document.addEventListener('visibilitychange', size, opts)
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      pointers.clear()
      visible = false
      clearTimeout(thumbTimer)
    },
    opts,
  )
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      if (activeGift) contact.bake(scene, accessory)
      size()
    },
    opts,
  )
  const distance = () => {
    const [a, b] = pointers.values()
    return a.distanceTo(b)
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
    },
    opts,
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const p = pointers.get(e.pointerId)
      if (!p) return
      interactive()
      if (pointers.size === 2) {
        const old = distance()
        p.set(e.clientX, e.clientY)
        if (old > 0) zoom(distance() / old)
      } else {
        const scale = 4 / Math.min(width, height)
        orbit((e.clientX - p.x) * scale, (e.clientY - p.y) * scale)
        p.set(e.clientX, e.clientY)
      }
    },
    opts,
  )
  function release(e: PointerEvent) {
    pointers.delete(e.pointerId)
  }
  for (const type of ['lostpointercapture', 'pointercancel', 'pointerup'] as const)
    canvas.addEventListener(type, release, opts)
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom(Math.exp(-T.MathUtils.clamp(e.deltaY, -160, 160) * 0.0015))
    },
    { ...opts, passive: false },
  )
  canvas.addEventListener(
    'keydown',
    (e) => {
      const k = e.key
      if (k === '+' || k === '=') zoom(1.2)
      else if (k === '-') zoom(1 / 1.2)
      else if (k.startsWith('Arrow'))
        orbit(
          k === 'ArrowLeft' ? -0.15 : k === 'ArrowRight' ? 0.15 : 0,
          k === 'ArrowUp' ? -0.15 : k === 'ArrowDown' ? 0.15 : 0,
        )
      else return
      e.preventDefault()
    },
    opts,
  )
  return {
    update,
    go,
    zoom,
    overview() {
      if (pending) return ''
      if (needsThumbs) {
        clearTimeout(thumbTimer)
        thumbnails(true)
      }
      return overview
    },
    snapshot() {
      if (pending) return
      // Export a square close-up with consistent detail even on small screens.
      const [w, h] = [canvas.width, canvas.height]
      renderer.setSize(1600, 1600, false)
      draw(current, 1)
      const png = canvas.toDataURL('image/png')
      renderer.setSize(w, h, false)
      draw()
      return png
    },
    // Square images of the ring for the order summary. An accessory in preview stays hidden.
    // The band shows in several views, so a private inscription can be left out of all of them.
    sheet(shots: Shot[], size: number, inscription: boolean) {
      if (pending || !previous) return
      const [w, h] = [canvas.width, canvas.height]
      const gift = activeGift
      const shown = body.visible
      activeGift = undefined
      accessory.visible = false
      body.visible = gem.visible = true
      engraving.visible = inscription
      renderer.setSize(size, size, false)
      const images = shots.map((shot) => {
        draw(pose(shot, !!previous?.engraving), 1)
        return canvas.toDataURL('image/png')
      })
      activeGift = gift
      accessory.visible = true
      body.visible = gem.visible = engraving.visible = shown
      renderer.setSize(w, h, false)
      draw()
      return images
    },
    destroy() {
      version++
      clearTimeout(settle)
      resize.disconnect()
      cancelAnimationFrame(request)
      cancelAnimationFrame(animation)
      clearTimeout(thumbTimer)
      events.abort()
      if (photo) photo.onload = null
      releaseAccessory()
      contact.dispose()
      dispose(scene)
      env?.dispose()
      renderer.dispose()
    },
  }
}
