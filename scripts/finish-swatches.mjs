// Picture each finish on the site's own ring: the same close-up of the bezel lettering and shoulder.
// Run on a production build or the local dev server once it is available.
// Order must match finishTiles in src/FinishTiles.tsx.
import { chromium } from 'playwright'
import { readFile, writeFile } from 'node:fs/promises'
const finishes = [
  ['yellow', 'dark'],
  ['yellow', 'medium'],
  ['yellow', 'natural'],
  ['yellow', 'brilliant'],
  ['white', 'dark'],
  ['white', 'natural'],
]
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const images = []
  for (const [metal, finish] of finishes) {
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    const base = process.env.BASE_URL ?? 'http://127.0.0.1:5175/'
    await page.goto(base + `#v2/gold/large/14/${metal}/${finish}/onyx/smooth/closed/smooth/catalog`)
    await page.locator('.thumbs img').last().waitFor()
    const result = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download ring image' }).click()
    images.push((await readFile(await (await result).path())).toString('base64'))
    await page.close()
  }
  const page = await browser.newPage()
  const atlas = await page.evaluate(async (images) => {
    // Two columns by three rows of 300 x 105 pictures.
    const [w, h] = [300, 105]
    const crop = { x: 290, y: 474, width: 800 }
    const c = Object.assign(document.createElement('canvas'), { width: 2 * w, height: 3 * h })
    const x = c.getContext('2d')
    x.imageSmoothingQuality = 'high'
    x.fillStyle = '#efece5'
    x.fillRect(0, 0, c.width, c.height)
    for (const [i, raw] of images.entries()) {
      const img = new Image()
      img.src = 'data:image/png;base64,' + raw
      await img.decode()
      const at = [(i % 2) * w, Math.floor(i / 2) * h]
      x.drawImage(img, crop.x, crop.y, crop.width, (crop.width * h) / w, ...at, w, h)
    }
    return c.toDataURL('image/webp', 0.7).split(',')[1]
  }, images)
  await writeFile('src/finish-swatches.webp', Buffer.from(atlas, 'base64'))
  if (process.argv[2]) await writeFile(process.argv[2], Buffer.from(images[0], 'base64'))
} finally {
  await browser.close()
}
