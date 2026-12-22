// With the development server running, regenerate the 4 × 4 setting atlas
// from the viewer's geometry and lighting. The centers illustrate catalog p. 13.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const base = process.env.BASE_URL ?? 'http://127.0.0.1:5175/'
  await page.goto(new URL('src/clusterPrices.ts', base).href)
  const atlas = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { codesFor } = await import('/src/clusterPrices.ts')
    const { createCluster } = await import('/src/model/cluster.ts')
    const { fitRing } = await import('/src/model/fit.ts')
    const { environment } = await import('/src/model/studio.ts')
    const centers = {
      A120D: 'sim-ruby',
      A122D: 'sim-emerald',
      A125D: 'sim-emerald',
      A128D: 'sim-blue-sapphire',
      C493: 'star-sapphire',
      C485: 'black-star-sapphire',
      A220D: 'sim-pink-sapphire',
      A222D: 'sim-dark-blue-spinel',
      A225D: 'sim-white-sapphire',
      C484: 'sim-golden-sapphire',
      C758D: 'sim-white-sapphire',
      A300: 'sim-white-sapphire',
      A308: 'sim-aquamarine',
      A420D: 'sim-white-sapphire',
      A620D: 'sim-ultralite',
      A621D: 'sim-black-spinel',
    }
    const w = 132,
      h = 156,
      cols = 4
    const canvas = document.createElement('canvas')
    canvas.width = cols * w
    canvas.height = cols * h
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.76
    renderer.setSize(w * 3, h * 3)
    const scene = new T.Scene()
    scene.environment = environment('Studio')
    const cam = new T.PerspectiveCamera(15, w / h, 1, 100)
    cam.up.set(0, 0, -1)
    const eye = new T.Vector3(0.04, 1, 0.06).normalize()
    let i = 0
    for (const size of ['large', 'medium', 'miniature']) {
      for (const code of codesFor(size)) {
        if (!centers[code]) throw Error('Missing example center for ' + code)
        const mesh = createCluster(code, 'diamond', centers[code], scene.environment, false)
        fitRing(new T.Group(), mesh, size)
        scene.add(mesh)
        // Fit each setting separately, including the oversized A300/A308 heads.
        const box = new T.Box3().setFromObject(mesh, true)
        const center = box.getCenter(new T.Vector3())
        const span = box.getSize(new T.Vector3())
        const frame = 1.065 * Math.max(span.z, span.x / cam.aspect)
        const distance = frame / (2 * Math.tan((cam.fov * Math.PI) / 360))
        cam.position.copy(center).addScaledVector(eye, distance)
        cam.lookAt(center)
        renderer.render(scene, cam)
        const x = (i % cols) * w,
          y = Math.floor(i / cols) * h
        ctx.drawImage(renderer.domElement, x, y, w, h)
        const pixels = ctx.getImageData(x, y, w, h).data
        const alpha = (a, b) => pixels[(a + w * b) * 4 + 3]
        if (alpha(w / 2, h / 2) < 240) throw Error('Empty setting ' + code)
        for (let j = 0; j < w; j++)
          if (alpha(j, 0) || alpha(j, h - 1)) throw Error('Vertical crop ' + code)
        for (let j = 0; j < h; j++)
          if (alpha(0, j) || alpha(w - 1, j)) throw Error('Horizontal crop ' + code)
        scene.remove(mesh)
        mesh.traverse((m) => {
          if (m.isMesh) {
            m.geometry.dispose()
            m.material.dispose()
          }
        })
        i++
      }
    }
    if (i !== cols * cols) throw Error('Expected 16 cluster settings, got ' + i)
    return canvas.toDataURL('image/webp', 0.96).split(',')[1]
  })
  if (errors.length) throw Error(errors.join('\n'))
  await writeFile('src/cluster-swatches.webp', Buffer.from(atlas, 'base64'))
  console.log('Rendered all 16 settings to src/cluster-swatches.webp.')
} finally {
  await browser.close()
}
