// Render the actual default design with the viewer's Studio lighting.
// Run on a production build or the local dev server once it is available.
import { chromium } from 'playwright'
import { readFile, writeFile } from 'node:fs/promises'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  await page.goto(process.env.BASE_URL ?? 'http://127.0.0.1:5175/')
  await page.locator('.thumbs img').last().waitFor()
  const result = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download ring image' }).click()
  const bytes = await readFile(await (await result).path())
  const poster = await page.evaluate(async (raw) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + raw
    await img.decode()
    const c = document.createElement('canvas')
    c.width = c.height = 640
    const ctx = c.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/webp', 0.86).split(',')[1]
  }, bytes.toString('base64'))
  await writeFile('src/starting-ring.webp', Buffer.from(poster, 'base64'))
} finally {
  await browser.close()
}
