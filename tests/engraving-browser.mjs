// End-to-end checks against the built site. Generate throwaway art in this
// browser profile, so no real user images, names or contacts enter tests.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { choose, openStep } from './steps.mjs'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const url = new URL(process.env.BASE_URL ?? 'http://127.0.0.1:5175/')
const errors = []
const create = async (mobile = false) => {
  const p = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 856 },
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: 'reduce',
  })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url()) && (new URL(r.url()).origin !== url.origin || r.method() !== 'GET'))
      errors.push('Unexpected network request')
  })
  return p
}
const btn = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' })
const amount = async (p, v, quote = false) => {
  await p.locator('.price strong').waitFor()
  assert.equal(await p.locator('.price strong').innerText(), v)
  assert.equal(await p.locator('.price .notice').isVisible(), quote)
}
const fit = async (p) =>
  assert.deepEqual(
    await p.evaluate(() =>
      [...document.querySelectorAll('html,header,.options,.config,.total,nav,dialog')]
        .filter((e) => e.scrollWidth > e.clientWidth + 1)
        .map((e) => e.className || e.tagName),
    ),
    [],
  )
async function png(p) {
  const file = await p.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 200
    c.height = 160
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#111'
    ctx.font = 'bold 104px Georgia'
    ctx.fillText('28', 35, 115)
    return c.toDataURL('image/png').split(',')[1]
  })
  return { name: 'temporary.png', mimeType: 'image/png', buffer: Buffer.from(file, 'base64') }
}
try {
  const p = await create()
  const dialog = p.getByRole('dialog')
  const hit = (name) => btn(p, name).click()
  const gift = (k) => p.locator('[data-kind="' + k + '"]').click()
  const list = () => p.locator('.gift-editor .back').click()
  const inlay = p.locator('.inside-controls')
  const toggleInside = async () => {
    await openStep(p, 'Details')
    if (!(await inlay.evaluate((e) => e.open))) await inlay.locator('summary').click()
  }
  const save = async (name) => {
    await hit('Save design')
    await dialog.getByRole('textbox').fill(name)
    // A ring opened from My designs offers Update first.
    const copy = btn(dialog, 'Save as new')
    await ((await copy.count()) ? copy : btn(dialog, 'Save design')).click()
    await dialog.waitFor({ state: 'hidden' })
  }
  const open = async (name) => {
    await hit('My designs')
    await btn(dialog, new RegExp('^' + name)).click()
    await dialog.waitFor({ state: 'hidden' })
  }
  await p.goto(url.href)
  await p.locator('.thumbs img').last().waitFor()
  const image = await png(p)
  await toggleInside()
  await hit('Block')
  assert.equal(await btn(p, 'Inside').getAttribute('aria-pressed'), 'true')
  const line = p.getByLabel('First line', { exact: true })
  await line.fill('PRIVACY 1234567890')
  assert.equal(await line.inputValue(), 'PRIVACY 123456789')
  await amount(p, '$3,490')
  await hit('Script')
  await hit(/^Add second/)
  await p.getByLabel('Second line', { exact: true }).fill('SECOND')
  await amount(p, '$3,490', true)
  assert.ok(!p.url().includes('PRIVACY') && !p.url().includes('SECOND'))
  await save('Two lines')
  p.once('dialog', (d) => d.accept())
  await choose(p, 'Ring', /^Miniature/)
  assert.equal(await line.inputValue(), 'PRIVACY 1234')
  assert.equal(await inlay.locator('input').count(), 1)
  await amount(p, '$1,245', true)
  await hit('Undo design change')
  assert.equal(await p.getByLabel('Second line', { exact: true }).inputValue(), 'SECOND')
  await toggleInside()
  await hit('Facsimile')
  const hand = p.getByLabel('Upload handwriting')
  await hand.setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('invalid') })
  await inlay.getByRole('alert').waitFor()
  await hand.setInputFiles(image)
  await inlay.locator('canvas').waitFor()
  await choose(p, 'Stone', 'Metal top')
  await hit(/^Domed gold/)
  await p.getByLabel('Engraving', { exact: true }).selectOption('custom')
  await p.getByLabel('Upload custom artwork').setInputFiles(image)
  await p.locator('.stone-controls .art-upload canvas').waitFor()
  await amount(p, '$3,837', true)
  await fit(p)
  console.log(
    'Ring engraving, length limits, mini transition, undo, local artwork and file validation passed',
  )
  await hit('Accessories')
  assert.equal(await p.locator('[data-kind]').count(), 11)
  await gift('pendant')
  await amount(p, '$4,355', true)
  await p.getByLabel('Accessory size').selectOption('medium')
  await p.getByLabel('Accessory material').selectOption('white')
  await p.getByLabel('Accessory finish').selectOption('natural')
  await hit('Base only')
  await hit('Increase quantity')
  await p.getByLabel(/Add engraving/).check()
  await p.getByLabel('Accessory engraving', { exact: true }).fill('XYZQ')
  assert.equal(await p.getByLabel('Accessory engraving', { exact: true }).inputValue(), 'XYZ')
  assert.equal(await btn(p, 'Back').getAttribute('aria-pressed'), 'true')
  await amount(p, '$4,915', true)
  await hit('Add to estimate')
  await gift('box')
  await hit('Open lid')
  await hit('Close lid')
  await hit('Add to estimate')
  await gift('frame')
  await p.getByLabel('Preview your photo').setInputFiles(image)
  await p.getByAltText('Frame insert').waitFor()
  await hit('Add to estimate')
  await amount(p, '$5,089', true)
  await hit('View price breakdown')
  const detail = await dialog.innerText()
  for (const expected of [
    'Ring subtotal'.toLowerCase(),
    'accessory subtotal',
    '$1,252',
    'quote required',
    'natural finish',
    '$40',
    '$1,038',
    'p. 15',
  ]) {
    assert.ok(detail.toLowerCase().includes(expected), expected)
  }
  assert.ok(!detail.includes('XYZ'))
  await fit(p)
  await hit('Close')
  await save('Private studio')
  await hit('Share')
  const link = await dialog.getByLabel('Design link').inputValue()
  assert.equal(p.url(), link)
  assert.ok(!/XYZ|data:|base64|Private|temporary|%2B/.test(link))
  await hit('Close')
  await p.reload()
  await amount(p, '$5,089', true)
  await open('Two lines')
  await toggleInside()
  assert.equal(await line.inputValue(), 'PRIVACY 123456789')
  assert.equal(await p.getByLabel('Second line', { exact: true }).inputValue(), 'SECOND')
  await open('Private studio')
  await toggleInside()
  assert.equal(await p.locator('.art-upload canvas').count(), 2)
  await hit('Accessories')
  await btn(p, /^2 × Pendant/).click()
  assert.equal(await p.getByLabel('Accessory engraving', { exact: true }).inputValue(), 'XYZ')
  await p.getByLabel('Accessory engraving', { exact: true }).fill('ABC')
  await hit('Update item')
  await hit('Undo design change')
  await btn(p, /^2 × Pendant/).click()
  assert.equal(await p.getByLabel('Accessory engraving', { exact: true }).inputValue(), 'XYZ')
  await list()
  await btn(p, /^1 × USMA frame/).click()
  await p.getByAltText('Frame insert').waitFor()
  await list()
  await hit(/^Remove Pendant/)
  await amount(p, '$4,011', true)
  await hit('Ring details')
  await hit('Reset')
  await amount(p, '$3,490')
  console.log(
    'Accessory prices, quantities, drafts, editing, upgrades, image saves, sharing and undo passed',
  )
  await hit('Accessories')
  await hit(/^Battle ring/)
  await amount(p, '$3,750')
  await hit(/^Medium/)
  await hit('Add to estimate')
  await hit(/^Miniature ring/)
  await hit('10K')
  await choose(p, 'Stone', 'Metal top')
  await hit(/^Domed gold/)
  await p.getByLabel('Top gold purity').selectOption('18')
  await p.getByLabel('Engraving', { exact: true }).selectOption('english')
  await p.getByLabel('Initials').fill('WPC')
  await openStep(p, 'Details')
  await p.getByLabel('Finger size note').fill('7 left')
  await openStep(p, 'Ring')
  await hit('Increase quantity')
  await amount(p, '$6,235')
  await hit('Add to estimate')
  await amount(p, '$6,235')
  assert.ok(!/WPC|left/.test(p.url()))
  await save('Gift rings')
  await p.reload()
  await amount(p, '$6,235')
  await open('Gift rings')
  await hit('Accessories')
  await hit(/^2 × Miniature Ring/)
  await openStep(p, 'Details')
  assert.equal(await p.getByLabel('Initials').inputValue(), 'WPC')
  assert.equal(await p.getByLabel('Finger size note').inputValue(), '7 left')
  await openStep(p, 'Ring')
  await hit('Decrease quantity')
  await hit('Update item')
  await amount(p, '$4,985')
  await hit('Remove Battle Ring')
  await amount(p, '$4,740')
  await hit('Ring details')
  await openStep(p, 'Ring')
  assert.equal(await btn(p, /^Large/).getAttribute('aria-pressed'), 'true')
  console.log(
    'Additional rings, separate top purity, quantities, private sizing, saves and changes passed',
  )
  await p.close()

  const m = await create(true)
  await m.goto(link)
  await m.locator('.thumbs img').last().waitFor()
  await amount(m, '$5,089', true)
  assert.equal(await m.locator('.art-upload canvas').count(), 0)
  await btn(m, 'Accessories').tap()
  await fit(m)
  await btn(m, /^2 × Pendant/).tap()
  assert.equal(await m.getByLabel('Accessory engraving', { exact: true }).inputValue(), '')
  await btn(m, 'Cluster').tap()
  await fit(m)
  await m.locator('.gift-editor .back').tap()
  await btn(m, /^1 × USMA frame/).tap()
  assert.equal(await m.getByAltText('Frame insert').count(), 0)
  await m.locator('.gift-editor .back').tap()
  await m.setViewportSize({ width: 320, height: 568 })
  await m.locator('[data-kind="cufflinks"]').tap()
  assert.equal(await m.locator('select[aria-label="Accessory stone"] option[value="ruby"]').count(), 0)
  await fit(m)
  await btn(m, 'Base only').tap()
  await btn(m, 'Add to estimate').tap()
  await fit(m)
  await btn(m, 'View price breakdown').tap()
  await fit(m)
  assert.deepEqual(errors, [])
  console.log('Cross-profile redaction, mobile controls, closed backs and narrow estimates passed')
} finally {
  await browser.close()
}
