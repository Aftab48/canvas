import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import type { Page, Route } from '@playwright/test'
import { contentsRows } from '@/content'
import { kitPage, site } from '@/strings/en'
import { expect, test } from './test'

const ESSAY = '/lab/placeholder'
const SECOND_TITLE = 'Cross the field'
/** One figure with every kind of control, alone on its page. */
const CONTROLS = '/lab/figure/placeholder/3'

const figure = (page: Page, n: number) => {
  const root = page.locator(`#figure-${n}`)
  return {
    root,
    slot: page.locator('.figure-slot').filter({ has: root }),
    stage: root.locator('svg.stage:not(.stage-old)'),
    // For a quarter of a second after a Reset the old drawing lies over the new one.
    dot: root.locator('.stage:not(.stage-old) .figure-dot'),
    slider: root.getByRole('slider'),
    readout: root.locator('output'),
    reset: root.getByRole('button', { name: 'Reset' }),
  }
}

/** Scrolls until the second figure's top edge is this many screens below the bottom of the viewport. */
const stopShortOfSecondFigure = (page: Page, screens: number) =>
  page.evaluate((gap) => {
    const { top } = document.querySelector('#figure-2')!.getBoundingClientRect()
    window.scrollTo({ top: scrollY + top - innerHeight * (1 + gap), behavior: 'instant' })
  }, screens)

/** Waits until React runs a figure. islands/islands.tsx sets the attribute. */
const expectLive = (page: Page, n: number) => expect(figure(page, n).slot).toHaveAttribute('data-live', 'true')

/** Holds back every script that contains `text`, so every script if it is empty, until the returned function is called. */
async function holdScript(page: Page, text: string) {
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/*.js', async (route) => {
    const response = await route.fetch()
    const body = await response.text()
    if (body.includes(text)) await released
    await route.fulfill({ response, body })
  })
  return release
}

async function expectWorking(page: Page, n: number) {
  const { slider, dot, readout, reset } = figure(page, n)
  await expectLive(page, n)
  await slider.fill('75')
  await expect(readout).toHaveText('75%')
  await expect(dot).toHaveAttribute('cx', '640')
  await reset.click()
  await expect(readout).toHaveText('40%')
  await expect(dot).toHaveAttribute('cx', '360')
  await expect(slider).toHaveValue('40')
}

test('no page carries any of Next’s scripts, and each one loads the islands entry', () => {
  const out = join(import.meta.dirname, '..', 'out')
  const files = readdirSync(out, { encoding: 'utf8', recursive: true })
  const pages = files.filter((name) => name.endsWith('.html'))
  expect(pages.length).toBeGreaterThan(3)
  for (const name of pages) {
    const html = readFileSync(join(out, name), 'utf8')
    const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>|<link\b[^>]*(?:as="script"|modulepreload)[^>]*>/g)!
    expect(scripts.join('\n'), name).not.toMatch(/\/_next\/|__next|TURBOPACK|id="_R_"/)
    // The one inline script that starts the entry names the shell's files. It sits ahead of the stylesheet, because a
    // script after a stylesheet waits for it.
    expect(html.match(/<script data-needs="\/_islands\/entry[^" ]*\.js(?: \/_islands\/[^" ]*\.js)*">/g), name).toHaveLength(1)
    expect(html.indexOf('<script data-needs='), name).toBeLessThan(html.indexOf('<link rel="stylesheet"'))
  }
  expect(files.filter((name) => /_next.*\.js$|__next.*\.txt$/.test(name))).toEqual([])
})

for (const path of ['/', '/404'])
  test(`${path} is drawn before any script file arrives`, async ({ page }) => {
    // Safari keeps a page this short blank while a script tag waits for its file. A frame means that it has drawn.
    await page.route('**/*.js', () => {})
    await page.goto(path, { waitUntil: 'commit' })
    await expect(page.locator('main')).toBeVisible()
    await page.evaluate(() => new Promise(requestAnimationFrame))
  })

test.describe('figures as islands', () => {
  test('the HTML already holds the default state of both figures, in place', async ({ request }) => {
    const html = await (await request.get(ESSAY)).text()
    const body = html.replace(/<script.*?<\/script>/gs, '')
    expect(body.match(/<circle class="figure-dot" cx="360"/g)).toHaveLength(2)
    const values = [...body.matchAll(/<output[^>]*>(.*?)<\/output>/g)].map(([, value]) => value!.replace(/<[^>]+>/g, ''))
    expect(values).toEqual(['40%', '40%'])
    // React parks content it means to move with a script in <div hidden id="S:0">.
    expect(body).not.toContain('id="S:')
    expect(body.indexOf(SECOND_TITLE)).toBeLessThan(body.indexOf('id="sources"'))
  })

  test('a figure works after it hydrates, and Reset restores it', async ({ page }) => {
    await page.goto(ESSAY)
    await expectWorking(page, 1)
    await figure(page, 2).root.scrollIntoViewIfNeeded()
    await expectWorking(page, 2)
  })

  test('a figure works when its code arrives before the stylesheet', async ({ page }) => {
    await page.route('**/*.css', async (route) => {
      await page.waitForResponse(/\/react-/)
      await page.waitForTimeout(300)
      await route.continue()
    })
    await page.goto(ESSAY)
    await expectWorking(page, 1)
  })

  test('the second figure asks for its code only when it is within one screen', async ({ page }) => {
    // By address, because a figure's files are fetched first and then imported from the browser's cache.
    const scripts = new Set<string>()
    page.on('response', (response) => {
      if (response.url().endsWith('.js')) scripts.add(response.url())
    })
    const secondFigureLoaded = async () => {
      const code = await Promise.all([...scripts].map(async (url) => (await page.request.get(url)).text()))
      return code.some((text) => text.includes(SECOND_TITLE))
    }

    await page.goto(ESSAY, { waitUntil: 'networkidle' })
    const distance = await page.evaluate(
      () => document.querySelector('#figure-2')!.getBoundingClientRect().top / innerHeight - 1,
    )
    expect(distance, 'the figure must start more than a screen away').toBeGreaterThan(1.2)
    await expectLive(page, 1)
    expect(await secondFigureLoaded()).toBe(false)
    const atLoad = scripts.size

    await stopShortOfSecondFigure(page, 1.1)
    await page.waitForTimeout(500)
    expect(scripts.size).toBe(atLoad)
    await expect(figure(page, 2).slot).not.toHaveAttribute('data-live')

    await stopShortOfSecondFigure(page, 0.9)
    await expectLive(page, 2)
    expect(scripts.size).toBe(atLoad + 1)
    expect(await secondFigureLoaded()).toBe(true)
  })

  test('a figure in view from the start wakes in a browser that has drawn no frame yet', async ({ page }) => {
    // An observer reports with a frame. This one stands for a browser that is slow to draw the first, so it says nothing.
    await page.addInitScript(() => {
      window.IntersectionObserver = class {
        observe() {}
        disconnect() {}
      } as unknown as typeof IntersectionObserver
    })
    await page.goto(ESSAY)
    await expectWorking(page, 1)
    await expect(figure(page, 2).slot).not.toHaveAttribute('data-live')
  })

  test('hydration keeps the drawing that was there and shifts nothing', async ({ page }) => {
    const releaseFirst = await holdScript(page, 'Slide the dot')
    await page.goto(ESSAY)
    await page.evaluate(async () => {
      await document.fonts.ready
      // The frame that swaps the web fonts in comes after they are ready, and it is not what this test measures.
      for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame)
      const state = window as unknown as { shift: number; stages: Element[] }
      state.shift = 0
      state.stages = [...document.querySelectorAll('svg.stage')]
      if (PerformanceObserver.supportedEntryTypes.includes('layout-shift'))
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) state.shift += (entry as unknown as { value: number }).value
        }).observe({ type: 'layout-shift' })
    })
    const shiftOnceLive = async (n: number) => {
      await expectLive(page, n)
      await page.waitForTimeout(500)
      return page.evaluate(() => (window as unknown as { shift: number }).shift)
    }

    releaseFirst()
    expect(await shiftOnceLive(1)).toBe(0)
    await figure(page, 2).root.scrollIntoViewIfNeeded()
    expect(await shiftOnceLive(2)).toBe(0)

    await expectWorking(page, 1)
    await expectWorking(page, 2)
    const kept = await page.evaluate(() =>
      (window as unknown as { stages: Element[] }).stages.every((stage) => stage.isConnected),
    )
    expect(kept, 'React should adopt the server’s nodes, not replace them').toBe(true)
  })

  test('a slider moved before its code arrives is not forgotten', async ({ page }) => {
    const release = await holdScript(page, 'Slide the dot')
    await page.goto(ESSAY)
    const { slider, readout, dot } = figure(page, 1)
    await slider.fill('90')
    await expect(readout).toHaveText('40%')
    release()
    await expect(readout).toHaveText('90%')
    await expect(slider).toHaveValue('90')
    await expect(dot).toHaveAttribute('cx', '760')
  })

  test.describe('what the reader does before any script arrives happens once it has', () => {
    const start = { level: 40, colour: 'ink', dashed: false, solid: true, note: 'none', grade: 'HB', steps: 0 }
    const state = async (page: Page) => JSON.parse(await figure(page, 3).root.locator('output').innerText())
    const NOON = new Date('2026-12-25T12:00:00').getTime()

    // A press counts for three seconds. The clock on the wall stands still, so that a slow machine doesn't use them up.
    test.beforeEach(({ page }) => page.clock.setFixedTime(NOON))

    test('to every kind of control', async ({ page }) => {
      const release = await holdScript(page, '')
      await page.goto(CONTROLS, { waitUntil: 'commit' })
      await page.getByRole('slider').fill('90')
      await page.getByRole('radio', { name: 'pencil' }).check()
      await page.getByRole('radio', { name: 'chalk' }).check()
      await page.getByRole('checkbox', { name: 'Dashed' }).check()
      await page.getByRole('checkbox', { name: 'Solid' }).uncheck()
      await page.getByRole('textbox').fill('kept')
      await page.getByRole('combobox', { name: 'Grade' }).selectOption('B')
      await page.getByRole('button', { name: 'Step' }).click()
      await page.getByRole('button', { name: 'Step' }).press('Enter')
      expect(await state(page)).toEqual(start)
      release()
      await expectLive(page, 3)
      expect(await state(page)).toEqual({
        level: 90,
        colour: 'chalk',
        dashed: true,
        solid: false,
        note: 'kept',
        grade: 'B',
        steps: 2,
      })
      await expect(page.getByRole('slider')).toHaveValue('90')
      await expect(page.getByRole('radio', { name: 'chalk' })).toBeChecked()
      await expect(page.getByRole('textbox')).toHaveValue('kept')
      await expect(page.getByRole('combobox', { name: 'Grade' })).toHaveValue('B')
      // Nothing is done twice, and the controls work from here on.
      await page.getByRole('button', { name: 'Step' }).click()
      await page.getByRole('radio', { name: 'ink' }).check()
      await page.getByRole('combobox', { name: 'Grade' }).selectOption('H')
      expect(await state(page)).toMatchObject({ steps: 3, colour: 'ink', grade: 'H' })
    })

    test('but not a press from more than three seconds ago', async ({ page }) => {
      const release = await holdScript(page, '')
      await page.goto(CONTROLS, { waitUntil: 'commit' })
      const step = page.getByRole('button', { name: 'Step' })
      await page.getByRole('slider').fill('90')
      await page.getByRole('combobox', { name: 'Grade' }).selectOption('B')
      await step.click()
      await step.click()
      await page.clock.setFixedTime(NOON + 1000)
      await step.click()
      await page.clock.setFixedTime(NOON + 3500)
      release()
      await expectLive(page, 3)
      // Only the last press is recent. The values stay however old they are, because the controls still show them.
      expect(await state(page)).toEqual({ ...start, level: 90, grade: 'B', steps: 1 })
      await expect(page.getByRole('slider')).toHaveValue('90')
      await expect(page.getByRole('combobox', { name: 'Grade' })).toHaveValue('B')
    })

    test('in the order they did it', async ({ page }) => {
      const release = await holdScript(page, '')
      await page.goto(CONTROLS, { waitUntil: 'commit' })
      await page.getByRole('slider').fill('90')
      await page.getByRole('button', { name: 'Step' }).click()
      await page.getByRole('button', { name: 'Reset' }).click()
      await page.getByRole('radio', { name: 'pencil' }).check()
      await page.getByRole('combobox', { name: 'Grade' }).selectOption('H')
      release()
      await expectLive(page, 3)
      expect(await state(page)).toEqual({ ...start, colour: 'pencil', grade: 'H' })
      await expect(page.getByRole('slider')).toHaveValue('40')
    })

    test('and so does what the browser filled in by itself', async ({ page }) => {
      const release = await holdScript(page, '')
      await page.goto(CONTROLS, { waitUntil: 'commit' })
      await expect(page.getByRole('button', { name: 'Reset' })).toBeVisible()
      // After a reload or on Back a browser may put old values back, and it sends no event.
      await page.evaluate(() => {
        const [slider, , chalk] = document.querySelectorAll('input')
        slider!.value = '70'
        chalk!.checked = true
        document.querySelector<HTMLSelectElement>('[data-figure] select')!.value = 'H'
      })
      release()
      await expectLive(page, 3)
      expect(await state(page)).toEqual({ ...start, level: 70, colour: 'chalk', grade: 'H' })
    })
  })

  test('a link to a figure that is still asleep goes there and wakes it', async ({ page }) => {
    await page.goto(`${ESSAY}#figure-2`)
    await expect(figure(page, 2).root).toBeInViewport()
    await expectWorking(page, 2)

    await page.goto(ESSAY, { waitUntil: 'networkidle' })
    await expect(figure(page, 2).slot).not.toHaveAttribute('data-live')
    await page.evaluate(() => {
      location.hash = 'figure-2'
    })
    await expect(figure(page, 2).root).toBeInViewport()
    await page.goBack()
    await expect(figure(page, 2).root).not.toBeInViewport()
    await page.goForward()
    await expect(figure(page, 2).root).toBeInViewport()
    await expectWorking(page, 2)
  })

  test('a page that is left while a figure’s files are on their way says nothing and asks for nothing more', async ({ page }) => {
    // Safari and Firefox drop the files at once, and the old page stands until the next one answers. The console has to
    // stay clean all that time, which e2e/test.ts checks.
    let release = () => {}
    const released = new Promise<void>((resolve) => (release = resolve))
    let asked = 0
    await page.route(/\/_islands\/(?!entry|react)/, async (route) => {
      asked += 1
      await released
      // The old page's own requests are gone by now.
      await route.continue().catch(() => {})
    })
    await page.goto(ESSAY)
    const files = (await figure(page, 1).slot.getAttribute('data-needs'))!.split(' ').length
    await expect.poll(() => asked).toBe(files)

    let askedWhileLeaving = NaN
    await page.route(`**${ESSAY}`, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2500))
      askedWhileLeaving = asked - files
      await route.continue()
    })
    await page.reload({ waitUntil: 'commit' })
    expect(askedWhileLeaving).toBe(0)
    release()
    await expectWorking(page, 1)
  })

  test('Back and Forward leave a figure that has not loaded alone', async ({ page }) => {
    await page.goto(ESSAY, { waitUntil: 'networkidle' })
    const release = await holdScript(page, SECOND_TITLE)
    await page.evaluate(() => {
      location.hash = 'sources'
    })
    await page.goBack()
    await page.goForward()
    await expect(figure(page, 2).stage).toBeVisible()
    release()
    await expectWorking(page, 2)
  })
})

/** The entry and React, which every page needs before any figure on it can come alive. */
const SHELL = /\/_islands\/(?:entry|react)/

const FAILURES = [
  ['are cut off', (route: Route) => route.abort()],
  ['are refused', (route: Route) => route.fulfill({ status: 503 })],
] as const

test.describe('when the shell does not arrive', () => {
  // These tests cause console errors on purpose.
  test.use({ cleanConsole: async ({}, run) => run() })

  /** The figure's drawing and words are on show, its controls are not, and the theme switch works without the shell. */
  const expectStill = async (page: Page) => {
    const { root, slot, stage, slider, reset } = figure(page, 1)
    await expect(slider).toBeHidden()
    await expect(reset).toBeHidden()
    await expect(stage).toBeVisible()
    await expect(root.locator('figcaption')).toBeVisible()
    await expect(slot).not.toHaveAttribute('data-live')
    await page.getByLabel(site.theme.label).selectOption('blueprint')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'blueprint')
  }

  for (const [how, fail] of FAILURES)
    test(`a page whose shell files ${how} once looks as it does without JavaScript, then comes alive`, async ({ page }) => {
      const failed: string[] = []
      let signal = () => {}
      const back = new Promise<void>((resolve) => (signal = resolve))
      await page.route(SHELL, async (route) => {
        const url = route.request().url()
        if (failed.includes(url)) {
          await back
          return route.continue()
        }
        failed.push(url)
        return fail(route)
      })
      await page.goto(ESSAY)
      await expect.poll(() => failed.length).toBe(2)
      await expectStill(page)
      signal()
      await expectWorking(page, 1)
    })

  test('a page whose shell never arrives stays as it is without JavaScript', async ({ page, browser }, { project }) => {
    let tries = 0
    await page.route(/\/_islands\/react/, (route) => {
      tries += 1
      return route.abort()
    })
    await page.goto(ESSAY)
    await expect.poll(() => tries).toBeGreaterThan(2)
    await expectStill(page)

    const context = await browser.newContext({ ...project.use, javaScriptEnabled: false })
    const plain = await context.newPage()
    await plain.goto(ESSAY)
    // A definition opens on focus without any script, so only a browser with JavaScript off shows them all.
    await plain.locator('.term-definition').evaluateAll((all) => all.forEach((definition) => definition.remove()))
    const layout = (of: Page) =>
      Promise.all(['main', '#figure-1', '#figure-2', '#sources'].map((part) => of.locator(part).boundingBox()))
    await expect.poll(async () => JSON.stringify(await layout(page))).toBe(JSON.stringify(await layout(plain)))
    await context.close()
  })

  test('controls that have been dead for ten seconds go, and come back with the shell', async ({ page }) => {
    await page.clock.install()
    const release = await holdScript(page, '')
    await page.goto(ESSAY)
    const { slider, readout } = figure(page, 1)
    await slider.fill('90')
    await page.clock.fastForward(10_000)
    await expectStill(page)
    release()
    // What the reader set before the control went is still what they set.
    await expect(readout).toHaveText('90%')
    await expect(slider).toHaveValue('90')
    await expectWorking(page, 1)
  })
})

test.describe('when a figure goes wrong', () => {
  // These tests cause console errors on purpose.
  test.use({ cleanConsole: async ({}, run) => run() })

  test('losing the connection leaves the essay alone, and the figure wakes up once it is back', async ({ page }) => {
    let offline = true
    await page.goto(ESSAY, { waitUntil: 'networkidle' })
    await page.route('**/*.js', (route) => (offline ? route.abort() : route.continue()))
    const failed = page.waitForEvent('requestfailed')
    await figure(page, 2).root.scrollIntoViewIfNeeded()
    await failed
    await page.waitForTimeout(1500)
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached()
    await expect(figure(page, 2).stage).toBeVisible()
    offline = false
    await expectWorking(page, 2)
  })

  for (const [how, fail] of FAILURES)
    test(`a figure whose files ${how} once still comes alive`, async ({ page }) => {
      const failed: string[] = []
      // The entry and React are the shell. The rest is the figure's own file and those of the kit that it uses.
      await page.route(/\/_islands\/(?!entry|react)/, (route) => {
        const url = route.request().url()
        if (failed.includes(url)) return route.continue()
        failed.push(url)
        return fail(route)
      })
      await page.goto(ESSAY)
      const files = (await figure(page, 1).slot.getAttribute('data-needs'))!.split(' ').length
      await expect.poll(() => failed.length).toBe(files)
      await expect(figure(page, 1).stage).toBeVisible()
      await expectWorking(page, 1)
    })

  for (const [what, files] of [
    ['figure', /\/_islands\/(?!entry|react)/],
    ['shell', SHELL],
  ] as const)
    test(`a ${what} file that was missing once is not remembered as missing`, async ({ page, baseURL }) => {
      // A real server, because Playwright turns the browser's cache off once it answers a page's requests itself.
      const refused = new Set<string>()
      const server = createServer(async ({ url }, response) => {
        const gone = files.test(url!) && !refused.has(url!)
        if (gone) refused.add(url!)
        const answer = await fetch(baseURL + (gone ? '/_islands/gone.js' : url!))
        const header = (name: string) => answer.headers.get(name)!
        response.writeHead(answer.status, {
          'content-type': header('content-type'),
          'cache-control': header('cache-control'),
        })
        response.end(Buffer.from(await answer.arrayBuffer()))
      })
      await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
      await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}${ESSAY}`)
      const needs = (await figure(page, 1).slot.getAttribute('data-needs'))!.split(' ').length
      await expectWorking(page, 1)
      expect(refused.size).toBe(what === 'shell' ? 2 : needs)
      server.close()
      server.closeAllConnections()
    })

  /** The figure turns the slider's text into a number. This makes the next such number throw while the figure draws. */
  const breakNextMove = (page: Page) =>
    page.evaluate(() => {
      const real = window.Number
      const broken = {
        [Symbol.toPrimitive]() {
          throw new Error('broken on purpose')
        },
      }
      window.Number = (() => {
        window.Number = real
        return broken
      }) as unknown as NumberConstructor
    })

  test('an error inside a figure resets that figure and nothing else', async ({ page }) => {
    await page.goto(ESSAY)
    await expectWorking(page, 1)
    const { slider, readout, dot } = figure(page, 1)
    await breakNextMove(page)
    const logged = page.waitForEvent('console', (message) => message.type() === 'error')
    await slider.fill('80')
    await logged
    await expect(readout).toHaveText('40%')
    await expect(dot).toHaveAttribute('cx', '360')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expectWorking(page, 1)
  })

  test('the third error leaves the figure as its still, and the rest of the page working', async ({ page }) => {
    await page.goto(ESSAY)
    await expectLive(page, 1)
    const { slot, slider, stage, readout, dot, root } = figure(page, 1)
    const still = await stage.innerHTML()
    for (let error = 1; error <= 3; error++) {
      await breakNextMove(page)
      await slider.fill(String(50 + error))
      if (error < 3) await expect(readout).toHaveText('40%')
    }
    await expect(slot).not.toHaveAttribute('data-live')
    await expect(dot).toHaveAttribute('cx', '360')
    expect(await stage.innerHTML()).toBe(still)
    await expect(readout).toHaveText('40%')
    await expect(root.locator('figcaption')).toBeVisible()
    // As with JavaScript off, a control that can no longer do anything is gone.
    await expect(slider).toHaveCount(0)
    await figure(page, 2).root.scrollIntoViewIfNeeded()
    await expectWorking(page, 2)
  })
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('the essay reads in full and both figures show their default state', async ({ page }) => {
    await page.goto(ESSAY)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('.essay-body h2')).toHaveCount(2)
    for (const paragraph of await page.locator('.essay-body p, .essay-body aside').all())
      await expect(paragraph).toBeVisible()
    for (const n of [1, 2]) {
      const { stage, dot, readout, root } = figure(page, n)
      await expect(stage).toBeVisible()
      await expect(dot).toHaveAttribute('cx', '360')
      await expect(readout).toBeVisible()
      await expect(root.locator('figcaption')).toBeVisible()
    }
    await expect(page.getByText(kitPage.sources, { exact: true })).toBeVisible()
    for (const control of await page.locator('input, button, select').all()) await expect(control).toBeHidden()
  })
})

test.describe('theme switch', () => {
  const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme ?? 'system')
  const stored = (page: Page) => page.evaluate(() => localStorage.getItem('canvas-theme'))

  test('has three states, and each one survives a reload', async ({ page }) => {
    await page.goto('/')
    const control = page.getByLabel(site.theme.label)
    await expect(control).toHaveValue('system')
    expect(await theme(page)).toBe('system')
    expect(await control.locator('option').allTextContents()).toEqual(['System', 'Paper', 'Blueprint'])

    for (const [choice, inStorage] of [
      ['paper', 'paper'],
      ['blueprint', 'blueprint'],
      ['system', null],
    ] as const) {
      await control.selectOption(choice)
      // The page turns to it as one sheet, a frame or two later. It is stored there and then.
      await expect.poll(() => theme(page)).toBe(choice)
      expect(await stored(page)).toBe(inStorage)
      await page.reload()
      expect(await theme(page)).toBe(choice)
      await expect(control).toHaveValue(choice)
    }
  })

  test('applies a stored theme before the page can paint, and the switch never says otherwise', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('canvas-theme', 'blueprint')
      const seen = ((window as unknown as { seen: Set<string> }).seen = new Set<string>())
      const look = () => {
        const select = document.querySelector<HTMLSelectElement>('.theme-switch select')
        if (select) seen.add(`${document.documentElement.dataset.theme} ${select.value}`)
        requestAnimationFrame(look)
      }
      look()
    })
    // No script file ever arrives, so only the inline script in the head can have done any of this.
    await page.route('**/*.js', () => {})
    await page.goto('/', { waitUntil: 'commit' })
    const control = page.getByLabel(site.theme.label)
    await expect(control).toHaveValue('blueprint')
    expect(await theme(page)).toBe('blueprint')
    await expect
      .poll(() => page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]))
      .toEqual(['blueprint blueprint'])
    await control.selectOption('paper')
    await expect.poll(() => theme(page)).toBe('paper')
    expect(await stored(page)).toBe('paper')
    const html = await (await page.request.get('/')).text()
    expect(html.indexOf('canvas-theme')).toBeGreaterThan(0)
    expect(html.indexOf('canvas-theme')).toBeLessThan(html.indexOf('<body'))
  })

  test('a page brought back from memory, or open in another tab, picks up a new choice', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    const control = page.getByLabel(site.theme.label)
    // Playwright switches the browser's page memory off, so this sends the event that a restored page gets.
    await page.evaluate(() => {
      localStorage.setItem('canvas-theme', 'blueprint')
      dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
    })
    expect(await theme(page)).toBe('blueprint')
    await expect(control).toHaveValue('blueprint')

    const other = await page.context().newPage()
    await other.goto('/', { waitUntil: 'networkidle' })
    await other.getByLabel(site.theme.label).selectOption('system')
    await expect(control).toHaveValue('system')
    expect(await theme(page)).toBe('system')
  })

  test('ignores a stored value it does not know', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('canvas-theme', 'sepia'))
    await page.goto('/')
    expect(await theme(page)).toBe('system')
    await expect(page.getByLabel(site.theme.label)).toHaveValue('system')
  })
})

for (const path of ['/', '/about', ESSAY]) {
  test(`${path} does not scroll sideways at 360 px, not even with its text at twice the size`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto(path)
    for (const size of ['100%', '200%']) {
      const { content, visible } = await page.evaluate((fontSize) => {
        const root = document.documentElement
        root.style.fontSize = fontSize
        return { content: root.scrollWidth, visible: root.clientWidth }
      }, size)
      expect(visible).toBeLessThanOrEqual(360)
      expect(content, `text at ${size}`).toBeLessThanOrEqual(visible)
    }
  })

  test(`the keyboard reaches every control on ${path}`, async ({ page, browserName }) => {
    await page.goto(path, { waitUntil: 'networkidle' })
    const controls = await page.evaluate(() =>
      [...document.querySelectorAll('a[href], button, input, select, [tabindex="0"]')].map((control, i) => {
        control.setAttribute('data-stop', String(i))
        return { stop: String(i), link: control.tagName === 'A' }
      }),
    )
    // Safari leaves links out of the Tab order unless the reader turns them on in its settings.
    const wanted = controls.filter(({ link }) => browserName !== 'webkit' || !link).map(({ stop }) => stop)
    expect(wanted.length).toBeGreaterThan(0)
    const reached: string[] = []
    for (let i = 0; i < controls.length; i++) {
      await page.keyboard.press('Tab')
      const stop = await page.evaluate(() => document.activeElement?.getAttribute('data-stop') ?? null)
      if (stop === null) break
      reached.push(stop)
    }
    expect(reached.filter((stop) => wanted.includes(stop))).toEqual(wanted)
  })
}

test('the contents page lists every essay, and links only the published ones', async ({ page, request }) => {
  await page.goto('/')
  const rows = page.locator('.contents-row')
  const essays = contentsRows()
  await expect(rows).toHaveCount(essays.length)
  for (const [i, essay] of essays.entries()) {
    const row = rows.nth(i)
    await expect(row.getByRole('heading')).toHaveText(essay.title)
    await expect(row.getByRole('link')).toHaveCount(essay.coming ? 0 : 1)
    if (essay.coming) await expect(row.getByText(site.coming, { exact: true })).toBeVisible()
    else expect((await request.get(`/${essay.slug}`)).status()).toBe(200)
  }
  await expect(page.locator('main a')).toHaveCount(essays.filter((essay) => !essay.coming).length)
})

test('an unknown address answers 404 with a page that works without JavaScript', async ({ request }) => {
  const response = await request.get('/no-such-page')
  expect(response.status()).toBe(404)
  expect(await response.text()).toContain(`<h1>${site.notFound.title}</h1>`)
})

test('the local server follows vercel.json: one address per page, and hashed files cached for good', async ({ request }) => {
  const html = await (await request.get(ESSAY)).text()
  for (const [asked, sent] of [
    [`${ESSAY}.html`, ESSAY],
    [`${ESSAY}/?a=1`, `${ESSAY}?a=1`],
    ['/index.html', '/'],
  ]) {
    const response = await request.get(asked!, { maxRedirects: 0 })
    expect([response.status(), response.headers().location]).toEqual([308, sent])
  }
  const cache = async (path: string) => (await request.get(path)).headers()['cache-control']
  expect(await cache(ESSAY)).toBe('public, max-age=0, must-revalidate')
  expect(await cache(/\/_islands\/entry[^" ]*/.exec(html)![0])).toBe('public, max-age=31536000, immutable')
  expect(await cache(/\/_next\/static\/[^"]*\.css/.exec(html)![0])).toBe('public, max-age=31536000, immutable')
})
