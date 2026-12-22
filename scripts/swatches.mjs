// Render the catalog from the viewer's real geometry and Studio materials.
// Run while the local development server is up. No external image service.
import { chromium } from 'playwright'
import { writeFile } from 'node:fs/promises'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
    if (m.type() === 'log') console.log(m.text())
  })
  await page.goto((process.env.BASE_URL ?? 'http://127.0.0.1:5175/') + 'src/stones.ts')
  const atlas = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { stones } = await import('/src/stones.ts')
    const { environment } = await import('/src/model/studio.ts')
    const { centerStone } = await import('/src/model/gem.ts')
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.76
    const w = 88,
      h = 104,
      cols = 12,
      rows = Math.ceil(stones.reduce((n, s) => n + s.cuts.length, 0) / cols)
    const sheet = document.createElement('canvas')
    sheet.width = cols * w
    sheet.height = rows * h
    const ctx = sheet.getContext('2d')
    const scene = new T.Scene()
    const env = environment('Studio')
    scene.environment = env
    const cam = new T.PerspectiveCamera(15, w / h, 1, 100)
    cam.position.set(1.9, 62, 2.4)
    cam.up.set(0, 0, -1)
    cam.lookAt(0, 14, 0)
    renderer.setSize(w * 2, h * 2)
    let i = 0
    for (const s of stones)
      for (const cut of s.cuts) {
        const mesh = centerStone(s.id, cut, env, !!s.transparent)
        scene.add(mesh)
        renderer.render(scene, cam)
        const x = (i % cols) * w,
          y = Math.floor(i / cols) * h
        ctx.drawImage(renderer.domElement, x, y, w, h)
        const pixel = ctx.getImageData(x + w / 2, y + h / 2, 1, 1).data
        if (pixel[3] < 200 || pixel[0] + pixel[1] + pixel[2] === 0)
          throw Error('Empty stone ' + s.id + ' ' + cut)
        scene.remove(mesh)
        mesh.traverse((m) => {
          if (m.isMesh) {
            m.geometry.dispose()
            m.material.dispose()
          }
        })
        i++
      }
    console.log('Rendered ' + i + ' stone and cut combinations.')
    // The initial ring shows only the three onyx cuts. Keep them in a
    // separate row so phones can wait to fetch the rest until browsing.
    if (stones[0].id !== 'onyx' || stones[0].cuts.length !== 3) throw Error('Unexpected onyx layout')
    const row = document.createElement('canvas')
    row.width = 3 * w
    row.height = h
    row.getContext('2d').drawImage(sheet, 0, 0)
    return [sheet.toDataURL('image/webp', 0.9), row.toDataURL('image/webp', 0.95)].map(
      (s) => s.split(',')[1],
    )
  })
  if (errors.length) throw Error(errors.join('\n'))
  await writeFile('src/stone-swatches.webp', Buffer.from(atlas[0], 'base64'))
  await writeFile('src/onyx-swatches.webp', Buffer.from(atlas[1], 'base64'))
} finally {
  await browser.close()
}
