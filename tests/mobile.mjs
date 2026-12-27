// Run against the production build on a local preview server.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium, webkit } from 'playwright'
import { openStep } from './steps.mjs'

const url = process.env.BASE_URL ?? 'http://127.0.0.1:4175/'
const portrait = { width: 390, height: 844 }
const mobile = {
  viewport: portrait,
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
  reducedMotion: 'reduce',
}
const button = (p, name) => p.getByRole('button', { name, exact: true })
const tap = (p, name) => button(p, name).tap()
const price = async (p, cost) => assert.equal(await p.locator('.price strong').innerText(), cost)
const nextFrame = (p) =>
  p.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
async function fit(p) {
  await nextFrame(p)
  const broken = await p.evaluate(() => {
    const problems = []
    if (document.documentElement.scrollHeight > innerHeight + 1) problems.push('page too tall')
    for (const item of document.querySelectorAll(
      'html,header,main,aside,.config,.thumbs,.options,.stone-scroll,.total,dialog[open]',
    )) {
      if (item.scrollWidth > item.clientWidth + 1)
        problems.push((item.className || item.tagName) + ' too wide')
    }
    const controls = document.querySelector('dialog[open]')
      ? 'dialog .icon-btn'
      : 'header button,.studio button,.total button,.picker-head button'
    for (const el of document.querySelectorAll(controls)) {
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) continue
      const name = el.getAttribute('aria-label') || el.innerText
      if (r.x < -1 || r.y < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1)
        problems.push(name + ' offscreen')
      if (!el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
        problems.push(name + ' covered')
    }
    return problems
  })
  assert.deepEqual(broken, [], JSON.stringify(p.viewportSize()) + ' ' + broken.join(', '))
}

// Use Chromium's multi-contact input dispatch. The viewer receives normal
// pointer events, including the capture/release sequence on the canvas.
async function gestures(p) {
  const canvas = p.locator('.stage canvas')
  const box = await canvas.boundingBox()
  const cdp = await p.context().newCDPSession(p)
  const send = (type, ...points) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({
        id,
        x: box.x + box.width / 2 + x,
        y: box.y + box.height / 2 + y,
      })),
    })
  await canvas.evaluate((c) => {
    window.duringGesture = []
    new MutationObserver(() => window.duringGesture.push(c.width)).observe(c, {
      attributes: true,
      attributeFilter: ['width'],
    })
  })
  const before = await canvas.screenshot()
  await send('touchStart', [-44, 0], [44, 0])
  await send('touchMove', [-76, 0], [76, 0])
  await send('touchEnd')
  await p.waitForFunction(
    () =>
      window.duringGesture.includes(innerWidth) &&
      document.querySelector('.stage canvas').width === 2 * innerWidth,
  )
  assert.equal(await p.evaluate(() => visualViewport.scale), 1)
  assert.ok(!before.equals(await canvas.screenshot()), 'pinch should zoom the model')
  await send('touchStart', [0, 0])
  await send('touchMove', [40, 10])
  await send('touchCancel')
  await p.locator('.thumbs button[aria-pressed="true"]').waitFor({ state: 'detached' })
  await tap(p, 'Reset view')
  await tap(p, 'Full screen')
  await nextFrame(p)
  assert.ok((await canvas.boundingBox()).height > box.height * 2)
  await tap(p, 'Exit full screen')
  await cdp.detach()
  console.log('Pinch, orbit, cancelled touch, full screen and restored pixel density passed')
}

// Simulate an occluding keyboard as a visualViewport change, independently
// of the layout viewport, as the engines do not show a hardware keyboard.
async function keyboard(p, input, value) {
  await input.tap()
  await p.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { value: innerHeight - 320, configurable: true })
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await p.locator('html.keyboard').waitFor({ state: 'attached' })
  await nextFrame(p)
  assert.ok(
    await input.evaluate((input) => {
      const r = input.getBoundingClientRect()
      return (
        r.top >= 0 &&
        r.bottom <= visualViewport.height + 1 &&
        parseFloat(getComputedStyle(input).fontSize) >= 16
      )
    }),
  )
  if (value) {
    await input.fill(value)
    await nextFrame(p)
    assert.ok(await p.locator('.stage canvas').evaluate((c) => c.width > 100 && c.height > 100))
  }
  await p.evaluate(() => {
    delete visualViewport.height
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await input.blur()
  await p.locator('html.keyboard').waitFor({ state: 'detached' })
}
async function recover(p) {
  await p.locator('.stage canvas').evaluate((canvas) => {
    window.loss = canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
    window.loss.loseContext()
  })
  await p.getByText(/3D paused/).waitFor()
  await price(p, '$3,150')
  await p.evaluate(() => window.loss.restoreContext())
  await p.locator('.preview-error').waitFor({ state: 'detached' })
  await tap(p, 'Academy')
  await nextFrame(p)
  assert.equal(await button(p, 'Academy').getAttribute('aria-pressed'), 'true')
  console.log('Context loss and automatic recovery passed')
}
async function fallback(browser) {
  const p = await browser.newPage(mobile)
  await p.addInitScript(() => {
    // Include the no-worker path for hosts with restrictive script policies.
    window.Worker = undefined
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' && !window.retryEnabled ? null : original.call(this, type, ...args)
    }
  })
  await p.goto(url)
  await button(p, 'Retry 3D').waitFor()
  await tap(p, '18K')
  const estimate = await p.locator('.price strong').innerText()
  assert.notEqual(estimate, '$3,490')
  await tap(p, 'Save design')
  const dialog = p.getByRole('dialog')
  await dialog.getByRole('textbox').fill('Offline graphics')
  await tap(dialog, 'Save design')
  await dialog.waitFor({ state: 'hidden' })
  await p.evaluate(() => {
    window.retryEnabled = true
  })
  await tap(p, 'Retry 3D')
  await p.locator('.thumbs img').last().waitFor()
  await price(p, estimate)
  await tap(p, 'My designs')
  await dialog.getByText('Offline graphics', { exact: false }).waitFor()
  await p.close()
  console.log('Pricing, local save and 3D retry without workers passed')
}

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { args: ['--enable-unsafe-swiftshader'] } : undefined,
  )
  try {
    const p = await browser.newPage(mobile)
    p.setDefaultTimeout(20000)
    const errors = []
    p.on('pageerror', (err) => errors.push(err.message))
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'share', {
        value: async (data) => {
          window.deviceShare = data
        },
      })
    })
    async function shot(file) {
      if (engine !== chromium || !process.env.SCREENSHOT_DIR) return
      await nextFrame(p)
      await p.screenshot({ path: join(process.env.SCREENSHOT_DIR, file + '.png') })
    }
    await p.goto(url)
    await p.locator('.thumbs img').last().waitFor()
    await price(p, '$3,490')
    await fit(p)
    await shot('Mobile-Studio')
    if (engine === chromium) await gestures(p)
    await openStep(p, 'Stone')
    await p.locator('.stone-controls .browse').tap()
    const picker = p.getByRole('searchbox')
    await keyboard(p, picker)
    await picker.fill('ame')
    await p.locator('[data-stone="amethyst-light"]').tap()
    await price(p, '$3,150')
    await tap(p, 'Undo design change')
    await price(p, '$3,490')
    await tap(p, 'Redo design change')
    await price(p, '$3,150')
    await picker.fill('')
    await picker.blur()
    await p.locator('[role="status"]:not(:empty)').waitFor({ state: 'detached' })
    for (const [width, height] of [
      [390, 844],
      [375, 667],
      [320, 568],
      [320, 448],
      [480, 320],
      [568, 265],
      [667, 375],
      [844, 390],
      [932, 430],
      [768, 1024],
    ]) {
      await p.setViewportSize({ width, height })
      await fit(p)
      assert.ok(
        (await p.locator('.stone-scroll').boundingBox()).height >= (width === 375 ? 180 : 94),
        'stone results at ' + width,
      )
      if (width === 390) await shot('Mobile-Stones')
      if (width === 844) await shot('Mobile-Landscape')
      if (width === 568) await shot('Mobile-Compact')
    }
    // Approximate a landscape viewport with a cutout and bottom gesture area.
    await p.setViewportSize({ width: 844, height: 316 })
    const safe = await p.addStyleTag({ content: ':root{--left:47px;--right:47px;--bottom:21px}' })
    await fit(p)
    assert.ok((await button(p, 'Save design').boundingBox()).x < 844 - 47 - 100)
    await safe.evaluate((el) => el.remove())
    await tap(p, 'Done')
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [667, 375],
      [844, 390],
      [375, 667],
    ]) {
      await p.setViewportSize({ width, height })
      await fit(p)
    }
    await p.setViewportSize(portrait)
    if (engine === chromium) await recover(p)
    await openStep(p, 'Details')
    await p.locator('.inside-controls summary').tap()
    await tap(p, 'Script')
    await keyboard(p, p.getByLabel('First line', { exact: true }), 'PRIVATE TEXT')
    await tap(p, 'Share')
    await fit(p)
    const link = await p.getByLabel('Design link').inputValue()
    assert.ok(!decodeURIComponent(link).includes('PRIVATE'))
    await tap(p, 'Share via device')
    assert.equal(await p.evaluate(() => window.deviceShare.url), link)
    await tap(p, 'Save design')
    const dialog = p.getByRole('dialog')
    await keyboard(p, dialog.getByRole('textbox'))
    await dialog.getByRole('textbox').fill('Mobile test')
    await tap(dialog, 'Save design')
    await dialog.waitFor({ state: 'hidden' })
    await tap(p, 'Accessories')
    await p.locator('[data-kind="pendant"]').tap()
    await fit(p)
    await p.setViewportSize({ width: 568, height: 320 })
    await fit(p)
    await tap(p, 'View price breakdown')
    await fit(p)
    await tap(dialog, 'Close')
    assert.deepEqual(errors, [])
    console.log(
      engine.name() +
        ' portrait, landscape, small screens, keyboard layouts, pricing, private sharing and gifts passed',
    )
    await p.close()
    if (engine === chromium) await fallback(browser)
  } finally {
    await browser.close()
  }
}
