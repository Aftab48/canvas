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

  test('keeps its height in every state, and nothing scrolls sideways', async ({ page }) => {
    const figure = await open(page, 1)
    const handle = handleOf(figure, 'B')
    for (const width of [340, 360, 390, 412, 430, 480, 760, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await expect(figure.locator('.stage-layout')).toHaveClass(new RegExp(`stage-${width < 700 ? 'narrow' : 'wide'}`))
      await reset(figure)
      const seen = new Map<string, number>()
      const look = async (name: string) => {
        const { height, overflow } = await figure.evaluate((element) => ({
          // Firefox gives a height that differs in the seventh digit.
          height: Math.round(element.getBoundingClientRect().height),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }))
        expect(overflow, `${width} px, ${name}`).toBeLessThanOrEqual(0)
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
      expect(new Set(seen.values()).size, `${width} px: ${JSON.stringify([...seen])}`).toBe(1)
    }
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
import { phoneLocationFigure4 } from '@/strings/en'

test.describe('figure 4, Turn time into distance', () => {
  const { title, slider, readout: label, verdict, caption, description } = phoneLocationFigure4
  /** The numbers here are pinned in tests/gps/essay.test.ts. */
  const [m, cm] = ['\u00a0m', '\u00a0cm']
  const sliderOf = (figure: Locator) => figure.getByRole('slider', { name: slider, exact: true })
  const wrongBy = (figure: Locator) => readout(figure, label)
  const drawing = (figure: Locator) => figure.locator('.stage-layout:visible')
  /** The radius of the circle that the phone measures, in drawing units. The right one is dashed. */
  const radius = (figure: Locator) =>
    drawing(figure)
      .locator('.stage circle:not(.line-past)')
      .evaluate((circle) => Math.round(Number(circle.getAttribute('r'))))
  /** Two arrowheads for each dimension line, and one for the signal. */
  const arrowheads = (figure: Locator) => drawing(figure).locator('.mark.line-detail')
  const say = (error: string, distance: string, pitches: number) => caption.pitches({ error: `${error} billionths of a second`, distance, pitches })

  async function isAtRest(figure: Locator, isWide: boolean) {
    await expect(verdictOf(figure)).toHaveText(verdict.pitches(1.5))
    await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(wrongBy(figure)).toHaveText(`150${m}`)
    await expect(captionOf(figure)).toHaveText(say('500', `150${m}`, 1.5))
    await expect(figure.locator('.figure-note')).toHaveText(`Radio covers 30${cm} in a billionth of a second, and 300${m} in a millionth.`)
    await expect(drawing(figure).getByText(`150${m}`, { exact: true })).toBeVisible()
    await expect(drawing(figure).getByText('500 billionths', { exact: true })).toHaveCount(isWide ? 1 : 0)
    expect(await radius(figure)).toBe(isWide ? 405 : 225)
  }

  test('puts the phone three pitches too far while the slider is dragged to its end, before it is let go', async ({ page }) => {
    const figure = await open(page, 4)
    const isWide = layoutOf(page) === 'wide'
    await isAtRest(figure, isWide)
    // Nothing on the drawing can be grabbed, so nothing on it is yellow.
    await expect(figure.locator('.stage-layout .live')).toHaveCount(0)

    const handle = sliderOf(figure)
    await handle.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const { x, y, width, height } = (await handle.boundingBox())!
    await page.mouse.move(x + width / 2, y + height / 2)
    await page.mouse.down()
    await page.mouse.move(x + width * 0.7, y + height / 2, { steps: 5 })
    await expect(verdictOf(figure)).toHaveText(verdict.pitches(2))
    await expect(wrongBy(figure)).toHaveText(/^2[01]\d\u00a0m$/)
    await page.mouse.move(x + width + 10, y + height / 2, { steps: 5 })
    await expect(verdictOf(figure)).toHaveText(verdict.pitches(3))
    await expect(wrongBy(figure)).toHaveText(`300${m}`)
    await expect(captionOf(figure)).toHaveText(say('1,000', `300${m}`, 3))
    expect(await radius(figure)).toBe(isWide ? 540 : 300)
    await expect(spokenBy(figure)).toBeEmpty()

    await page.mouse.up()
    await expect(spokenBy(figure)).toHaveText('About three pitches too far. Distance wrong by 300 metres.')
    await expect(figure.locator('.stage-layout .live')).toHaveCount(0)
  })

  test('gets to 300 m, to nothing and to a ruler with End, Home and an arrow', async ({ page }) => {
    const figure = await open(page, 4)
    const isWide = layoutOf(page) === 'wide'
    const handle = sliderOf(figure)
    await expect(handle).toHaveAttribute('aria-valuetext', '500\u00a0billionths of a second')
    await handle.focus()

    await page.keyboard.press('End')
    await expect(wrongBy(figure)).toHaveText(`300${m}`)
    await expect(verdictOf(figure)).toHaveText(verdict.pitches(3))
    await expect(arrowheads(figure)).toHaveCount(isWide ? 5 : 3)

    await page.keyboard.press('Home')
    await expect(wrongBy(figure)).toHaveText(`0${m}`)
    await expect(verdictOf(figure)).toHaveText(verdict.right())
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(captionOf(figure)).toHaveText(caption.right())
    // The two circles are one, and there is no gap to measure.
    expect(await radius(figure)).toBe(isWide ? 270 : 150)
    await expect(arrowheads(figure)).toHaveCount(1)
    await expect(figure.locator('.stage')).toHaveAccessibleName(description(null))

    await page.keyboard.press('ArrowRight')
    await expect(handle).toHaveAttribute('aria-valuetext', '1\u00a0billionth of a second')
    await expect(wrongBy(figure)).toHaveText(`30${cm}`)
    await expect(verdictOf(figure)).toHaveText(verdict.ruler())
    await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(captionOf(figure)).toHaveText(caption['too-far']({ error: '1 billionth of a second', distance: `30${cm}`, pitches: 0 }))
    await expect(drawing(figure).getByText('1 billionth', { exact: true })).toHaveCount(isWide ? 1 : 0)
    await expect(spokenBy(figure)).toHaveText('About a school ruler too far. Distance wrong by 30 centimetres.')
  })

  test('Reset puts everything back and moves the focus to the slider', async ({ page }) => {
    const figure = await open(page, 4)
    const before = await drawn(figure)
    await sliderOf(figure).focus()
    await page.keyboard.press('End')
    expect(await drawn(figure)).not.toBe(before)
    await reset(figure)
    await expect(sliderOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
    await isAtRest(figure, layoutOf(page) === 'wide')
  })

  test('keeps its height all along the slider, nothing scrolls sideways, and the measured circle runs behind no balloon', async ({ page }) => {
    const figure = await open(page, 4)
    /** How far the circle passes from the nearest balloon that isn't its own, in drawing units. A balloon is 9 px in radius. */
    const room = () =>
      drawing(figure).evaluate((stage) => {
        const circle = stage.querySelector('.stage circle:not(.line-past)')!
        const [x, y, r] = ['cx', 'cy', 'r'].map((name) => Number(circle.getAttribute(name))) as [number, number, number]
        const others = [...stage.querySelectorAll<HTMLElement>('.stage-mark:has(.balloon)')].filter(({ textContent }) => textContent !== '2')
        const place = (balloon: HTMLElement) => ['--x', '--y'].map((name) => Number(balloon.style.getPropertyValue(name))) as [number, number]
        return Math.min(...others.map(place).map(([a, b]) => Math.abs(Math.hypot(a - x, b - y) - r)))
      })
    // One place for each verdict, and the numbers with the most digits.
    const places = [0, 1, 9, 20, 30, 166, 200, 288, 400, 500, 688, 888, 1000]
    for (const width of [340, 360, 390, 412, 430, 480, 760, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await expect(figure.locator('.stage-layout')).toHaveClass(new RegExp(`stage-${width < 700 ? 'narrow' : 'wide'}`))
      const seen = new Map<number, number>()
      for (const place of places) {
        await sliderOf(figure).fill(String(place))
        await expect(sliderOf(figure)).toHaveAttribute('aria-valuetext', new RegExp(`^${place.toLocaleString('en')}\u00a0`))
        const { height, overflow } = await figure.evaluate((element) => ({
          height: Math.round(element.getBoundingClientRect().height),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }))
        expect(overflow, `${width} px, ${place}`).toBeLessThanOrEqual(0)
        expect(await room(), `${width} px, ${place}`).toBeGreaterThan(12)
        seen.set(place, height)
      }
      expect(new Set(seen.values()).size, `${width} px: ${JSON.stringify([...seen])}`).toBe(1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows both circles, the gap between them and the words, and no slider', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-4')
      await expect(figure).toHaveAccessibleName(`${kit.figure(4)} ${title}`)
      await expect(drawing(figure).locator('.stage circle')).toHaveCount(2)
      await isAtRest(figure, layoutOf(page) === 'wide')
      for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
    })
  })
})
// phone-location figure 4: end
// phone-location figure 5: begin
// phone-location figure 5: end
// phone-location figure 6: begin
// phone-location figure 6: end
// phone-location figure 7: begin
// phone-location figure 7: end
