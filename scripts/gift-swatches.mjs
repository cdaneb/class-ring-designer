// Render accessories with the same fittings and stone materials as the studio.
// Run with the Vite dev server available on port 5175.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(new URL('src/gifts.ts', process.env.BASE_URL ?? 'http://127.0.0.1:5175/').href)
  const atlas = await page.evaluate(async () => {
    const {
      T,
      giftKinds,
      sampleGift,
      createAccessory,
      giftShot,
      environment,
      metals,
      createBody,
      preloadReliefs,
      createReliefs,
      createBezel,
      bezelShading,
      createGem,
      fitRing,
      preloadKeepsakes,
    } = await import('/scripts/gift-scene.ts')
    await Promise.all([preloadKeepsakes(), preloadReliefs()])
    const w = 200,
      n = 480
    const sheet = document.createElement('canvas')
    sheet.width = 4 * w
    sheet.height = 4 * w
    const ctx = sheet.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
    renderer.setSize(n, n)
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.76
    const scene = new T.Scene()
    const env = environment('Studio')
    scene.environment = env
    const cam = new T.PerspectiveCamera(24, 1, 1, 240)
    const buf = document.createElement('canvas')
    buf.width = buf.height = n
    const temp = buf.getContext('2d', { willReadFrequently: true })
    for (const [i, kind] of [...giftKinds, 'mini', 'battle'].entries()) {
      let item
      cam.up.set(0, 0, -1)
      if (kind === 'mini' || kind === 'battle') {
        const battle = kind === 'battle'
        const m = metals({
          family: battle ? 'battle' : 'gold',
          karat: 14,
          metal: battle ? 'white' : 'yellow',
          finish: 'dark',
        })
        bezelShading(m.recess, true)
        const ring = createBody(m, false, false)
        ring.add(createBezel(m.gold, true), createReliefs(m))
        const gem = createGem(
          battle ? 'onyx' : 'sim-ruby',
          battle ? 'smooth' : 'imperial',
          env,
          false,
          false,
          m.gold,
        )
        fitRing(ring, gem, battle ? 'large' : 'miniature')
        item = new T.Group()
        item.add(ring, gem)
        cam.up.set(0, 1, 0)
        cam.position.set(0.7, 0.99, 1)
      } else {
        const g = sampleGift(kind)
        item = createAccessory(g, env)
        const [x, y, z] = giftShot(g, 'Perspective')
        cam.position.set(x, y, z)
      }
      cam.position.normalize().multiplyScalar(90)
      cam.lookAt(0, 0, 0)
      if (kind === 'tie-clip' || kind === 'cufflinks') cam.rotateZ(-0.37)
      scene.add(item)
      renderer.render(scene, cam)
      temp.clearRect(0, 0, n, n)
      temp.drawImage(renderer.domElement, 0, 0)
      const data = temp.getImageData(0, 0, n, n).data
      let l = n,
        r = 0,
        t = n,
        b = 0
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++)
          if (data[4 * (y * n + x) + 3]) {
            l = Math.min(l, x)
            r = Math.max(r, x)
            t = Math.min(t, y)
            b = Math.max(b, y)
          }
      if (l <= 0 || t <= 0 || r >= n - 1 || b >= n - 1 || r <= l) throw Error('Empty or clipped ' + kind)
      const side = Math.max(r - l, b - t) * 1.12
      ctx.drawImage(
        buf,
        (l + r - side) / 2,
        (t + b - side) / 2,
        side,
        side,
        (i % 4) * w,
        Math.floor(i / 4) * w,
        w,
        w,
      )
      scene.remove(item)
      item.traverse((m) => {
        if (m.isMesh) {
          m.geometry.dispose()
          ;[m.material].flat().forEach((v) => v.dispose())
        }
      })
    }
    renderer.dispose()
    return sheet.toDataURL('image/webp', 0.94).split(',')[1]
  })
  if (errors.length) throw Error(errors.join('\n'))
  await writeFile('src/gift-swatches.webp', Buffer.from(atlas, 'base64'))
} finally {
  await browser.close()
}
