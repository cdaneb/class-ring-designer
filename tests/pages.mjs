// Exercise the exact static build, including Vite's relative imports. This
// test only serves and requests files over a private loopback HTTP listener.
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { Agent, createServer, get } from 'node:http'
import { extname } from 'node:path'
import { gzipSync } from 'node:zlib'
import { chromium } from 'playwright'
import { openStep } from './steps.mjs'

const prefix = '/west-point/class-ring-visualizer/'
const visits = 1500
const connections = 64
const types = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain',
}
const files = new Map()
let siteBytes = 0
for (const entry of await readdir('dist', { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const path = entry.parentPath + '/' + entry.name
  const url = prefix + path.replaceAll('\\', '/').slice('dist/'.length)
  const data = await readFile(path)
  const type = types[extname(entry.name)] ?? 'application/octet-stream'
  const body = /^text\/|svg/.test(type) ? gzipSync(data) : data
  files.set(url, { data, body, type })
  siteBytes += data.length
}
assert.ok(files.has(prefix + '.nojekyll'), 'Missing .nojekyll in dist')
assert.ok(files.has(prefix + 'index.html'))
assert.ok(files.has(prefix + 'third-party-notices.txt'))
const preview = files.get(prefix + 'preview.jpg')
assert.ok(preview, 'Missing link preview image')
assert.ok(preview.data.length <= 90_000, 'Link preview image is too large')
assert.ok(
  files
    .get(prefix + 'index.html')
    .data.toString()
    .includes('content="https://cdaneb.github.io/class-ring-designer/preview.jpg"'),
  'Messaging apps need the absolute preview image address',
)
const page = files.get(prefix + 'index.html').data.toString()
for (const icon of ['icon-16.png', 'icon-32.png', 'icon-48.png', 'home-icon.png']) {
  assert.ok(files.has(prefix + icon), 'Missing ' + icon)
  assert.ok(page.includes('href="./' + icon + '"'), icon + ' is not linked with a relative path')
}
assert.ok(files.has(prefix + 'logo.webp'), 'Missing logo.webp')
for (const old of ['crest.svg', 'crest.webp', 'favicon-32.png', 'apple-touch-icon.png'])
  assert.ok(!files.has(prefix + old), 'The old ' + old + ' is still published')
files.set(prefix, files.get(prefix + 'index.html'))
const requests = new Set()
const errors = []
let recording = true
const server = createServer((req, res) => {
  const file = files.get(req.url)
  if (req.method !== 'GET' || !file) {
    errors.push(req.method + ' ' + req.url)
    res.writeHead(404).end()
    return
  }
  if (recording) requests.add(req.url)
  const compressed = file.body !== file.data && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')
  const data = compressed ? file.body : file.data
  res
    .writeHead(200, {
      'content-type': file.type,
      'content-length': data.length,
      ...(compressed ? { 'content-encoding': 'gzip' } : {}),
    })
    .end(data)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const origin = 'http://127.0.0.1:' + server.address().port
const agent = new Agent({ keepAlive: true, maxSockets: connections })
let completed = 0,
  bytes = 0
function download(path) {
  return new Promise((resolve, reject) => {
    get(origin + path, { agent, headers: { 'accept-encoding': 'gzip' } }, (res) => {
      let size = 0
      res.on('data', (chunk) => {
        size += chunk.length
      })
      res.on('error', reject)
      res.on('end', () => {
        if (res.statusCode !== 200 || size !== files.get(path).body.length) {
          reject(new Error('Missing or incomplete file ' + path))
          return
        }
        completed++
        bytes += size
        resolve()
      })
    })
      .on('error', reject)
      .setTimeout(15000, function () {
        this.destroy(new Error('Loopback timeout'))
      })
  })
}

async function inspect() {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'reduce',
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('requestfailed', (r) => errors.push(r.url()))
    await page.route('**/*', (route) => {
      const url = route.request().url()
      if (/^(blob:|data:)/.test(url) || url.startsWith(origin + prefix)) return route.continue()
      errors.push('Request outside the site folder ' + url)
      return route.abort()
    })
    await page.goto(origin + prefix)
    await page.locator('.thumbs img').nth(5).waitFor()
    await page.evaluate(() => document.fonts.ready.then(() => {}))
    assert.equal(await page.locator('.price strong').innerText(), '$3,490')
    const cold = [...requests]
    const initial = cold.join('\n')
    assert.match(initial, /\/die\.worker-/)
    assert.match(initial, /\/viewer-/)
    assert.doesNotMatch(
      initial,
      /\/(?:stone-swatches|gift-swatches|cluster-swatches|panel-swatches|specialty|accessories|engraving-script)-/,
    )
    // Verify lazy resources can also be reached under a project path.
    await openStep(page, 'Stone')
    await page.locator('.stone-controls .browse').tap()
    await page.locator('[data-stone="amethyst-light"]').tap()
    await page.locator('.done').tap()
    assert.equal(await page.locator('.price strong').innerText(), '$3,150')
    await page.getByRole('button', { name: 'Metal top', exact: true }).tap()
    await openStep(page, 'Details')
    await page.locator('.inside-controls summary').tap()
    await page.getByRole('button', { name: 'Script', exact: true }).tap()
    await page.getByRole('button', { name: 'Accessories', exact: true }).tap()
    await page.locator('[data-kind="frame"]').tap()
    await page.waitForLoadState('networkidle')
    await page.locator('.stage[aria-busy="false"]').waitFor()
    assert.equal(await page.locator('.preview-error').count(), 0)
    for (const name of [
      'stone-swatches',
      'specialty',
      'accessories',
      'engraving-script',
      'gift-swatches',
    ]) {
      assert.ok(
        [...requests].some((path) => path.includes('/' + name + '-')),
        name + ' failed to load',
      )
    }
    return cold
  } finally {
    await browser.close()
  }
}

try {
  const cold = await inspect()
  recording = false
  assert.deepEqual(errors, [])
  const raw = cold.reduce((n, p) => n + files.get(p).data.length, 0)
  const gzip = cold.reduce((n, p) => n + files.get(p).body.length, 0)
  console.log(
    'Nested path OK. ' +
      siteBytes +
      ' bytes in dist. Default 3D view uses ' +
      cold.length +
      ' unique files, ' +
      raw +
      ' bytes raw, ' +
      gzip +
      ' bytes with text gzipped.',
  )
  assert.ok(siteBytes <= 3_000_000, 'Static site exceeds 3 MB')
  assert.ok(raw <= 1_850_000 && gzip <= 1_000_000, 'Default download budget exceeded')
  // Each cold session fetches its own complete set of requests with no
  // cache. A shared connection cap keeps this local check reproducible.
  await Promise.all(
    Array.from({ length: visits }, async () => {
      for (const path of cold) await download(path)
    }),
  )
  assert.deepEqual(errors, [])
  assert.equal(completed, cold.length * visits)
  assert.equal(bytes, gzip * visits)
  console.log(
    visits +
      ' cold visits over up to ' +
      connections +
      ' local connections. ' +
      completed +
      ' complete responses, ' +
      bytes +
      ' body bytes, zero failures.',
  )
  console.log('This measures the static build, not the capacity of the live GitHub Pages service.')
} finally {
  agent.destroy()
  server.close()
  server.closeAllConnections()
}
