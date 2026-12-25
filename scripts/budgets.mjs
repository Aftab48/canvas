// Measures the JavaScript of each page in a real browser, against the built site in out/.
//   Shell:  every script a page loads while no figure has been reached, plus the scripts written into its HTML.
//   Figure: what its own page loads on top of that by the time the figure is live, its share of lib/ included.
// Sizes are gzip at zlib's default level, 6, and 1 kB is 1000 bytes.
import { chromium } from '@playwright/test'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { serve } from './serve-out.mjs'

const SHELL_BUDGET = 90_000
const FIGURE_BUDGET = 40_000
const OUT = join(import.meta.dirname, '..', 'out')

if (!existsSync(join(OUT, 'lab', 'figure'))) {
  console.error('There are no lab pages in out/. Run npm run build:lab first.')
  process.exit(1)
}

const pages = readdirSync(OUT, { encoding: 'utf8', recursive: true })
  .map((name) => '/' + name.replaceAll('\\', '/'))
  .filter((name) => name.endsWith('.html') && !/^\/(?:404|_not-found)\.html$/.test(name))
  .map((name) => name.replace(/(?:^\/index)?\.html$/, '') || '/')
  .sort()

const server = await serve(0)
const origin = `http://127.0.0.1:${server.address().port}`
const browser = await chromium.launch()

/** Loads a page and returns the gzip size of every script it asked for, by file name, and of its inline ones. */
async function scripts(path, { figures }) {
  const context = await browser.newContext()
  const page = await context.newPage()
  // A figure loads when an IntersectionObserver says it is near, so one that never reports keeps them all asleep.
  if (!figures)
    await page.addInitScript(() => {
      window.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    })
  const found = []
  page.on('response', (response) => {
    // By what came back, because a figure's files are fetched as data before they are imported as code.
    if (/javascript/.test(response.headers()['content-type'] ?? '')) found.push(response)
  })
  const response = await page.goto(origin + path, { waitUntil: 'networkidle' })
  if (response?.status() !== 200) throw new Error(`${path} answered ${response?.status()}`)
  if (figures) await page.locator('[data-figure][data-live]').waitFor()
  const inline = await page.evaluate(() =>
    [...document.scripts].filter((script) => !script.src && script.type !== 'application/ld+json').map((script) => script.text),
  )
  const sizes = new Map([['written into the page', gzipSync(inline.join('')).length]])
  for (const script of found) sizes.set(script.url().split('/').pop(), gzipSync(await script.body()).length)
  await context.close()
  if (sizes.size < 2) throw new Error(`${path} loaded no JavaScript, so there is nothing to measure`)
  return sizes
}

const sum = (sizes) => [...sizes.values()].reduce((total, size) => total + size, 0)
const kB = (bytes) => (bytes / 1000).toFixed(1).padStart(6) + ' kB'
const rows = []
let largest = { bytes: 0, sizes: new Map(), path: '' }

try {
  for (const path of pages) {
    const shell = await scripts(path, { figures: false })
    const bytes = sum(shell)
    rows.push({ what: 'shell', path, bytes, budget: SHELL_BUDGET })
    if (bytes > largest.bytes) largest = { bytes, sizes: shell, path }

    if (!path.startsWith('/lab/figure/')) continue
    const all = await scripts(path, { figures: true })
    const own = new Map([...all].filter(([name]) => !shell.has(name)))
    if (own.size === 0) throw new Error(`${path} loaded no code for its figure`)
    rows.push({ what: 'figure', path: path.replace('/lab/figure/', ''), bytes: sum(own), budget: FIGURE_BUDGET })
  }
} finally {
  await browser.close()
  server.close()
}

const width = Math.max(...rows.map(({ path }) => path.length))
console.log('JavaScript, gzip level 6, 1 kB = 1000 bytes\n')
for (const kind of ['shell', 'figure'])
  for (const { what, path, bytes, budget } of rows.filter((row) => row.what === kind))
    console.log(`${what.padEnd(6)}  ${path.padEnd(width)}  ${kB(bytes)} of ${kB(budget)}  ${bytes > budget ? 'OVER' : 'ok'}`)

console.log(`\nWhat the largest shell is made of, ${largest.path}:`)
for (const [name, bytes] of [...largest.sizes].sort((a, b) => b[1] - a[1])) console.log(`${kB(bytes)}  ${name}`)

const over = rows.filter(({ bytes, budget }) => bytes > budget).length
if (over > 0) {
  console.error(`\n${over} of ${rows.length} measurements are over budget.`)
  process.exit(1)
}
console.log('\nEverything is within budget.')
