// Run against the production build on a local preview server. Each check uses
// its own browser context, so stored drafts never leak between checks.
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { estimate, initial, normalize, serialize, startRing } from '../src/catalog.ts'
import { giftKinds, makeGift } from '../src/gifts.ts'
import { browse, choose, openStep } from './steps.mjs'

const url = process.env.BASE_URL ?? 'http://127.0.0.1:4175/'
const only = process.env.ONLY
// Safari handles history and storage differently, so run ENGINE=webkit as well.
const browser =
  process.env.ENGINE === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' })
const link18 = '#v2/gold/large/18/yellow/dark/onyx/smooth/closed/smooth/catalog'
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }

async function price(p, amount) {
  await p.locator('.price strong').getByText(amount, { exact: true }).waitFor()
}
async function openInside(p) {
  await openStep(p, 'Details')
  if (!(await p.locator('.inside-controls').evaluate((e) => e.open)))
    await p.locator('.inside-controls summary').click()
}
const line = (p) => p.getByLabel('First line', { exact: true })
const note = (p) => p.getByLabel('Finger size note')
async function writePrivate(p) {
  await openInside(p)
  await button(p, 'Block').click()
  await line(p).fill('TEST LINE')
  await openStep(p, 'Details')
  await note(p).fill('9 left')
}
async function checkPrivate(p) {
  await openStep(p, 'Details')
  await p.waitForFunction(
    () => document.querySelector('[aria-label="Finger size note"]').value === '9 left',
  )
  await openInside(p)
  assert.equal(await line(p).inputValue(), 'TEST LINE')
  assert.ok(!/TEST|9%20left|9 left/.test(p.url()), 'Private text must stay out of the URL')
}
const dialog = (p) => p.getByRole('dialog')
async function save(p, name, action = 'Save design') {
  await button(p, 'Save design').click()
  if (name) await dialog(p).getByRole('textbox').fill(name)
  await button(dialog(p), action).click()
  await dialog(p).waitFor({ state: 'detached' })
}
async function rows(p, names) {
  await button(p, 'My designs').click()
  await p.waitForFunction((n) => document.querySelectorAll('.saved').length === n, names.length)
  assert.deepEqual(await p.locator('.saved .open strong').allInnerTexts(), names)
}
const stored = (p) => p.waitForTimeout(600)

// Text below 12 px, labels wider than their control and sideways scrolling.
async function readable(p, state) {
  await p.waitForTimeout(150)
  const problems = await p.evaluate(() => {
    const found = []
    const root = document.querySelector('dialog') ?? document
    for (const e of root.querySelectorAll('*')) {
      const text = [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim())
      if (!text.length || !e.checkVisibility({ visibilityProperty: true })) continue
      const label = text[0].data.trim().slice(0, 30)
      const style = getComputedStyle(e)
      if (parseFloat(style.fontSize) < 11.99) found.push(style.fontSize + ' ' + label)
      const control = e.closest('button, summary, th, [role=tab]')
      if (!control || e.closest('select, .sr')) continue
      const range = document.createRange()
      range.selectNodeContents(e)
      const [t, c] = [range.getBoundingClientRect(), control.getBoundingClientRect()]
      if (t.width && (t.left < c.left - 1 || t.right > c.right + 1 || t.bottom > c.bottom + 1))
        found.push('cut off: ' + label)
    }
    const wide = document.querySelector('dialog') ?? document.documentElement
    if (wide.scrollWidth > wide.clientWidth + 1) found.push('page scrolls sideways')
    const panel = document.querySelector('.config')
    if (panel && panel.scrollWidth > panel.clientWidth + 1) found.push('panel scrolls sideways')
    return [...new Set(found)]
  })
  return problems.map((problem) => state + ': ' + problem)
}
const screens = [
  [320, 568],
  [390, 844],
  [844, 390],
  [1440, 900],
]
const readableChecks = Object.fromEntries(
  screens.map(([width, height]) => [
    'text is readable on every screen at ' + width,
    async (p) => {
      await p.setViewportSize({ width, height })
      const found = []
      const check = async (state) => found.push(...(await readable(p, state)))
      const close = async () => {
        await button(dialog(p), 'Close').click()
        await dialog(p).waitFor({ state: 'detached' })
      }
      await p.goto(url)
      await check('ring')
      await openInside(p)
      await check('details')
      await openStep(p, 'Review')
      await check('review')
      await openStep(p, 'Stone')
      for (const label of ['Special setting', 'Base dividers', 'Using your own stone'])
        await p.locator('.config summary', { hasText: label }).click()
      await check('stone')
      for (const top of ['Cluster', 'Metal top', 'Single stone']) {
        await choose(p, 'Stone', top)
        await check(top)
      }
      await browse(p)
      await check('stones')
      await p.locator('.done').click()
      await button(p, 'Accessories').click()
      await check('accessories')
      await button(p, /^Pendant with chain/).click()
      await check('accessory')
      await button(p, 'Add to estimate').click()
      await check('accessories in the estimate')
      await p.locator('aside button.back').click()
      await openStep(p, 'Review')
      for (const [open, state] of [
        ['Catalog guide', 'guide'],
        ['Order summary', 'summary'],
        ['View price breakdown', 'price'],
        ['Share', 'share'],
      ]) {
        await button(p, open).click()
        await check(state)
        await close()
      }
      await save(p, 'A ring with quite a long name')
      await check('main with a saved design')
      await button(p, 'My designs').click()
      await check('library')
      await dialog(p).getByLabel('Compare A ring').check()
      await button(dialog(p), 'Compare 2').click()
      await check('compare')
      assert.deepEqual(found, [])
    },
  ]),
)
// How far each step's first control starts below the top of the panel, and the step's length.
const layout = (p) =>
  p.evaluate(() => {
    const panel = document.querySelector('.config')
    const open = panel.querySelector('[role=tabpanel]:not([hidden])')
    const control = [...open.querySelectorAll('button, summary, select, input')].find(
      (e) => e.getBoundingClientRect().height,
    )
    const from = panel.getBoundingClientRect().top
    return { first: control.getBoundingClientRect().top - from, tall: panel.scrollHeight }
  })
const stepNames = ['Ring', 'Stone', 'Details', 'Review']
const checks = {
  async 'steps show one group at a time'(p) {
    await p.goto(url)
    const tabs = p.getByRole('tablist', { name: 'Ring options' }).getByRole('tab')
    assert.deepEqual(await tabs.allInnerTexts(), stepNames)
    const open = async (name) => {
      assert.equal(await p.locator('[role=tab][aria-selected=true]').innerText(), name)
      const panel = p.getByRole('tabpanel', { name })
      await panel.waitFor()
      assert.equal(await p.getByRole('tabpanel').count(), 1)
      const tab = p.getByRole('tab', { name })
      assert.equal(await tab.getAttribute('aria-controls'), await panel.getAttribute('id'))
      assert.equal(await p.locator('[role=tab][tabindex="0"]').count(), 1)
    }
    await open('Ring')
    assert.equal(await button(p, 'Browse stones').count(), 0)
    await p.getByRole('tab', { name: 'Ring' }).focus()
    for (const [key, name] of [
      ['ArrowRight', 'Stone'],
      ['End', 'Review'],
      ['ArrowRight', 'Ring'],
      ['ArrowLeft', 'Review'],
      ['Home', 'Ring'],
    ]) {
      await p.keyboard.press(key)
      await open(name)
      assert.equal(await p.evaluate(() => document.activeElement.textContent), name)
    }
    await openStep(p, 'Stone')
    await button(p, 'Browse stones').waitFor()
    assert.equal(await button(p, '18K').count(), 0)
    await openStep(p, 'Details')
    await note(p).waitFor()
    await button(p, /^Sculptured/).waitFor()
  },
  async 'steps keep private work'(p) {
    await p.goto(url)
    await writePrivate(p)
    const art = await p.evaluate(() => {
      const c = Object.assign(document.createElement('canvas'), { width: 200, height: 160 })
      const x = c.getContext('2d')
      x.font = 'bold 104px Georgia'
      x.fillText('28', 35, 115)
      return c.toDataURL('image/png').split(',')[1]
    })
    await choose(p, 'Stone', 'Metal top')
    await button(p, /^Domed gold/).click()
    await p.getByLabel('Engraving', { exact: true }).selectOption('custom')
    await p.getByLabel('Upload custom artwork').setInputFiles({
      name: 'sample.png',
      mimeType: 'image/png',
      buffer: Buffer.from(art, 'base64'),
    })
    const upload = p.locator('.stone-controls .art-upload canvas')
    // Leaving while the upload is processed must not lose it.
    await openStep(p, 'Review')
    for (const name of stepNames) await openStep(p, name)
    await openStep(p, 'Stone')
    await upload.waitFor()
    await checkPrivate(p)
    await choose(p, 'Ring', '18K')
    await openStep(p, 'Details')
    await button(p, 'Undo design change').click()
    await checkPrivate(p)
    await openStep(p, 'Stone')
    await upload.waitFor()
    assert.ok(p.url().includes('/14/') && !/data:|base64|sample/.test(p.url()))
  },
  async 'steps leave Back alone'(p) {
    await p.goto(url)
    await openStep(p, 'Details')
    const before = await p.evaluate(() => history.length)
    for (const name of ['Review', 'Ring', 'Stone']) await openStep(p, name)
    assert.equal(await p.evaluate(() => history.length), before)
    await browse(p)
    await p.goBack()
    await p.locator('.picker').waitFor({ state: 'detached' })
    assert.equal(await p.locator('[role=tab][aria-selected=true]').innerText(), 'Stone')
    await price(p, '$3,490')
  },
  async 'a stone that changes the back says so'(p) {
    await p.goto(url)
    await browse(p)
    await p.locator('[data-stone="amethyst-light"]').click()
    await p
      .getByRole('status')
      .getByText(/requires an open back/)
      .waitFor()
    await p.locator('.done').click()
    await openStep(p, 'Details')
    assert.equal(await button(p, 'Open').getAttribute('aria-pressed'), 'true')
    assert.ok(await button(p, 'Closed').isDisabled())
  },
  async 'extra rings have no Review and return to the step you left'(p) {
    await p.goto(url)
    await openStep(p, 'Details')
    await button(p, 'Accessories').click()
    await button(p, /^Miniature ring/).click()
    const tabs = p.getByRole('tab')
    assert.deepEqual(await tabs.allInnerTexts(), ['Ring', 'Stone', 'Details'])
    assert.equal(await tabs.first().getAttribute('aria-selected'), 'true')
    assert.equal(await p.getByRole('group', { name: 'Ring family' }).count(), 0)
    await openStep(p, 'Stone')
    await p.locator('aside button.back').click()
    await button(p, 'Ring details').click()
    assert.equal(await p.locator('[role=tab][aria-selected=true]').innerText(), 'Details')
    await button(p, 'Reset').click()
    assert.equal(await p.locator('[role=tab][aria-selected=true]').innerText(), 'Ring')
  },
  async 'every step starts near the top and stays short'(p) {
    await p.setViewportSize({ width: 390, height: 844 })
    await p.goto(url)
    for (const name of stepNames) {
      await openStep(p, name)
      const { first, tall } = await layout(p)
      assert.ok(first <= 150, name + ' starts at ' + first)
      assert.ok(tall <= 760, name + ' is ' + tall + ' px')
    }
    // Moving on from a scrolled step starts the next one at its top.
    await openStep(p, 'Stone')
    await p.locator('.config').evaluate((e) => e.scrollTo(0, 400))
    await p.getByRole('tab', { name: 'Ring' }).click()
    assert.equal(await p.locator('.config').evaluate((e) => e.scrollTop), 0)
  },
  async 'nothing shows above the sticky tabs, and they never cover the focused control'(p) {
    for (const [width, height] of [...screens, [390, 700]]) {
      await p.setViewportSize({ width, height })
      await p.goto(url)
      for (const name of ['Ring', 'Stone', 'Review']) {
        await openStep(p, name)
        if (name === 'Stone')
          for (const label of ['Special setting', 'Base dividers'])
            await p.locator('.config summary', { hasText: label }).click()
        // Safari skips buttons when tabbing, so focus each control directly, from the last one up.
        const controls = await p
          .getByRole('tabpanel', { name })
          .locator('button:enabled, summary')
          .filter({ visible: true })
          .all()
        const panel = p.locator('.config')
        await panel.evaluate((e) => e.scrollTo(0, e.scrollHeight))
        const room = await panel.evaluate((e) => e.scrollTop)
        const [tabs, frame] = [await p.locator('.steps').boundingBox(), await panel.boundingBox()]
        if (room > 150) assert.ok(Math.abs(tabs.y - frame.y) <= 1, width + ' gap ' + (tabs.y - frame.y))
        for (const control of controls.reverse()) {
          await control.focus()
          const top = await control.evaluate((e) => e.getBoundingClientRect().top)
          const { y, height: tall } = await p.locator('.steps').boundingBox()
          // A control that is mostly in view stays put, so allow blank padding under the tabs.
          assert.ok(top >= y + tall - 12, width + ' ' + name + ': ' + (await control.innerText()))
        }
      }
    }
  },
  async 'step tabs leave browser shortcuts alone'(p) {
    await p.goto(url)
    await openStep(p, 'Stone')
    const canceled = await p
      .getByRole('tab', { name: 'Stone' })
      .evaluate((tab) =>
        ['altKey', 'metaKey', 'ctrlKey'].map(
          (key) =>
            !tab.dispatchEvent(
              new KeyboardEvent('keydown', {
                key: 'ArrowLeft',
                [key]: true,
                bubbles: true,
                cancelable: true,
              }),
            ),
        ),
      )
    assert.deepEqual(canceled, [false, false, false])
    assert.equal(await p.locator('[role=tab][aria-selected=true]').innerText(), 'Stone')
  },
  async 'a gold Miniature says it is an accessory and shows its size'(p) {
    await p.goto(url)
    await choose(p, 'Ring', /^Miniature/)
    await p.getByText('The gold Miniature is an accessory ring.').waitFor()
    await choose(p, 'Ring', /^Large/)
    await button(p, 'Accessories').click()
    await button(p, /^Miniature ring/).click()
    await p.getByText('Miniature · 7 × 5 mm').waitFor()
    await button(p, 'Catalog guide').click()
    await dialog(p).getByText('401.213.9930').waitFor()
    await p.keyboard.press('Escape')
    await dialog(p).waitFor({ state: 'detached' })
    await button(p, 'Add to estimate').waitFor()
  },
  async 'closing a dialog returns to the button that opened it'(p) {
    await p.goto(url)
    await openStep(p, 'Review')
    for (const name of ['Order summary', 'Catalog guide', 'Compare designs']) {
      await button(p, name).focus()
      await p.keyboard.press('Enter')
      await dialog(p).waitFor()
      await p.keyboard.press('Escape')
      await dialog(p).waitFor({ state: 'detached' })
      assert.equal(await p.evaluate(() => document.activeElement.innerText.trim()), name)
    }
  },
  async 'finishes are pictured and priced'(p) {
    await p.goto(url)
    const tiles = p.getByRole('group', { name: 'Finish' }).getByRole('button')
    const names = ['Dark Antique', 'Medium Antique', 'Natural', 'Brilliant']
    const text = async () => (await tiles.allInnerTexts()).map((t) => t.trim().split(/\n+/))
    const rows = (...notes) => names.map((name, i) => [name, notes[i]])
    assert.deepEqual(await text(), rows('Included', 'Included', '+$45', '+$50'))
    const pictures = await tiles.locator('.finish-picture').evaluateAll((all) =>
      all.map((e) => {
        const s = getComputedStyle(e)
        return s.backgroundImage + s.backgroundPosition
      }),
    )
    assert.equal(new Set(pictures).size, 4)
    // The chosen tile has its own mark, so color is not the only sign.
    const marked = () => tiles.evaluateAll((all) => all.map((e) => !!e.querySelector('.tick')))
    assert.deepEqual(await marked(), [true, false, false, false])
    await tiles.nth(3).focus()
    await p.keyboard.press('Enter')
    assert.equal(await tiles.nth(3).getAttribute('aria-pressed'), 'true')
    assert.deepEqual(await marked(), [false, false, false, true])
    await price(p, '$3,540')
    // Notes state each finish's own price, whichever one is chosen.
    assert.deepEqual(await text(), rows('Included', 'Included', '+$45', '+$50'))
    await choose(p, 'Ring', /^White gold/)
    await price(p, '$3,550')
    assert.deepEqual(await text(), rows('Included', 'Yellow gold only', '+$45', 'Yellow gold only'))
    assert.ok((await tiles.nth(1).isDisabled()) && (await tiles.nth(3).isDisabled()))
  },
  async 'Miniature Natural never shows a price'(p) {
    await p.goto(url)
    await choose(p, 'Ring', /^Miniature/)
    const natural = p.getByRole('group', { name: 'Finish' }).getByRole('button', { name: /^Natural/ })
    assert.match(await natural.innerText(), /Quote required/)
    assert.doesNotMatch(await natural.innerText(), /\$/)
    await natural.click()
    assert.match(await natural.innerText(), /Quote required/)
    await p.locator('.price .notice').waitFor()
  },
  async 'family and size are visible choices'(p) {
    await p.goto(url)
    const family = p.getByRole('group', { name: 'Ring family' })
    const size = p.getByRole('group', { name: 'Size' })
    assert.match(await size.innerText(), /12 × 10 mm[^]*10 × 8 mm[^]*7 × 5 mm/)
    await choose(p, 'Ring', /^White gold/)
    // Pressing the family already chosen changes nothing.
    await family.getByRole('button', { name: /^Class ring/ }).click()
    await price(p, '$3,550')
    await size.getByRole('button', { name: /^Medium/ }).click()
    assert.ok(p.url().includes('/medium/'))
    await family.getByRole('button', { name: /^Battle ring/ }).click()
    await p.getByText('Ultrium has one finish.').waitFor()
    assert.equal(await button(p, '18K').count(), 0)
  },
  async 'Review lists the choices and what is left to ask'(p) {
    await p.goto(url + link18.replace('onyx/smooth/closed', 'ruby/faceted/open'))
    await openStep(p, 'Review')
    const review = p.getByRole('tabpanel', { name: 'Review' })
    const text = await review.innerText()
    assert.match(text, /18K yellow gold/)
    assert.match(text, /Confirm the price: [^]*Ruby/)
    for (const [name, step] of [
      ['Edit ring choices', 'Ring'],
      ['Edit stone choices', 'Stone'],
      ['Edit details', 'Details'],
    ]) {
      await openStep(p, 'Review')
      await button(p, name).click()
      assert.equal(await p.evaluate(() => document.activeElement.textContent), step)
      await p.getByRole('tabpanel', { name: step }).waitFor()
    }
    await choose(p, 'Review', 'Compare designs')
    await dialog(p)
      .getByText(/Save a ring/)
      .waitFor()
  },
  ...readableChecks,
  async '3D view names are readable'(p) {
    const found = []
    for (const [width, height] of screens) {
      await p.setViewportSize({ width, height })
      await p.goto(url)
      await p.locator('.thumbs button').last().waitFor()
      found.push(...(await readable(p, String(width))))
    }
    assert.deepEqual(found, [])
  },
  async 'refresh keeps private text'(p) {
    await p.goto(url)
    await writePrivate(p)
    await stored(p)
    await p.reload()
    await checkPrivate(p)
  },
  async 'opening the site without a link restores the draft'(p) {
    await p.goto(url)
    await writePrivate(p)
    await stored(p)
    await p.goto('about:blank')
    await p.goto(url)
    await checkPrivate(p)
  },
  async 'a quick refresh keeps the last edit'(p) {
    await p.goto(url)
    await writePrivate(p)
    await stored(p)
    await choose(p, 'Ring', '18K')
    await p.waitForTimeout(100)
    await p.reload()
    await price(p, '$4,495')
    await checkPrivate(p)
  },
  async 'a shared link keeps the old draft available'(p) {
    await p.goto(url)
    await writePrivate(p)
    await stored(p)
    await p.goto('about:blank')
    await p.goto(url + link18)
    await price(p, '$4,495')
    const reopen = button(p, 'Reopen your last design')
    await reopen.waitFor()
    await choose(p, 'Ring', '10K')
    await stored(p)
    await p.reload()
    await price(p, '$2,195')
    await reopen.click()
    await price(p, '$3,490')
    await checkPrivate(p)
    // The edited shared ring is now the one set aside.
    await reopen.click()
    await price(p, '$2,195')
  },
  async 'reopening from an untouched link clears the offer, and undo cannot lose the work'(p) {
    await p.goto(url)
    await writePrivate(p)
    await stored(p)
    await p.goto('about:blank')
    await p.goto(url + link18)
    const reopen = button(p, 'Reopen your last design')
    await reopen.click()
    await price(p, '$3,490')
    await reopen.waitFor({ state: 'detached' })
    await button(p, 'Undo design change').click()
    await price(p, '$4,495')
    await stored(p)
    await p.reload()
    await reopen.click()
    await price(p, '$3,490')
    await checkPrivate(p)
  },
  async 'two tabs never overwrite each other'(p, context) {
    await p.goto(url)
    const other = await context.newPage()
    await other.goto(url + link18)
    await writePrivate(p)
    await stored(p)
    await choose(other, 'Ring', '10K')
    await price(other, '$2,195')
    await stored(other)
    await p.reload()
    await checkPrivate(p)
    await other.reload()
    await price(other, '$2,195')
    // Keep alternating. Each tab should still return to its own ring.
    await choose(other, 'Ring', /^White gold/)
    await stored(other)
    await note(p).fill('9 left')
    await choose(p, 'Ring', '18K')
    await stored(p)
    await p.reload()
    await price(p, '$4,495')
    await checkPrivate(p)
    await other.reload()
    await price(other, '$2,255')
  },
  async 'reset in one tab keeps the draft from another'(p, context) {
    await p.goto(url)
    const other = await context.newPage()
    await other.goto(url + link18)
    await choose(other, 'Ring', '10K')
    await stored(other)
    await writePrivate(p)
    await stored(p)
    await button(other, 'Reset').click()
    await stored(other)
    await p.reload()
    await checkPrivate(p)
  },
  async 'opening a saved design keeps unsaved work'(p) {
    await p.goto(url + link18)
    await button(p, 'Save design').click()
    await p.getByRole('dialog').getByRole('textbox').fill('First')
    await p.getByRole('dialog').getByRole('button', { name: 'Save design' }).click()
    await p.getByRole('dialog').waitFor({ state: 'detached' })
    await button(p, 'Reset').click()
    await writePrivate(p)
    await button(p, 'My designs').click()
    await p.getByRole('button', { name: /^First/ }).click()
    await price(p, '$4,495')
    await stored(p)
    await p.reload()
    await price(p, '$4,495')
    await button(p, 'Reopen your last design').click()
    await price(p, '$3,490')
    await checkPrivate(p)
    // The saved ring is safe in My designs, so it isn't offered as unfinished.
    await stored(p)
    assert.equal(await button(p, 'Reopen your last design').count(), 0)
  },
  async 'an undone default ring is not unfinished work'(p) {
    await p.goto(url)
    await choose(p, 'Ring', '18K')
    await button(p, 'Undo design change').click()
    await stored(p)
    await p.goto('about:blank')
    await p.goto(url + link18)
    await price(p, '$4,495')
    await stored(p)
    assert.equal(await button(p, 'Reopen your last design').count(), 0)
  },
  async 'a second link does not lose earlier work'(p) {
    await p.goto(url)
    await writePrivate(p)
    await stored(p)
    await p.goto('about:blank')
    await p.goto(url + link18)
    await choose(p, 'Ring', '10K')
    await stored(p)
    // Follow another design link inside the open tab.
    await p.evaluate(
      (hash) => (location.hash = hash),
      link18.replace('/18/', '/14/').replace('dark', 'medium'),
    )
    await price(p, '$3,490')
    await button(p, 'Reopen your last design').click()
    await price(p, '$2,195')
    await button(p, 'Reopen your last design').click()
    await price(p, '$3,490')
    await checkPrivate(p)
  },
  async 'reset forgets the draft'(p) {
    await p.goto(url)
    await writePrivate(p)
    await stored(p)
    await button(p, 'Reset').click()
    await stored(p)
    await p.reload()
    await price(p, '$3,490')
    await stored(p)
    await openInside(p)
    assert.equal(await line(p).count(), 0)
    assert.equal(await button(p, 'Reopen your last design').count(), 0)
  },
  async 'an untouched link creates no draft'(p) {
    await p.goto(url + link18)
    await price(p, '$4,495')
    await stored(p)
    await p.goto('about:blank')
    await p.goto(url)
    await stored(p)
    await price(p, '$3,490')
  },
  async 'update replaces one saved design'(p) {
    await p.goto(url)
    await save(p, 'First')
    await choose(p, 'Ring', '18K')
    await save(p, '', 'Update “First”')
    await rows(p, ['First'])
    assert.match(await p.locator('.saved').innerText(), /\$4,495/)
  },
  async 'save as new keeps the saved original'(p) {
    await p.goto(url)
    await save(p, 'First')
    await choose(p, 'Ring', '18K')
    await save(p, 'Second', 'Save as new')
    await rows(p, ['Second', 'First'])
    await button(p, /^First/).click()
    await price(p, '$3,490')
    // Undo returns to the other ring, so updating must target that one.
    await button(p, 'Undo design change').click()
    await price(p, '$4,495')
    await button(p, 'Save design').click()
    await button(dialog(p), 'Update “Second”').waitFor()
  },
  async 'rename and duplicate saved designs keep private text'(p) {
    await p.goto(url)
    await writePrivate(p)
    await save(p, 'First')
    await button(p, 'My designs').click()
    await button(p, 'Rename First').click()
    await dialog(p).getByRole('textbox').fill('Final')
    await p.keyboard.press('Enter')
    await button(p, 'Duplicate Final').click()
    await button(p, 'Rename Final copy').waitFor()
    await button(p, 'Close').click()
    await rows(p, ['Final copy', 'Final'])
    await button(p, 'Close').click()
    await button(p, 'Reset').click()
    await button(p, 'My designs').click()
    await button(p, /^Final copy/).click()
    await checkPrivate(p)
    await button(p, 'My designs').click()
    p.once('dialog', (d) => d.accept())
    await button(p, 'Delete Final copy').click()
    await button(p, 'Delete Final copy').waitFor({ state: 'detached' })
    await button(p, 'Close').click()
    await button(p, 'Save design').click()
    assert.equal(await button(dialog(p), /^Update/).count(), 0)
  },
  async 'canceling a rename keeps the saved name'(p) {
    await p.goto(url)
    await save(p, 'First')
    await button(p, 'My designs').click()
    await button(p, 'Rename First').click()
    await dialog(p).getByRole('textbox').fill('Oops')
    await button(p, 'Cancel').click()
    await button(p, 'Rename First').waitFor()
  },
  async 'undo cannot overwrite the wrong saved design'(p) {
    await p.goto(url)
    await choose(p, 'Ring', '18K')
    await save(p, 'First')
    // An earlier step of the same ring still belongs to its saved copy.
    await button(p, 'Undo design change').click()
    await price(p, '$3,490')
    await button(p, 'Save design').click()
    await button(dialog(p), 'Update “First”').waitFor()
    await button(p, 'Close').click()
    await button(p, 'Reset').click()
    await choose(p, 'Ring', '10K')
    await button(p, 'My designs').click()
    await button(p, /^First/).click()
    await price(p, '$4,495')
    await button(p, 'Undo design change').click()
    await price(p, '$2,195')
    await button(p, 'Save design').click()
    await button(dialog(p), 'Save design').waitFor()
    assert.equal(await button(dialog(p), /^Update/).count(), 0)
  },
  async 'refresh remembers which saved design is open'(p) {
    await p.goto(url + link18)
    await save(p, 'First')
    await stored(p)
    await p.reload()
    await price(p, '$4,495')
    await button(p, 'Save design').click()
    await button(dialog(p), 'Update “First”').waitFor()
  },
  async 'Back closes one layer at a time'(p) {
    await p.goto(url)
    const picker = p.locator('.picker')
    await browse(p)
    await picker.waitFor()
    await p.goBack()
    await picker.waitFor({ state: 'detached' })
    await button(p, 'Share').click()
    await p.goBack()
    await p.getByRole('dialog').waitFor({ state: 'detached' })
    await button(p, 'Full screen').click()
    await p.goBack()
    await button(p, 'Full screen').waitFor()
    await button(p, 'Accessories').click()
    await p.locator('[data-kind="pendant"]').click()
    await button(p, 'Add to estimate').waitFor()
    await p.goBack()
    await p.locator('[data-kind="pendant"]').waitFor()
    assert.equal(await button(p, 'Add to estimate').count(), 0)
    await p.goBack()
    await p.locator('.config').waitFor()
    await price(p, '$3,490')
    assert.ok(p.url().startsWith(url))
  },
  async 'Back keeps the change, private text and undo'(p) {
    await p.goto(url)
    await openInside(p)
    await button(p, 'Block').click()
    await line(p).fill('KEEP')
    await browse(p)
    await p.locator('[data-stone="amethyst-light"]').click()
    await p.goBack()
    await p.locator('.picker').waitFor({ state: 'detached' })
    await p.waitForTimeout(100)
    await price(p, '$3,150')
    await openInside(p)
    assert.equal(await line(p).inputValue(), 'KEEP')
    assert.ok(p.url().includes('amethyst-light') && !p.url().includes('KEEP'))
    await button(p, 'Undo design change').click()
    await price(p, '$3,490')
    assert.equal(await line(p).inputValue(), 'KEEP')
  },
  async 'closing normally leaves no extra Back step'(p) {
    await p.goto('about:blank')
    await p.goto(url)
    for (let i = 0; i < 3; i++) {
      await browse(p)
      await p.locator('.done').click()
      // Open the next panel before the browser finishes stepping back.
      await button(p, 'Share').click()
      await p.keyboard.press('Escape')
      await p.getByRole('dialog').waitFor({ state: 'detached' })
    }
    await button(p, 'Accessories').click()
    await p.locator('[data-kind="pendant"]').click()
    await button(p, 'Accessories').last().click()
    await p.waitForTimeout(200)
    if (await p.locator('.gifts-list').count()) await button(p, 'Ring details').click()
    await p.locator('.config').waitFor()
    await p.waitForTimeout(200)
    await p.goBack()
    assert.equal(p.url(), 'about:blank')
  },
  async 'an outside link still opens over a panel'(p) {
    await p.goto(url)
    await browse(p)
    await p.evaluate((hash) => (location.hash = hash), link18)
    await price(p, '$4,495')
    await p.locator('.picker').waitFor({ state: 'detached' })
    await p.waitForTimeout(200)
    await price(p, '$4,495')
    assert.ok(p.url().endsWith(link18))
  },
  async 'Back returns to an earlier link in the same tab'(p) {
    await p.goto(url + link18)
    await price(p, '$4,495')
    await p.evaluate((hash) => (location.hash = hash), link18.replace('/18/', '/10/'))
    await price(p, '$2,195')
    await browse(p)
    await p.goBack()
    await p.locator('.picker').waitFor({ state: 'detached' })
    await p.goBack()
    await price(p, '$4,495')
    assert.ok(p.url().endsWith(link18))
    await p.goForward()
    await price(p, '$2,195')
  },
  async 'closing a panel stays on the site when history is blocked'(p) {
    await p.addInitScript(() => {
      History.prototype.pushState = () => {
        throw new DOMException('Blocked', 'SecurityError')
      }
    })
    await p.goto(url)
    await browse(p)
    await p.locator('.done').click()
    await p.waitForTimeout(300)
    assert.ok(p.url().startsWith(url))
    await price(p, '$3,490')
  },
  async 'Back after a refresh inside a panel is harmless'(p) {
    await p.goto(url)
    await writePrivate(p)
    await button(p, 'Share').click()
    await stored(p)
    await p.reload()
    await checkPrivate(p)
    await p.goBack()
    await p.waitForTimeout(200)
    await checkPrivate(p)
  },
  async 'Escape closes one layer at a time'(p) {
    await p.goto(url)
    await button(p, 'Accessories').click()
    await p.locator('[data-kind="pendant"]').click()
    await p.keyboard.press('Escape')
    await p.locator('[data-kind="pendant"]').waitFor()
    await p.keyboard.press('Escape')
    await p.locator('.config').waitFor()
  },
  async 'the catalog guide opens by keyboard and closes with Back'(p) {
    await p.goto(url)
    await p.setViewportSize({ width: 320, height: 568 })
    await openStep(p, 'Review')
    await button(p, 'Catalog guide').focus()
    await p.keyboard.press('Enter')
    await dialog(p).getByText('401.213.9930').waitFor()
    assert.ok(await dialog(p).evaluate((d) => d.scrollWidth <= d.clientWidth + 1))
    await p.goBack()
    await dialog(p).waitFor({ state: 'detached' })
  },
  async 'hardness follows the selected stone'(p) {
    await p.goto(url)
    await openStep(p, 'Stone')
    await p.locator('.stone-controls').getByText('Mohs hardness 6.5–7 · p. 9').waitFor()
    for (const [id, text] of [
      ['sim-ruby', 'Synthetics are generally 7–8 · p. 7'],
      ['pearl', 'Hardness not listed in the catalog'],
    ]) {
      await browse(p)
      await p.locator('[data-stone="' + id + '"]').click()
      await p.locator('.done').click()
      await p.locator('.stone-controls').getByText(text).waitFor()
    }
    await choose(p, 'Stone', 'Metal top')
    assert.equal(
      await p
        .getByText(/hardness/i)
        .filter({ visible: true })
        .count(),
      0,
    )
  },
  async 'the 3D summary shows the whole order'(p) {
    const order = normalize({
      ...initial,
      gifts: [makeGift('pendant'), makeGift('frame')],
      rings: [startRing('battle')],
    })
    await p.goto(url + serialize(order))
    await openInside(p)
    await button(p, 'Block').click()
    await line(p).fill('DUTY')
    await choose(p, 'Review', 'Order summary')
    await p.waitForFunction(() => document.querySelectorAll('.summary figure img').length === 5, null, {
      timeout: 30000,
    })
    const text = await dialog(p).innerText()
    assert.match(text, /DUTY/)
    for (const row of estimate(order).lines) assert.ok(text.includes(row.name), row.name)
    assert.match(text, /Questions to ask/)
    const overview = p.locator('.summary figure img').first()
    const engraved = await overview.getAttribute('src')
    await dialog(p).getByLabel('Include personal details').uncheck()
    assert.doesNotMatch(await dialog(p).innerText(), /DUTY/)
    // The inside view goes, and the overview is drawn again without the inscription.
    await p.waitForFunction(
      (src) => {
        const images = [...document.querySelectorAll('.summary figure img')]
        return images.length === 4 && images[0].src !== src
      },
      engraved,
      { timeout: 15000 },
    )
    assert.ok(!p.url().includes('DUTY'))
  },
  async 'the 3D summary hides letters on a previewed extra ring'(p) {
    const panel = { style: 'domed', white: false, accent: 'diamond', mark: 'english', initials: '' }
    const rings = [{ ...startRing('gold') }]
    rings[0].item = normalize({ ...rings[0].item, panel })
    await p.goto(url + serialize(normalize({ ...initial, rings })))
    await button(p, 'Accessories').click()
    await p.locator('.gift-row button').first().click()
    await openStep(p, 'Stone')
    await p.getByLabel('Initials').fill('QZX')
    await button(p, 'View price breakdown').click()
    await button(dialog(p), 'Order summary').click()
    await p.locator('.summary figure img').first().waitFor({ timeout: 30000 })
    await dialog(p).getByLabel('Include personal details').uncheck()
    await dialog(p).getByText('Images are left out because they show personal details.').waitFor()
    assert.equal(await p.locator('.summary figure img').count(), 0)
  },
  async 'long summaries print in full'(p) {
    const gifts = [...giftKinds, 'pendant'].map(makeGift)
    await p.goto(url + serialize(normalize({ ...initial, gifts })))
    await choose(p, 'Review', 'Order summary')
    await p.emulateMedia({ media: 'print' })
    const box = await dialog(p).evaluate((d) => ({ s: d.scrollHeight, c: d.clientHeight }))
    assert.ok(box.s <= box.c + 1, JSON.stringify(box))
    if (process.env.ENGINE !== 'webkit') {
      const pdf = (await p.pdf({ preferCSSPageSize: true, format: 'Letter' })).toString('latin1')
      assert.ok(pdf.match(/\/Type\s*\/Page\b/g).length > 1)
    }
  },
  async 'the summary works without images'(p) {
    await p.goto(url)
    await button(p, /View price breakdown|Price breakdown/i).click()
    await button(dialog(p), 'Order summary').click()
    await dialog(p).getByText('Images unavailable. 3D could not start on this device.').waitFor()
    assert.match(await dialog(p).innerText(), /Black onyx · Smooth[^]*\$3,490/)
    await button(dialog(p), 'Print or save as PDF').waitFor()
    await p.goBack()
    await dialog(p).waitFor({ state: 'detached' })
  },
  async 'the current design compares with a saved one'(p) {
    await p.goto(url)
    await save(p, 'First')
    await choose(p, 'Ring', '18K')
    await button(p, 'My designs').click()
    assert.ok(await dialog(p).getByLabel('Compare current design').isChecked())
    assert.ok(await button(dialog(p), 'Compare').isDisabled())
    await dialog(p).getByLabel('Compare First').check()
    await button(dialog(p), 'Compare 2').click()
    const text = () => dialog(p).innerText()
    await dialog(p).getByText('−$1,005').waitFor()
    assert.match(await text(), /\$4,495[^]*\$3,490/)
    assert.match(await text(), /18K yellow gold[^]*14K yellow gold/)
    assert.doesNotMatch(await text(), /Finish/)
    await dialog(p).getByLabel('Show all choices').check()
    assert.match(await text(), /Finish/)
    await button(dialog(p), 'Open First').click()
    await dialog(p).waitFor({ state: 'detached' })
    await price(p, '$3,490')
    await button(p, 'My designs').click()
    await dialog(p).getByLabel('Compare First').check()
    await button(dialog(p), 'Compare 2').click()
    await dialog(p).getByText('These designs match.').waitFor()
    await p.goBack()
    await dialog(p).waitFor({ state: 'detached' })
  },
  async 'quotes are not compared as prices'(p) {
    await p.goto(url)
    await save(p, 'First')
    await p.goto(url + link18.replace('onyx/smooth/closed', 'ruby/faceted/open'))
    await p.reload()
    await button(p, 'My designs').click()
    await dialog(p).getByLabel('Compare First').check()
    await button(dialog(p), 'Compare 2').click()
    await dialog(p).getByText('Quote required').first().waitFor()
    assert.doesNotMatch(await dialog(p).innerText(), /[−+]\$/)
  },
  async 'three designs fit a phone'(p) {
    await p.goto(url)
    await save(p, 'A ring with quite a long name')
    await save(p, 'Second', 'Save as new')
    await save(p, 'Third', 'Save as new')
    await choose(p, 'Ring', '10K')
    await p.setViewportSize({ width: 320, height: 568 })
    await button(p, 'My designs').click()
    await dialog(p).getByLabel('Compare A ring').check()
    await dialog(p).getByLabel('Compare Second').check()
    assert.ok(await dialog(p).getByLabel('Compare Third').isDisabled())
    await dialog(p).getByText('Compare up to three').waitFor()
    await button(dialog(p), 'Compare 3').click()
    await button(dialog(p), 'Open Second').waitFor()
    const fits = () =>
      dialog(p).evaluate((d) =>
        [d, ...d.querySelectorAll('[role=cell], [role=columnheader]')].every(
          (e) => e.scrollWidth <= e.clientWidth + 1,
        ),
      )
    assert.ok(await fits())
    await dialog(p).getByLabel('Show all choices').check()
    assert.ok(await fits())
    assert.match(await dialog(p).innerText(), /A ring with quite a long name/)
  },
  async 'logo images are transparent without a white halo'(p) {
    await p.goto(url)
    for (const file of ['logo.webp', 'icon-16.png', 'icon-32.png', 'icon-48.png']) {
      const r = await p.evaluate(async (src) => {
        const i = new Image()
        i.src = src
        await i.decode()
        const [w, h] = [i.width, i.height]
        const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
        const x = c.getContext('2d')
        x.drawImage(i, 0, 0)
        const d = x.getImageData(0, 0, w, h).data
        const at = (px, py) => d[(py * w + px) * 4 + 3]
        let halo = 0
        for (let k = 0; k < d.length; k += 4)
          if (d[k + 3] > 40 && d[k + 3] < 200 && Math.min(d[k], d[k + 1], d[k + 2]) > 200) halo++
        const bottom = [at(0, h - 1), at(w - 1, h - 1)]
        return { size: [w, h], bottom, middle: at(w >> 1, h >> 1), halo }
      }, './' + file)
      const n = file.match(/\d+/)
      if (n) assert.deepEqual(r.size, [+n[0], +n[0]], file)
      assert.deepEqual([r.bottom, r.middle, r.halo], [[0, 0], 255, 0], file)
    }
  },
  async 'the header logo is the 28 and its chain'(p) {
    for (const [width, height, least] of [
      [1440, 900, 44],
      [390, 844, 36],
      [320, 568, 32],
      [844, 390, 32],
    ]) {
      await p.setViewportSize({ width, height })
      await p.goto(url)
      await p.waitForFunction(() => document.querySelector('.brand img')?.naturalWidth > 0)
      const r = await p.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect()
        const [img, head] = [box('.brand img'), box('header')]
        return {
          tall: img.height,
          ratio: img.width / img.height,
          inside: img.top >= head.top && img.bottom <= head.bottom,
          fits: document.documentElement.scrollWidth <= innerWidth,
          clear: box('.brand').right <= box('nav').left + 1,
        }
      })
      assert.ok(r.tall >= least, width + ': ' + r.tall)
      assert.ok(Math.abs(r.ratio - 636 / 498) < 0.03, width + ' ratio ' + r.ratio)
      assert.ok(r.inside && r.fits && r.clear, width + ' ' + JSON.stringify(r))
    }
  },
  async 'the independent notice is visible without opening anything'(p) {
    await p.goto(url)
    const notice = p.getByText('Independent preview and price estimate. Order through Herff Jones.')
    for (const size of [phone.viewport, { width: 1440, height: 900 }, { width: 320, height: 568 }]) {
      await p.setViewportSize(size)
      const r = await notice.boundingBox()
      const total = await p.locator('.total').boundingBox()
      assert.ok(r.y >= 0 && r.y + r.height <= total.y, 'Notice hidden at ' + size.width)
    }
  },
  async '3D messages leave controls clear'(p) {
    await p.goto(url)
    await p.locator('.thumbs img').last().waitFor()
    const clear = async (at) =>
      assert.deepEqual(
        await p.evaluate(() => {
          const s = document.querySelector('[role="status"]').getBoundingClientRect()
          const problems = []
          if (!s.width || s.left < 0 || s.top < 0 || s.right > innerWidth || s.bottom > innerHeight)
            problems.push('message offscreen')
          for (const el of document.querySelectorAll('button,select,input')) {
            const r = el.getBoundingClientRect()
            if (!r.width || el.disabled) continue
            const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
            if (!top || !(el.contains(top) || top.contains(el))) continue
            if (r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top)
              problems.push(el.getAttribute('aria-label') || el.innerText)
          }
          return problems
        }),
        [],
        at,
      )
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
      [320, 568],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height })
      await button(p, 'Reset').click()
      await browse(p)
      await p.locator('[data-stone="amethyst-light"]').click()
      await p
        .getByRole('status')
        .getByText(/requires an open back/)
        .waitFor()
      await clear(width + ' picker')
      await p.locator('.done').click()
      await clear(width + ' ring')
      if (width === 390) {
        await button(p, 'Full screen').click()
        await clear('full screen')
        await button(p, 'Exit full screen').click()
      }
    }
  },
  async 'blocked storage still allows editing'(p) {
    await p.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException('Blocked', 'SecurityError')
      }
    })
    await p.goto(url)
    await choose(p, 'Ring', '18K')
    await price(p, '$4,495')
    await stored(p)
  },
}

// Independent contexts can run together. Checks marked 3D render in software, so
// one worker takes them all and they never compete with each other.
const selected = Object.entries(checks).filter(([name]) => !only || new RegExp(only).test(name))
const queue = selected.filter(([name]) => !name.includes('3D'))
const queue3D = selected.filter(([name]) => name.includes('3D'))
const failures = []
async function work(queue) {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [name, check] = next
    const context = await browser.newContext({
      viewport: { width: 1366, height: 800 },
      reducedMotion: 'reduce',
    })
    // Only checks marked 3D need the renderer. The rest run without WebGL 2.
    if (!name.includes('3D'))
      await context.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          return type === 'webgl2' ? null : original.call(this, type, ...args)
        }
      })
    const p = await context.newPage()
    p.setDefaultTimeout(12000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    try {
      await check(p, context)
      assert.deepEqual(errors, [])
      console.log('passed: ' + name)
    } catch (e) {
      failures.push(name)
      console.log('FAILED: ' + name + '\n' + String(e.stack).split('\n').slice(0, 60).join('\n'))
    }
    await context.close()
  }
}
await Promise.all([work(queue3D), work(queue), work(queue)])
await browser.close()
if (failures.length) process.exit(1)
