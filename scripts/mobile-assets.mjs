// Repack the two numerical height fields without changing a single height.
// The WebP CLI is needed only for regenerating these committed derivatives.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  for (const side of ['academy', 'class']) {
    const base = 'src/model/' + side + '-elevation'
    const packed = execFileSync(
      'cwebp',
      ['-quiet', '-lossless', '-m', '6', '-q', '100', base + '.png', '-o', '-'],
      { maxBuffer: 2 * 1024 * 1024 },
    )
    const same = await page.evaluate(
      async ([png, webp]) => {
        const decode = async (src) => {
          const img = new Image()
          img.src = src
          await img.decode()
          const c = document.createElement('canvas')
          c.width = img.width
          c.height = img.height
          const ctx = c.getContext('2d')
          ctx.drawImage(img, 0, 0)
          return ctx.getImageData(0, 0, c.width, c.height)
        }
        const a = await decode(png),
          b = await decode(webp)
        return a.width === b.width && a.height === b.height && a.data.every((v, i) => v === b.data[i])
      },
      [
        'data:image/png;base64,' + readFileSync(base + '.png').toString('base64'),
        'data:image/webp;base64,' + packed.toString('base64'),
      ],
    )
    assert.ok(same, side + ' height field changed')
    writeFileSync(base + '.webp', packed)
    console.log(side + ' elevation verified pixel for pixel, ' + packed.length + ' bytes')
  }
} finally {
  await browser.close()
}
