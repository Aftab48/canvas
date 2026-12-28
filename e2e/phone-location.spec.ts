import type { Locator, Page } from '@playwright/test'
import { contentsRows } from '@/content'
import { SKIES } from '@/content/phone-location/figures/drag-state'
import { LETTERS, toStage } from '@/content/phone-location/figures/shared'
import { meta } from '@/content/phone-location/meta'
import { kit, phoneLocationFigure1, site } from '@/strings/en'
import { expect, test } from './test'

const ESSAY = '/phone-location'

/** Opens the page a reader gets, scrolls to a figure and waits until React runs it. */
async function open(page: Page, n: number) {
  await page.goto(ESSAY)
  const figure = page.locator(`#figure-${n}`)
  await figure.scrollIntoViewIfNeeded()
  await expect(page.locator(`[data-figure="phone-location/${n}"]`)).toHaveAttribute('data-live', 'true')
  return figure
}

const layoutOf = (page: Page) => (page.viewportSize()!.width < 700 ? 'narrow' : 'wide')

/** Puts the mouse on the middle of a handle and drags it to a point of the drawing, given in drawing units. */
async function drag(figure: Locator, handle: Locator, to: { x: number; y: number }, { release = true } = {}) {
  const page = figure.page()
  const stage = figure.locator('.stage-layout:visible')
  // The mouse only reaches what is on the screen.
  await stage.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const { x, y, width } = (await stage.boundingBox())!
  const unit = width / (layoutOf(page) === 'wide' ? 880 : 360)
  const from = (await handle.boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(x + to.x * unit, y + to.y * unit, { steps: 10 })
  if (release) await page.mouse.up()
}

const verdictOf = (figure: Locator) => figure.locator('.verdict')
const readout = (figure: Locator, label: string) => figure.locator('.readout').filter({ hasText: label }).locator('output')
const spokenBy = (figure: Locator) => figure.locator('[role=status]')
const captionOf = (figure: Locator) => figure.locator('p.figure-caption')
const reset = (figure: Locator) => figure.getByRole('button', { name: kit.reset, exact: true }).click()

/** The figure as it is drawn, one element to a line, without what it has read out. */
const drawn = (figure: Locator) =>
  figure.evaluate((element) => {
    const copy = element.cloneNode(true) as Element
    copy.querySelector('[role=status]')!.textContent = ''
    // The order of the attributes and the spaces in a style depend on whether React wrote the element or changed it.
    const line = ({ tagName, attributes }: Element) =>
      [tagName, ...[...attributes].map(({ name, value }) => `${name}=${name === 'style' ? value.replace(/\s|;$/g, '') : value}`).sort()].join(' ')
    return [copy.textContent, ...[...copy.querySelectorAll('*')].map(line)].join('\n')
  })

test.describe('figure 1, Drag the satellites', () => {
  const { verdict, readouts, caption, again, satellite, at } = phoneLocationFigure1
  /** The numbers here are pinned in tests/gps/essay.test.ts. */
  const says = { gap: 0, other: '' }
  const miss = (figure: Locator) => readout(figure, readouts.miss)
  const reach = (figure: Locator) => readout(figure, readouts.reach)
  const handleOf = (figure: Locator, letter: string) => figure.getByRole('slider', { name: satellite(letter), exact: true })
  /** Drags a satellite to a place on the map, in metres from the phone, which is the same place on both drawings. */
  const send = (figure: Locator, letter: string, x: number, y: number, options?: { release: boolean }) =>
    drag(figure, handleOf(figure, letter), toStage(SKIES[layoutOf(figure.page())], { x, y }), options)
  /** All four in 19 degrees on the left. */
  const crowd = async (figure: Locator) => {
    for (const [i, letter] of LETTERS.slice(0, 4).entries()) await send(figure, letter, -600, i * 70)
  }

  async function isAtRest(figure: Locator) {
    await expect(verdictOf(figure)).toHaveText(verdict.tight)
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(miss(figure)).toHaveText('4\u00a0m')
    await expect(reach(figure)).toHaveText('11\u00a0m')
    await expect(captionOf(figure)).toHaveText(caption.start({ ...says, miss: '4\u00a0m', reach: '11\u00a0m' }))
  }

  test('turns loose while satellite B is dragged across to A, before it is let go', async ({ page }) => {
    const figure = await open(page, 1)
    await isAtRest(figure)
    // At rest the only yellow is on the four hubs.
    await expect(figure.locator('.stage-layout .live')).toHaveCount(4)

    await send(figure, 'B', -600, -300, { release: false })
    await expect(verdictOf(figure)).toHaveText(verdict.loose)
    await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(reach(figure)).toHaveText('30\u00a0m')
    await expect(miss(figure)).toHaveText(/^(8|9|10)\u00a0m$/)
    await expect(captionOf(figure)).toHaveText(/^With no satellite in 21[4-8]° of the circle round the phone, the oval stretches to 30\u00a0m\.$/)
    // And now also on the dot.
    await expect(figure.locator('.stage-layout .live')).toHaveCount(5)
    await expect(spokenBy(figure)).toBeEmpty()

    await page.mouse.up()
    await expect(spokenBy(figure)).toHaveText(/^Loose fix\. Dot off by (8|9|10) metres\. Uncertainty 30 metres\.$/)

    await reset(figure)
    await isAtRest(figure)
    await expect(handleOf(figure, 'A')).toBeFocused()
  })

  test('gets there with the arrow keys too, 200 m at a time with Shift', async ({ page }) => {
    const figure = await open(page, 1)
    const isWide = layoutOf(page) === 'wide'
    const handle = handleOf(figure, 'B')
    await expect(handle).toHaveAttribute('aria-valuetext', at(1, '885 metres'))
    await handle.focus()
    for (let press = 1; press <= 6; press++) {
      await page.keyboard.press('Shift+ArrowLeft')
      await expect(verdictOf(figure)).toHaveText(press <= 4 ? verdict.tight : verdict.loose)
    }
    await expect(handle).toHaveAttribute('aria-valuetext', at(11, isWide ? '885 metres' : '910 metres'))
    await expect(miss(figure)).toHaveText(isWide ? '11\u00a0m' : '10\u00a0m')
    await expect(reach(figure)).toHaveText(isWide ? '30\u00a0m' : '28\u00a0m')
    await expect(captionOf(figure)).toHaveText(caption.loose({ ...says, miss: '', gap: isWide ? 208 : 203, reach: isWide ? '30\u00a0m' : '28\u00a0m' }))
    // Straight into the phone it goes nowhere, because no direction is left there.
    await page.keyboard.press('ArrowRight')
    await expect(handle).not.toHaveAttribute('aria-valuetext', at(11, isWide ? '885 metres' : '910 metres'))
  })

  test('measures again: the dot moves, and the oval stays as it is', async ({ page }) => {
    const figure = await open(page, 1)
    const button = figure.getByRole('button', { name: again, exact: true })
    const oval = figure.locator('.stage-layout:visible .stage ellipse')
    const size = () => oval.evaluate((element) => ['rx', 'ry'].map((name) => element.getAttribute(name)))
    const before = await size()
    for (const metres of [2, 6, 3]) {
      await button.click()
      await expect(miss(figure)).toHaveText(`${metres}\u00a0m`)
      await expect(reach(figure)).toHaveText('11\u00a0m')
      await expect(verdictOf(figure)).toHaveText(verdict.tight)
      await expect(captionOf(figure)).toHaveText(caption.again({ ...says, miss: `${metres}\u00a0m`, reach: '' }))
      expect(await size()).toEqual(before)
    }
    await expect(spokenBy(figure)).toHaveText('Tight fix. Dot off by 3 metres.')
  })

  test('has no fix when the satellites crowd together, and says so by hatching, a cross and words', async ({ page }) => {
    const figure = await open(page, 1)
    await crowd(figure)
    await expect(verdictOf(figure)).toHaveText(verdict['no-fix'])
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'fault')
    await expect(miss(figure)).toHaveText(readouts.none)
    await expect(reach(figure)).toHaveText(readouts.none)
    await expect(captionOf(figure)).toHaveText(caption['no-fix']())
    await expect(figure.locator('.stage pattern')).toHaveCount(1)
    await expect(figure.locator('.stage-mark.fault')).toHaveCount(1)
    await expect(figure.locator('.stage ellipse')).toHaveCount(0)
    await expect(figure.locator('.stage')).toHaveAccessibleName(/satellite A stands at 9 o’clock, B at 9, C at 9 and D at 8\. .*no useful fix\.$/)
  })

  test('says when a second place fits as well, with the satellites in a line', async ({ page }) => {
    const figure = await open(page, 1)
    const isWide = layoutOf(page) === 'wide'
    // On the edge of the drawing, so that a pixel of rounding is clamped away.
    for (const [i, letter] of LETTERS.slice(0, 4).entries()) await send(figure, letter, [-700, -250, 250, 700][i]!, isWide ? -850 : -1050)
    await expect(verdictOf(figure)).toHaveText(verdict['two-places'])
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'fault')
    await expect(captionOf(figure)).toHaveText(/^A second place, (1,\d{3}\u00a0m|2(\.\d)?\u00a0km) away, fits these timings about as well/)
  })

  test('picks up again the satellite that was moved last, when it lies on another', async ({ page }) => {
    const figure = await open(page, 1)
    await send(figure, 'B', -610, -500)
    const [a, b] = [handleOf(figure, 'A'), handleOf(figure, 'B')]
    const places = async () => [await a.getAttribute('aria-valuetext'), await b.getAttribute('aria-valuetext')]
    const [there] = await places()
    await send(figure, 'A', -610, 500)
    expect(await places()).toEqual([there, expect.stringMatching(/^8 o’clock/)])
  })

  test('Reset puts everything back and moves the focus to the first satellite', async ({ page }) => {
    const figure = await open(page, 1)
    const before = await drawn(figure)
    await send(figure, 'B', -600, -300)
    await figure.getByRole('button', { name: again, exact: true }).click()
    await send(figure, 'D', 400, -600)
    expect(await drawn(figure)).not.toBe(before)
    await reset(figure)
    await expect(handleOf(figure, 'A')).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  for (const width of [340, 360, 390, 412, 430, 480, 760, 1280])
    test(`keeps its height in every state at ${width} px, and nothing scrolls sideways`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      const figure = await open(page, 1)
      const handle = handleOf(figure, 'B')
      const seen = new Map<string, number>()
      const look = async (name: string) => {
        const { height, overflow } = await figure.evaluate((element) => ({
          // Firefox gives a height that differs in the seventh digit.
          height: Math.round(element.getBoundingClientRect().height),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }))
        expect(overflow, name).toBeLessThanOrEqual(0)
        seen.set(name, height)
      }
      await look('start')
      await figure.getByRole('button', { name: again, exact: true }).click()
      await look('again')
      await handle.focus()
      await page.keyboard.press('Shift+ArrowLeft')
      await look('tight')
      for (let press = 0; press < 6; press++) await page.keyboard.press('Shift+ArrowLeft')
      await expect(verdictOf(figure)).toHaveText(verdict.loose)
      await look('loose')
      await reset(figure)
      // Two short values would fit on one line of the column beside a wide stage, where two long ones don't.
      await send(figure, 'C', 800, 620)
      for (const value of [miss, reach]) await expect(value(figure)).toHaveText(/^\d\u00a0m$/)
      await look('one digit')
      await crowd(figure)
      await expect(verdictOf(figure)).toHaveText(verdict['no-fix'])
      await look('no fix')
      expect(new Set(seen.values()).size, JSON.stringify([...seen])).toBe(1)
    })
})

test('the page has its title, its promise and its figure under the title', async ({ page }) => {
  await page.goto(ESSAY)
  await expect(page).toHaveTitle(site.pageTitle(meta.title))
  await expect(page.locator('meta[name=description]')).toHaveAttribute('content', site.promise(meta.promise))
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toHaveText(meta.title)
  const figure = page.locator('#figure-1')
  await expect(figure).toHaveAccessibleName(`${kit.figure(1)} ${phoneLocationFigure1.title}`)
  expect((await figure.boundingBox())!.y).toBeGreaterThan((await title.boundingBox())!.y)
})

test('the row on the contents page links to the essay and shows a still that nobody can grab', async ({ page }) => {
  await page.goto('/')
  const row = page.locator('.contents-row').nth(contentsRows().findIndex(({ slug }) => slug === meta.slug))
  await expect(row.getByRole('link', { name: meta.title })).toHaveAttribute('href', ESSAY)
  await expect(row.locator('.contents-promise')).toHaveText(meta.promise)
  const still = row.locator('.contents-still')
  await expect(still).toBeVisible()
  await expect(still).toHaveAttribute('aria-hidden', 'true')
  await expect(still.locator('ellipse')).toHaveCount(1)
  await expect(still.locator('.live, text')).toHaveCount(0)
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('shows the satellites, the dot in its oval, the words, and no control that would do nothing', async ({ page }) => {
    await page.goto(ESSAY)
    const figure = page.locator('#figure-1')
    await expect(figure.locator('.stage-layout:visible .handle-look')).toHaveCount(4)
    await expect(figure.locator('.stage-layout:visible ellipse')).toHaveCount(1)
    await expect(verdictOf(figure)).toHaveText(phoneLocationFigure1.verdict.tight)
    await expect(captionOf(figure)).toHaveText(phoneLocationFigure1.caption.start({ miss: '4\u00a0m', reach: '', gap: 0, other: '' }))
    for (const control of await figure.locator('button, input, [role=slider]').all()) await expect(control).toBeHidden()
  })
})

// phone-location figure 2: begin
// phone-location figure 2: end
// phone-location figure 3: begin
// phone-location figure 3: end
// phone-location figure 4: begin
// phone-location figure 4: end
// phone-location figure 5: begin
// phone-location figure 5: end
// phone-location figure 6: begin
import { aroundAt, RINGS, START as RING_AT_REST } from '@/content/phone-location/figures/bunch-state'
import { phoneLocationFigure6 } from '@/strings/en'

test.describe('figure 6, Bunch them up', () => {
  const { verdict, readouts, caption, satellite, at, degrees } = phoneLocationFigure6
  /** The numbers here are pinned in tests/gps/essay.test.ts. */
  const metres = (value: number) => `${value}\u00a0m`
  /** The caption once the oval has stretched to so many metres. */
  const stretched = (reach: number, times: number, isMore = true) =>
    caption.stretched({ reach: metres(reach), first: metres(9), times, isMore })
  const covered = (figure: Locator) => readout(figure, readouts.covered)
  const reach = (figure: Locator) => readout(figure, readouts.reach)
  const handleOf = (figure: Locator, letter: string) => figure.getByRole('slider', { name: satellite(letter), exact: true })
  const places = (figure: Locator) =>
    Promise.all(LETTERS.slice(0, 4).map((letter) => handleOf(figure, letter).getAttribute('aria-valuetext')))

  /** Drags a satellite round the ring to a direction, in degrees clockwise from the right. */
  async function turn(figure: Locator, index: number, to: number, { release = true } = {}) {
    const page = figure.page()
    const layout = layoutOf(page)
    const ring = RINGS[layout]
    const stage = figure.locator('.stage-layout:visible')
    await stage.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const { x, y, width } = (await stage.boundingBox())!
    const unit = width / (layout === 'wide' ? 880 : 360)
    const from = RING_AT_REST.angles[index]!
    const steps = Math.ceil(Math.abs(to - from) / 10)
    for (let step = 0; step <= steps; step++) {
      const point = aroundAt(ring, from + ((to - from) * step) / steps, ring.radius)
      await page.mouse.move(x + point.x * unit, y + point.y * unit)
      if (step === 0) await page.mouse.down()
    }
    if (release) await page.mouse.up()
  }
  const press = async (figure: Locator, letter: string, key: string, times = 1) => {
    for (let i = 0; i < times; i++) await handleOf(figure, letter).press(key)
  }

  async function isAtRest(figure: Locator) {
    await expect(verdictOf(figure)).toHaveText(verdict.tight)
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(covered(figure)).toHaveText(degrees(270))
    await expect(reach(figure)).toHaveText(metres(9))
    await expect(captionOf(figure)).toHaveText(caption.start())
  }

  async function isBunched(figure: Locator) {
    await expect(verdictOf(figure)).toHaveText(verdict.poor)
    await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(covered(figure)).toHaveText(degrees(75))
    await expect(reach(figure)).toHaveText(metres(67))
    await expect(captionOf(figure)).toHaveText(stretched(67, 7))
  }

  test('bunches all four up when satellite A is dragged round the ring, before it is let go', async ({ page }) => {
    const figure = await open(page, 6)
    await isAtRest(figure)
    expect(await places(figure)).toEqual([11, 2, 5, 8].map(at))
    await expect(figure.locator('.stage-layout .live')).toHaveCount(4)

    // The others are pushed along from 421 degrees on, so where exactly the mouse ends makes no difference.
    await turn(figure, 0, 430, { release: false })
    await isBunched(figure)
    expect(await places(figure)).toEqual([5, 6, 7, 8].map(at))
    await expect(spokenBy(figure)).toBeEmpty()

    await page.mouse.up()
    await expect(spokenBy(figure)).toHaveText('Poor fix. Directions covered 75 degrees. Uncertainty 67 metres.')
    await expect(figure.locator('.stage')).toHaveAccessibleName(/B at 6, C at 7 and D at 8, which covers 75 degrees of the ring\. .*reaches 67 metres/)

    await reset(figure)
    await isAtRest(figure)
    await expect(handleOf(figure, 'A')).toBeFocused()
  })

  test('gets there with the arrow keys too, which go round the ring', async ({ page }) => {
    const figure = await open(page, 6)
    await press(figure, 'A', 'Shift+ArrowRight', 7)
    await expect(verdictOf(figure)).toHaveText(verdict.loose)
    await expect(covered(figure)).toHaveText(degrees(130))
    // Exactly 3 times 9, so not "more than".
    await expect(captionOf(figure)).toHaveText(stretched(27, 3, false))
    await press(figure, 'A', 'Shift+ArrowDown', 2)
    await press(figure, 'A', 'ArrowRight', 8)
    await isBunched(figure)
    // Going back it leaves the others where it has pushed them.
    await press(figure, 'A', 'ArrowLeft')
    await expect(covered(figure)).toHaveText(degrees(77))
    await press(figure, 'A', 'ArrowUp')
    await expect(covered(figure)).toHaveText(degrees(79))
    await press(figure, 'D', 'Shift+ArrowLeft', 2)
    await expect(covered(figure)).toHaveText(degrees(75))
  })

  test('Reset puts everything back and moves the focus to the first satellite', async ({ page }) => {
    const figure = await open(page, 6)
    const before = await drawn(figure)
    await turn(figure, 2, 300)
    await press(figure, 'B', 'ArrowDown', 3)
    expect(await drawn(figure)).not.toBe(before)
    await reset(figure)
    await expect(handleOf(figure, 'A')).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('has twenty readings that no value covers, and no part of the drawing on another, all the way round', async ({ page }) => {
    const figure = await open(page, 6)
    /** What lies on something else, and by how many pixels. */
    const clashes = () =>
      figure.evaluate((element) => {
        const stage = element.querySelector('.stage-layout')!
        const all = (selector: string) =>
          [...stage.querySelectorAll(selector)].map((part) => ({ name: part.textContent, box: part.getBoundingClientRect() }))
        const values = all('.stage-label:not(.label-wrap)')
        const parts = [{ name: 'the stage', box: stage.getBoundingClientRect() }, ...values, ...all('.balloon'), ...all('.handle-look svg')]
        const dots = stage.querySelector<SVGPathElement>('.stage-over .dots')!
        const readings = dots
          .getAttribute('d')!
          .match(/M[-\d.]+ [-\d.]+/g)!
          .map((move) => new DOMPoint(...(move.slice(1).split(' ').map(Number) as [number, number])).matrixTransform(dots.getScreenCTM()!))
        const found = readings.length === 20 ? [] : [`${readings.length} readings`]
        const isIn = ({ x, y }: DOMPoint, { left, right, top, bottom }: DOMRect) => x > left && x < right && y > top && y < bottom
        for (const { name, box } of values) if (readings.some((reading) => isIn(reading, box))) found.push(`${name} covers a reading`)
        for (const [i, a] of parts.entries())
          for (const b of parts.slice(i + 1)) {
            const across = Math.min(a.box.right - b.box.left, b.box.right - a.box.left)
            const down = Math.min(a.box.bottom - b.box.top, b.box.bottom - a.box.top)
            const isInside = b.box.left >= a.box.left && b.box.right <= a.box.right && b.box.top >= a.box.top && b.box.bottom <= a.box.bottom
            if (i === 0 ? !isInside : Math.min(across, down) > 1) found.push(`${a.name} and ${b.name}`)
          }
        return found
      })
    for (const width of [360, 760]) {
      await page.setViewportSize({ width, height: 800 })
      await expect(figure.locator('.stage-layout')).toHaveClass(new RegExp(`stage-${width < 700 ? 'narrow' : 'wide'}`))
      await reset(figure)
      expect(await clashes(), `${width} px, at rest`).toEqual([])
      // Up to the tightest bunch, and then that once round the ring.
      for (let step = 1; step <= 28; step++) {
        await press(figure, 'A', 'Shift+ArrowRight')
        expect(await clashes(), `${width} px, ${step * 20} degrees on`).toEqual([])
      }
    }
  })

  for (const width of [340, 360, 390, 412, 430, 480, 760, 1280])
    test(`keeps its height in every state at ${width} px, and nothing scrolls sideways`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      const figure = await open(page, 6)
      const seen = new Map<string, number>()
      // Through all three captions and every form of the third, from the shortest readouts to the longest.
      for (let step = 0; step <= 10; step++) {
        if (step) await press(figure, 'A', 'Shift+ArrowRight')
        const { height, overflow } = await figure.evaluate((element) => ({
          height: Math.round(element.getBoundingClientRect().height),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }))
        expect(overflow, `step ${step}`).toBeLessThanOrEqual(0)
        seen.set((await captionOf(figure).textContent())!, height)
      }
      await expect(verdictOf(figure)).toHaveText(verdict.poor)
      expect(seen.size).toBeGreaterThan(6)
      expect(new Set(seen.values()).size, JSON.stringify([...seen])).toBe(1)
    })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the four satellites, the readings in their oval, the words, and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-6')
      await expect(figure.locator('.stage-layout:visible .handle-look')).toHaveCount(4)
      await expect(figure.locator('.stage-layout:visible ellipse')).toHaveCount(1)
      await expect(figure.locator('.stage-layout:visible .dots:not(.mark *)')).toHaveCount(1)
      await isAtRest(figure)
      for (const control of await figure.locator('button, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})
// phone-location figure 6: end
// phone-location figure 7: begin
// phone-location figure 7: end
