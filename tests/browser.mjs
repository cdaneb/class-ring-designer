// Start the app first, then run: BASE_URL=http://127.0.0.1:5175/ node tests/browser.mjs
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = new URL(process.env.BASE_URL || 'http://127.0.0.1:5175/')
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const errors = []

function monitor(page) {
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
}
function button(page, name) {
  return page.getByRole('button', { name, exact: typeof name === 'string' })
}
async function checkPrice(page, amount) {
  const total = button(page, 'View price breakdown').locator('strong')
  await total.waitFor()
  assert.equal(await total.textContent(), amount)
}
async function pick(page, id) {
  await page.locator('.stone-controls .browse').click()
  await page.locator('[data-stone="' + id + '"]').click()
  await page.locator('.done').click()
}
async function checkWidth(page) {
  const overflow = await page.evaluate(() => {
    const elements = [
      document.documentElement,
      ...document.querySelectorAll('.config,nav,.thumbs,.options'),
    ]
    return elements
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => el.className || el.tagName)
  })
  assert.deepEqual(overflow, [], 'Content must fit horizontally')
}

// Analyze the real viewer export rather than the CSS background. Count opaque
// pixels to distinguish a zoom operation from a color or lighting change.
async function ringPixels(page) {
  const pending = page.waitForEvent('download')
  await button(page, 'Download ring image').click()
  const file = await pending
  const bytes = []
  for await (const chunk of await file.createReadStream()) bytes.push(chunk)
  const payload = Buffer.concat(bytes).toString('base64')
  return page.evaluate(async (data) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + data
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const pixels = ctx.getImageData(0, 0, img.width, img.height).data
    let covered = 0
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] > 250) covered++
    }
    return covered
  }, payload)
}

try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 800 },
    reducedMotion: 'reduce',
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  monitor(page)
  await page.goto(url.href)
  await checkPrice(page, '$3,490')
  await page.locator('.thumbs img').nth(5).waitFor()
  await checkWidth(page)
  const canvas = page.locator('canvas')
  const normal = await ringPixels(page)
  assert.ok(normal > 10000, 'Ring is missing from the exported image')
  await canvas.press('=')
  assert.ok((await ringPixels(page)) > normal * 1.1, 'Keyboard zoom must enlarge the ring')
  await canvas.press('-')
  assert.ok(Math.abs((await ringPixels(page)) - normal) < normal * 0.01)
  await canvas.press('ArrowLeft')
  assert.equal(await button(page, 'Overview').getAttribute('aria-pressed'), 'false')
  await button(page, 'Top').click()
  assert.equal(await button(page, 'Top').getAttribute('aria-pressed'), 'true')
  await button(page, 'Full screen').click()
  await button(page, 'Exit full screen').waitFor()
  await page.keyboard.press('Escape')
  await button(page, 'Full screen').waitFor()
  const light = page.getByRole('combobox', { name: 'Lighting' })
  await light.selectOption('Warm')
  assert.equal(await light.inputValue(), 'Warm')
  await button(page, 'Reset').click()
  assert.equal(await light.inputValue(), 'Studio')
  console.log('Viewer, PNG export, keyboard, camera and lighting passed')

  const finish = page.getByRole('combobox', { name: 'Finish' })
  await button(page, '18K').click()
  await checkPrice(page, '$4,495')
  await finish.selectOption('brilliant')
  await checkPrice(page, '$4,545')
  await button(page, /^White gold/).click()
  await checkPrice(page, '$4,555')
  assert.equal(await finish.inputValue(), 'dark')
  for (const value of ['medium', 'brilliant']) {
    assert.ok(await finish.locator('option[value="' + value + '"]').isDisabled())
  }
  await button(page, 'Reset').click()
  await pick(page, 'amethyst-light')
  await checkPrice(page, '$3,150')
  await page.locator('.construction summary').click()
  assert.ok(await button(page, 'Closed').isDisabled())
  assert.equal(await button(page, 'Open').getAttribute('aria-pressed'), 'true')
  await button(page, /^Dark /).click()
  await checkPrice(page, '$3,500')
  await button(page, /^Light /).click()
  await button(page, /^White gold/).click()
  await finish.selectOption('natural')
  await button(page, /^Sculptured/).click()
  await checkPrice(page, '$3,310')
  await button(page, 'View price breakdown').click()
  const dialog = page.getByRole('dialog')
  for (const part of ['$3,110', '$60', '$45', '$40', '$55', '$3,310']) {
    assert.ok((await dialog.textContent()).includes(part), 'Missing line item ' + part)
  }
  await button(dialog, 'Close').click()
  console.log('Selection constraints, pricing and itemized estimate passed')

  await button(page, 'Save design').click()
  const name = dialog.getByRole('textbox')
  await name.fill('  ')
  assert.ok(await button(dialog, 'Save design').isDisabled())
  await name.fill('Private test ring')
  await button(dialog, 'Save design').click()
  await dialog.waitFor({ state: 'hidden' })
  await button(page, 'Reset').click()
  await page.reload()
  await checkPrice(page, '$3,490')
  await button(page, /^My designs/).click()
  await button(dialog, /^Private test ring/).click()
  await checkPrice(page, '$3,310')
  await button(page, 'Share').click()
  const link = await dialog.getByRole('textbox').inputValue()
  assert.equal(
    link,
    new URL('#v2/gold/large/14/white/natural/amethyst-light/faceted/open/sculptured/catalog', url).href,
  )
  await button(dialog, 'Copy link').click()
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), link)
  await button(page, /^My designs/).click()
  page.once('dialog', (prompt) => prompt.accept())
  await button(dialog, /^Delete Private/).click()
  await dialog.getByText(/Save a ring/).waitFor()
  await button(dialog, 'Close').click()
  await button(page, 'Reset').click()
  await pick(page, 'sim-ruby')
  assert.equal(await page.locator('.cut-grid button').count(), 6)
  await checkPrice(page, '$3,490')
  await button(page, /^Diamond Sunburst/).click()
  await checkPrice(page, '$3,552')
  await button(page, 'Undo design change').click()
  await checkPrice(page, '$3,490')
  await button(page, 'Redo design change').click()
  await checkPrice(page, '$3,552')
  await pick(page, 'sim-black-spinel')
  assert.equal(await page.locator('.cut-grid button').count(), 3)
  await checkPrice(page, '$3,552')
  await pick(page, 'ruby')
  await checkPrice(page, '$3,110')
  await page.locator('.price .notice').waitFor()
  await page.locator('.supply summary').click()
  await page.getByLabel(/Cadet-supplied/).check()
  await checkPrice(page, '$3,260')
  await page.getByLabel('Ring style size').selectOption('miniature')
  await checkPrice(page, '$4,573')
  await page.getByLabel('Ring family').selectOption('battle')
  await pick(page, 'granite-composite')
  await checkPrice(page, '$240')
  await button(page, 'Reset').click()
  console.log('Stone picker, cuts, supplied stones, alternate sizes and Battle ring passed')
  await page.getByText('Special setting', { exact: false }).first().click()
  await button(page, 'Crown').click()
  await checkPrice(page, '$4,242')
  await pick(page, 'sim-ruby')
  await checkPrice(page, '$4,242')
  await button(page, 'Royal').click()
  await page.getByLabel('Inset stone').selectOption('cz')
  await checkPrice(page, '$3,691')
  await page.getByText('Base dividers', { exact: false }).first().click()
  await page.getByLabel('Matched pair').selectOption('diamond')
  await checkPrice(page, '$3,959')
  await button(page, 'Gold inlay').click()
  await page.getByLabel('Initials').fill('wpx')
  await checkPrice(page, '$3,798')
  assert.ok(!page.url().includes('WPX'))
  await button(page, 'Share').click()
  assert.ok(!(await dialog.getByLabel('Design link').inputValue()).includes('WPX'))
  await dialog.getByLabel(/Include my initials/).check()
  assert.ok((await dialog.getByLabel('Design link').inputValue()).includes('WPX'))
  await button(dialog, 'Close').click()
  await button(page, 'Save design').click()
  await name.fill('Inlay test')
  await button(dialog, 'Save design').click()
  await dialog.waitFor({ state: 'hidden' })
  await button(page, 'Reset').click()
  await button(page, /^My designs/).click()
  await button(dialog, /^Inlay test/).click()
  assert.equal(await page.getByLabel('Initials').inputValue(), 'WPX')
  await button(page, 'Reset').click()
  await button(page, 'Cluster').click()
  await checkPrice(page, '$5,269')
  await page.getByLabel('Surround').selectOption('cz')
  await page.getByLabel('Cluster center').selectOption('star-sapphire')
  await checkPrice(page, '$4,939')
  await page.reload()
  await checkPrice(page, '$4,939')
  await page.getByLabel('Ring style size').selectOption('miniature')
  await checkPrice(page, '$1,982')
  await checkWidth(page)
  console.log('Settings, paired dividers, inlay privacy, cluster sizing and pricing passed')
  await button(page, 'Reset').click()
  await button(page, 'Metal top').click()
  await checkPrice(page, '$3,970')
  await page.locator('.price .notice').waitFor()
  await page.getByLabel('Panel color').selectOption('white')
  await checkPrice(page, '$3,991')
  await button(page, /^Domed gold/).click()
  await checkPrice(page, '$3,837')
  await page.getByLabel('Engraving').selectOption('english')
  await page.getByLabel('Initials').fill('ABC')
  await checkPrice(page, '$3,942')
  assert.ok(!page.url().includes('ABC'))
  await page.reload()
  await checkPrice(page, '$3,942')
  // The link restores the price first. Private initials follow from the stored draft.
  await page.waitForFunction(() =>
    [...document.querySelectorAll('input')].some((i) => i.value === 'ABC'),
  )
  assert.equal(await page.getByLabel('Initials').inputValue(), 'ABC')
  assert.ok(!page.url().includes('ABC'))
  console.log('Metal panels, per-letter charges and private link totals passed')
  await page.close()
  console.log('Save, reload, reopen, share, clipboard and deletion passed')

  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  monitor(mobile)
  await mobile.goto(link)
  await checkPrice(mobile, '$3,310')
  await mobile.locator('.thumbs img').nth(5).waitFor()
  await checkWidth(mobile)
  await button(mobile, 'My designs').tap()
  await mobile
    .getByRole('dialog')
    .getByText(/Save a ring/)
    .waitFor()
  await button(mobile, 'Close').tap()
  await pick(mobile, 'onyx')
  await checkPrice(mobile, '$3,270')
  await mobile.locator('.construction summary').tap()
  await button(mobile, 'Closed').tap()
  await checkPrice(mobile, '$3,650')
  await mobile.setViewportSize({ width: 320, height: 568 })
  await checkWidth(mobile)
  await button(mobile, 'Reset').tap()
  await checkPrice(mobile, '$3,490')
  await button(mobile, 'Cluster').tap()
  await checkWidth(mobile)
  await button(mobile, 'Metal top').tap()
  await checkWidth(mobile)
  await button(mobile, 'Reset').tap()
  await mobile.goto(new URL('#v1/18/white/brilliant/amethyst/dark/closed/smooth', url).href)
  await mobile
    .getByRole('status')
    .getByText(/invalid/)
    .waitFor()
  await checkPrice(mobile, '$3,490')
  console.log('Narrow layout, touch, shared link, private library and invalid link passed')
  assert.deepEqual(errors, [], 'Unexpected browser errors')
} finally {
  await browser.close()
}
