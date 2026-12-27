// Turn the class crest JPEG into the transparent logo and browser icons.
// Usage: node scripts/crest.mjs /path/to/class28crest.jpg
// The source has a white background and a black outline. Keep it out of the repository.
// Coordinates below refer to the 1206 x 1723 original.
import { chromium } from 'playwright'
import { readFile, writeFile } from 'node:fs/promises'
const source = process.argv[2]
if (!source) throw new Error('Pass the path of the crest JPEG.')
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const images = await page.evaluate(
    async (raw) => {
      const img = new Image()
      img.src = 'data:image/jpeg;base64,' + raw
      await img.decode()
      const [w, h] = [img.width, img.height]
      if (w !== 1206 || h !== 1723) throw new Error('Expected the 1206 x 1723 crest.')
      const canvas = (width, height = width) =>
        Object.assign(document.createElement('canvas'), { width, height })

      // Clear the background from the borders inward. White feathers and stars are
      // enclosed by the outline, so they stay. Then turn the outline's blend with
      // white into transparency, which leaves no pale halo.
      function cutout(c) {
        const g = c.getContext('2d')
        const pixels = g.getImageData(0, 0, w, h)
        const d = pixels.data
        const low = (k) => Math.min(d[k * 4], d[k * 4 + 1], d[k * 4 + 2])
        const clear = new Uint8Array(w * h)
        const queue = []
        const visit = (k) => {
          if (clear[k] || (d[k * 4 + 3] && low(k) < 235)) return
          clear[k] = 1
          queue.push(k)
        }
        for (let x = 0; x < w; x++) [x, (h - 1) * w + x].forEach(visit)
        for (let y = 0; y < h; y++) [y * w, y * w + w - 1].forEach(visit)
        while (queue.length) {
          const k = queue.pop()
          if (k % w) visit(k - 1)
          if (k % w < w - 1) visit(k + 1)
          if (k >= w) visit(k - w)
          if (k < w * (h - 1)) visit(k + w)
        }
        const near = (k) => {
          for (let y = -3; y <= 3; y++)
            for (let x = -3; x <= 3; x++) if (clear[k + y * w + x]) return true
        }
        for (let k = 0; k < w * h; k++) {
          if (clear[k]) d[k * 4 + 3] = 0
          else if (near(k)) {
            const a = 1 - low(k) / 255
            for (let i = 0; i < 3; i++) d[k * 4 + i] = a ? (d[k * 4 + i] - 255 * (1 - a)) / a : 0
            d[k * 4 + 3] *= a
          }
        }
        g.putImageData(pixels, 0, 0)
        return c
      }
      const original = canvas(w, h)
      original.getContext('2d').drawImage(img, 0, 0)
      const crest = canvas(w, h)
      crest.getContext('2d').drawImage(img, 0, 0)
      cutout(crest)

      // The smallest icon shows only the 28 and its chain. Talons cross the chain, so
      // cover them with clean links from the same chain, then cut along its outer edge.
      const shield = canvas(w, h)
      const g = shield.getContext('2d')
      const trace = (points) => {
        g.beginPath()
        for (const [x, y] of points) g.lineTo(x, y)
        g.closePath()
      }
      const mirror = (points) => points.map(([x, y]) => [1205 - x, y])
      const link = [
        [495, 990],
        [570, 960],
        [590, 966],
        [596, 985],
        [590, 1010],
        [520, 1036],
        [508, 1034],
        [505, 1020],
        [493, 1005],
      ]
      const bar = [
        [445, 1029],
        [524, 998],
        [533, 1004],
        [533, 1017],
        [456, 1045],
        [446, 1042],
      ]
      const lower = [
        [497, 1412],
        [505, 1409],
        [575, 1434],
        [585, 1440],
        [578, 1452],
        [560, 1451],
        [497, 1429],
      ]
      const left = [
        [602, 979],
        [594, 979],
        [589, 963],
        [570, 959],
        [495, 988],
        [489, 1000],
        [469, 996],
        [394, 1025],
        [387, 1037],
        [360, 1041],
        [294, 1069],
        [285, 1085],
        [285, 1130],
        [300, 1200],
        [345, 1310],
        [365, 1345],
        [385, 1352],
        [385, 1383],
        [397, 1394],
        [460, 1417],
        [480, 1417],
        [495, 1414],
        [499, 1430],
        [560, 1453],
        [580, 1453],
        [590, 1437],
        [602, 1437],
      ]
      const outline = [...left, ...mirror(left).reverse()]
      g.save()
      trace(outline)
      g.clip()
      g.drawImage(original, 0, 0)
      const copy = (points, dx, dy) => {
        g.save()
        g.translate(dx, dy)
        trace(points)
        g.clip()
        g.drawImage(original, 0, 0)
        g.restore()
      }
      for (const [side, dx] of [
        [(points) => points, -101],
        [mirror, 101],
      ]) {
        copy(side(link), dx, 37)
        copy(side(bar), dx, 37)
        copy(side(bar), 0, 0)
        copy(side(lower), dx, -36)
      }
      g.restore()
      // Replace the remaining gold and feather specks on the rim with the black outline.
      const rim = canvas(w, h)
      const r = rim.getContext('2d')
      r.lineWidth = 32
      r.beginPath()
      for (const [x, y] of outline) r.lineTo(x, y)
      r.closePath()
      r.stroke()
      const band = r.getImageData(0, 0, w, h).data
      const pixels = g.getImageData(0, 0, w, h)
      const d = pixels.data
      for (let k = 0; k < d.length; k += 4) {
        const spread = Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2])
        if (band[k + 3] && d[k + 3] && spread > 14) d[k] = d[k + 1] = d[k + 2] = 0
      }
      g.putImageData(pixels, 0, 0)
      cutout(shield)
      // Only the slanted top and bottom need a new outline. The sides keep their own.
      g.globalCompositeOperation = 'source-atop'
      g.lineWidth = 9
      const edge = (points) => {
        g.beginPath()
        for (const [x, y] of points) g.lineTo(x, y)
        g.stroke()
      }
      for (const side of [left, mirror(left)]) {
        edge(side.slice(0, 11))
        edge(side.slice(17))
      }

      // Halve repeatedly so small icons stay smooth instead of skipping pixels.
      function render(from, [x, y, bw, bh], width, height = width, pad = 0, fill) {
        const scale = Math.min((width - 2 * pad) / bw, (height - 2 * pad) / bh)
        let step = canvas(bw, bh)
        step.getContext('2d').drawImage(from, -x, -y)
        while (step.width * 0.5 > bw * scale) {
          const half = canvas(Math.round(step.width / 2), Math.round(step.height / 2))
          half.getContext('2d').drawImage(step, 0, 0, half.width, half.height)
          step = half
        }
        const out = canvas(width, height)
        const o = out.getContext('2d')
        o.imageSmoothingQuality = 'high'
        if (fill) {
          o.fillStyle = fill
          o.fillRect(0, 0, width, height)
        }
        const [ow, oh] = [bw * scale, bh * scale]
        o.drawImage(step, (width - ow) / 2, (height - oh) / 2, ow, oh)
        return out
      }
      const full = [0, 248, 1206, 1328]
      const small = [285, 957, 636, 498]
      const png = (c) => c.toDataURL('image/png').split(',')[1]
      return {
        'crest.webp': render(crest, full, 145, 160).toDataURL('image/webp', 0.9).split(',')[1],
        'favicon-16.png': png(render(shield, small, 16)),
        'favicon-32.png': png(render(crest, full, 32)),
        'favicon-48.png': png(render(crest, full, 48)),
        'apple-touch-icon.png': png(render(crest, full, 180, 180, 12, '#faf9f6')),
        // For inspection only. This one is never written to public/.
        shield: png(render(shield, small, 636, 498)),
      }
    },
    (await readFile(source)).toString('base64'),
  )
  const { shield, ...published } = images
  for (const [name, data] of Object.entries(published))
    await writeFile('public/' + name, Buffer.from(data, 'base64'))
  if (process.argv[3]) await writeFile(process.argv[3], Buffer.from(shield, 'base64'))
} finally {
  await browser.close()
}
