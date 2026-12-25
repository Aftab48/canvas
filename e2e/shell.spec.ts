import type { Page, Response } from '@playwright/test'
import { contentsRows } from '@/content'
import { site } from '@/strings/en'
import { expect, test } from './test'

const ESSAY = '/lab/placeholder'
const SECOND_TITLE = 'Cross the field'

const figure = (page: Page, n: number) => {
  const root = page.locator(`#figure-${n}`)
  return {
    root,
    stage: root.locator('svg.stage'),
    dot: root.locator('.figure-dot'),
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

/** Holds back every script that contains `text` until the returned function is called. */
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

/** The slider moves the dot only once the figure's code runs, so this doubles as the wait for hydration. */
async function expectWorking(page: Page, n: number) {
  const { slider, dot, readout, reset } = figure(page, n)
  await expect(async () => {
    await slider.fill('75')
    await expect(readout).toHaveText('75%', { timeout: 250 })
  }).toPass()
  await expect(dot).toHaveAttribute('cx', '640')
  await reset.click()
  await expect(readout).toHaveText('40%')
  await expect(dot).toHaveAttribute('cx', '360')
  await expect(slider).toHaveValue('40')
}

test.describe('lazy figures', () => {
  test('the HTML already holds the default state of both figures, in place', async ({ request }) => {
    const html = await (await request.get(ESSAY)).text()
    const body = html.replace(/<script.*?<\/script>/gs, '')
    expect(body.match(/<circle class="figure-dot" cx="360"/g)).toHaveLength(2)
    expect(body.match(/<output>40%<\/output>/g)).toHaveLength(2)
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

  test('the second figure asks for its code only when it is within one screen', async ({ page }) => {
    const scripts: Response[] = []
    page.on('response', (response) => {
      if (response.request().resourceType() === 'script') scripts.push(response)
    })
    const secondFigureLoaded = async () =>
      (await Promise.all(scripts.map((script) => script.text()))).some((text) => text.includes(SECOND_TITLE))

    await page.goto(ESSAY, { waitUntil: 'networkidle' })
    const distance = await page.evaluate(
      () => document.querySelector('#figure-2')!.getBoundingClientRect().top / innerHeight - 1,
    )
    expect(distance, 'the figure must start more than a screen away').toBeGreaterThan(1.2)
    expect(await secondFigureLoaded()).toBe(false)
    const atLoad = scripts.length

    await stopShortOfSecondFigure(page, 1.1)
    await page.waitForTimeout(500)
    expect(scripts).toHaveLength(atLoad)

    await stopShortOfSecondFigure(page, 0.9)
    await expect.poll(() => scripts.length).toBe(atLoad + 1)
    expect(await secondFigureLoaded()).toBe(true)
  })

  test('hydration keeps the drawing that was there and shifts nothing', async ({ page }) => {
    const releaseFirst = await holdScript(page, 'Slide the dot')
    await page.goto(ESSAY)
    await page.evaluate(async () => {
      await document.fonts.ready
      const state = window as unknown as { shift: number; stages: Element[] }
      state.shift = 0
      state.stages = [...document.querySelectorAll('svg.stage')]
      if (PerformanceObserver.supportedEntryTypes.includes('layout-shift'))
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) state.shift += (entry as unknown as { value: number }).value
        }).observe({ type: 'layout-shift' })
    })
    const settle = async (code: Promise<unknown>) => {
      await code
      await page.waitForTimeout(500)
      return page.evaluate(() => (window as unknown as { shift: number }).shift)
    }
    const nextScript = () => page.waitForResponse((response) => response.url().endsWith('.js'))

    const first = nextScript()
    releaseFirst()
    expect(await settle(first)).toBe(0)

    const second = nextScript()
    await figure(page, 2).root.scrollIntoViewIfNeeded()
    expect(await settle(second)).toBe(0)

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

test.describe('when a figure goes wrong', () => {
  // Both tests cause console errors on purpose.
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

  test('an error inside a figure resets that figure and nothing else', async ({ page }) => {
    await page.goto(ESSAY)
    await expectWorking(page, 1)
    const { slider, readout, dot } = figure(page, 1)
    // The figure turns the slider's text into a number. This makes that number throw while the figure draws.
    await page.evaluate(() => {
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
    const logged = page.waitForEvent('console', (message) => message.type() === 'error')
    await slider.fill('80')
    await logged
    await expect(readout).toHaveText('40%')
    await expect(dot).toHaveAttribute('cx', '360')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expectWorking(page, 1)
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
    await expect(page.getByText(site.sources, { exact: true })).toBeVisible()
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
      await expect(async () => {
        await control.selectOption(choice)
        expect(await theme(page)).toBe(choice)
      }).toPass()
      expect(await stored(page)).toBe(inStorage)
      await page.reload()
      expect(await theme(page)).toBe(choice)
      await expect(control).toHaveValue(choice)
    }
  })

  test('applies a stored theme before the page can paint', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('canvas-theme', 'blueprint'))
    // No script file ever arrives, so only the inline script in the head can have set the theme.
    await page.route('**/*.js', () => {})
    await page.goto('/', { waitUntil: 'commit' })
    await expect(page.getByLabel(site.theme.label)).toBeVisible()
    expect(await theme(page)).toBe('blueprint')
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

for (const path of ['/', ESSAY]) {
  test(`${path} does not scroll sideways at 360 px`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto(path)
    const { content, visible } = await page.evaluate(() => ({
      content: document.documentElement.scrollWidth,
      visible: document.documentElement.clientWidth,
    }))
    expect(visible).toBeLessThanOrEqual(360)
    expect(content).toBeLessThanOrEqual(visible)
  })

  test(`the keyboard reaches every control on ${path}`, async ({ page, browserName }) => {
    await page.goto(path, { waitUntil: 'networkidle' })
    const controls = await page.evaluate(() =>
      [...document.querySelectorAll('a[href], button, input, select')].map((control, i) => {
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
  await expect(rows).toHaveCount(5)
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
