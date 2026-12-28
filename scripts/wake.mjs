// Looks for a figure that is in view from the start and does not wake. It loads a page again and again, each time in a
// browser that has just been started, on a slowed processor and with files that arrive in another order, and counts the
// loads where the first figure is not live two seconds after the load event. Needs a build in out/. It is no part of the
// test suite, because some hundreds of loads take ten minutes. Run it after a change to how figures are woken:
//   node scripts/wake.mjs [loads] [page] [engine ...]     200 qr-code chromium firefox webkit, if left out
// The page has no slash in front, because Git Bash on Windows would turn /qr-code into a folder.
import * as engines from '@playwright/test'
import { serve } from './serve-out.mjs'

const [loads = 200, path = 'qr-code', ...names] = process.argv.slice(2)
const AT_ONCE = Number(process.env.CANVAS_AT_ONCE || 3)

// Every answer is held back for a while of its own, up to 0.4 s.
const server = await serve(0)
const [answer] = server.listeners('request')
server.removeAllListeners('request')
server.on('request', (request, response) => setTimeout(answer, Math.random() ** 2 * 400, request, response))
const url = `http://127.0.0.1:${server.address().port}/${path}`

/** Only Chromium can be told to run slower. The others get something else to do for 12 of every 20 milliseconds. */
const keepBusy = () =>
  setInterval(() => {
    const until = performance.now() + 12
    while (performance.now() < until);
  }, 20)

/** One cold load. Null if the first figure woke in time, and otherwise whether it ever did and when its files came. */
async function load(engine) {
  const browser = await engines[engine].launch()
  try {
    const context = await browser.newContext({
      viewport: { width: 360, height: 740 },
      ...(engine !== 'firefox' && { isMobile: true, hasTouch: true, deviceScaleFactor: 3 }),
    })
    const page = await context.newPage()
    if (engine === 'chromium') {
      const devtools = await context.newCDPSession(page)
      await devtools.send('Emulation.setCPUThrottlingRate', { rate: 2 + Math.random() * 6 })
    } else await page.addInitScript(keepBusy)
    await page.goto(url, { waitUntil: 'load' })
    await page.waitForTimeout(2000)
    const isLive = () => page.evaluate(() => 'live' in document.querySelector('[data-figure]').dataset)
    if (await isLive()) return null
    const files = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter(({ name }) => name.includes('/_islands/'))
        .map(({ name, startTime, responseEnd }) => `${name.split('/').pop()} ${Math.round(startTime)}-${Math.round(responseEnd)} ms`),
    )
    await page.waitForTimeout(5000)
    if (await isLive()) return { how: 'late', files }
    await page.evaluate(() => scrollBy(0, 40))
    await page.waitForTimeout(3000)
    return { how: (await isLive()) ? 'asleep until a scroll' : 'asleep', files }
  } finally {
    await browser.close()
  }
}

let asleep = 0
for (const engine of names.length ? names : ['chromium', 'firefox', 'webkit']) {
  const missed = []
  let next = 0
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (next++ < loads) {
        const miss = await load(engine)
        if (miss) missed.push(miss)
      }
    }),
  )
  for (const { how, files } of missed) console.log(`${engine}, ${how}: ${files.join(', ')}`)
  const stuck = missed.filter(({ how }) => how !== 'late').length
  console.log(`${engine}: ${loads} loads of /${path}, ${missed.length} not live after two seconds, ${stuck} of those not after seven`)
  asleep += stuck
}
server.close()
process.exit(asleep ? 1 : 0)
