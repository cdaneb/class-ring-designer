// Run with the local Vite server active. Share the viewer's Studio lighting,
// 14K gold and brilliant accent, with each top in a 132 × 156 transparent cell.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const base = process.env.BASE_URL ?? 'http://127.0.0.1:5175/'
  await page.goto(new URL('src/model/panel.ts', base).href)
  const atlas = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { environment, metals } = await import('/src/model/studio.ts')
    const { createPanel } = await import('/src/model/panel.ts')
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.76

    const w = 132,
      h = 156
    const sheet = document.createElement('canvas')
    sheet.width = 2 * w
    sheet.height = 2 * h
    const ctx = sheet.getContext('2d')
    renderer.setSize(2 * w, 2 * h)
    const scene = new T.Scene()
    const env = environment('Studio')
    scene.environment = env
    const metal = metals({ family: 'gold', karat: 14, metal: 'yellow', finish: 'dark' }).gold
    const camera = new T.PerspectiveCamera(15, w / h, 1, 100)
    camera.position.set(0, 62, 0)
    camera.up.set(0, 0, -1)
    camera.lookAt(0, 14, 0)

    for (const [i, style] of ['compass', 'freedom', 'polaris', 'domed'].entries()) {
      const top = createPanel(style, metal, env, '#fffdf8')
      scene.add(top)
      renderer.render(scene, camera)
      const x = (i % 2) * w,
        y = Math.floor(i / 2) * h
      ctx.drawImage(renderer.domElement, x, y, w, h)
      const { data } = ctx.getImageData(x, y, w, h)
      const center = 4 * ((h / 2) * w + w / 2)
      if (data[center + 3] < 250 || !data[center]) throw Error('Empty panel ' + style)
      for (let j = 0; j < w * h; j++) {
        if ((j < w || j >= w * (h - 1) || j % w === 0 || j % w === w - 1) && data[j * 4 + 3]) {
          throw Error('Clipped panel ' + style)
        }
      }
      scene.remove(top)
      top.traverse((part) => {
        if (part.isMesh) {
          part.geometry.dispose()
          part.material.dispose()
        }
      })
    }
    renderer.dispose()
    return sheet.toDataURL('image/webp', 0.95).split(',')[1]
  })
  if (errors.length) throw Error(errors.join('\n'))
  await writeFile('src/panel-swatches.webp', Buffer.from(atlas, 'base64'))
} finally {
  await browser.close()
}
