// Render the actual default design with the viewer's Studio lighting.
// Pass "preview" to render only the 1200 x 630 image that messaging apps show for links.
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
  const raw = bytes.toString('base64')
  const preview = await page.evaluate(async (raw) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + raw
    await img.decode()
    const c = document.createElement('canvas')
    c.width = 1200
    c.height = 630
    const ctx = c.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    const glow = ctx.createRadialGradient(850, 280, 30, 850, 300, 900)
    glow.addColorStop(0, '#fcfbf8')
    glow.addColorStop(1, '#e7e4dc')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(img, 530, -25, 680, 680)
    await document.fonts.load('600 84px "Cormorant Garamond"')
    ctx.fillStyle = '#202521'
    ctx.font = '600 84px "Cormorant Garamond"'
    ctx.fillText('West Point', 70, 265)
    ctx.font = '600 50px "Cormorant Garamond"'
    ctx.fillText('Class of 2028 Ring Studio', 70, 335)
    ctx.fillStyle = '#646760'
    ctx.font = '500 25px "Manrope Variable"'
    ctx.fillText('Independent preview and price estimate', 72, 400)
    return c.toDataURL('image/jpeg', 0.84).split(',')[1]
  }, raw)
  await writeFile('public/preview.jpg', Buffer.from(preview, 'base64'))
  if (process.argv[2] !== 'preview') {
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
    }, raw)
    await writeFile('src/starting-ring.webp', Buffer.from(poster, 'base64'))
  }
} finally {
  await browser.close()
}
