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
import { SHEETS } from '@/content/phone-location/figures/circle-state'
import { phoneLocationFigure2 } from '@/strings/en'

test.describe('figure 2, One distance, one circle', () => {
  const words = phoneLocationFigure2
  const { time, distance, unit } = words.readouts
  /** Metres from the middle of the sheet. The first is the phone, and the second is past the corner furthest from it. */
  const [PHONE, OFF_THE_SHEET] = [{ x: 359.75, y: 269.81 }, { x: -590, y: -470 }]
  const handleOf = (figure: Locator) => figure.getByRole('slider', { name: words.satellite, exact: true })
  const send = (figure: Locator, to: { x: number; y: number }) =>
    drag(figure, handleOf(figure), toStage(SHEETS[layoutOf(figure.page())], to))

  /** All that the figure says. The numbers are pinned in tests/gps/essay.test.ts. */
  async function says(figure: Locator, took: string, metres: string) {
    await expect(verdictOf(figure)).toHaveText(words.verdict)
    await expect(readout(figure, time)).toHaveText(`${took}\u00a0${unit}`)
    await expect(readout(figure, distance)).toHaveText(`${metres}\u00a0m`)
    await expect(captionOf(figure)).toHaveText(words.caption({ time: took, distance: `${metres}\u00a0m` }))
    await expect(handleOf(figure)).toHaveAttribute('aria-valuetext', words.at(`${metres} metres`))
  }

  /** How far the phone and the dashed phones are from the line of the circle, in drawing units. */
  const offCircle = (figure: Locator) =>
    figure.locator('.stage-layout:visible').evaluate((stage) => {
      const circle = stage.querySelector('.stage circle')!
      const [x, y, r] = ['cx', 'cy', 'r'].map((name) => Number(circle.getAttribute(name))) as [number, number, number]
      return [...stage.querySelectorAll<SVGElement>('.mark.stage-mark:has(> rect)')].map(({ style }) => {
        const [across, up] = ['--x', '--y'].map((name) => Number(style.getPropertyValue(name))) as [number, number]
        return Math.abs(Math.hypot(across - x, up - y) - r)
      })
    })

  test('moves the circle with the satellite, and the phone stays on it', async ({ page }) => {
    const figure = await open(page, 2)
    const isWide = layoutOf(page) === 'wide'
    await says(figure, '1,500', '450')
    // The one yellow thing is the hub of the satellite, and it stays the only one.
    await expect(figure.locator('.stage-layout .live')).toHaveCount(1)
    await expect(figure.locator('.stage-layout .line-past')).toHaveCount(5)

    // Straight up, by 60 units.
    await drag(figure, handleOf(figure), { x: isWide ? 310 : 180, y: 160 }, { release: false })
    await expect(readout(figure, distance)).toHaveText(isWide ? /^5(3[7-9]|4[0-3])\u00a0m$/ : /^3(2[89]|3[0-6])\u00a0m$/)
    await expect(readout(figure, time)).toHaveText(isWide ? /^1,(79[2-9]|80\d|81[0-3])\u00a0/ : /^1,(09[4-9]|1[01]\d|120)\u00a0/)
    await expect(verdictOf(figure)).toHaveText(words.verdict)
    await expect(figure.locator('.stage-layout .live')).toHaveCount(1)
    const off = await offCircle(figure)
    expect(off.length).toBeGreaterThan(1)
    expect(Math.max(...off)).toBeLessThan(0.05)
    await expect(spokenBy(figure)).toBeEmpty()

    await page.mouse.up()
    await expect(spokenBy(figure)).toHaveText(/^Somewhere on this circle\. Signal took 1,\d{3}\sbillionths of\sa\ssecond\. Distance \d{3} metres\.$/)
    await reset(figure)
    await says(figure, '1,500', '450')
    await expect(handleOf(figure)).toBeFocused()
  })

  test('gets there with the arrow keys too, and Reset puts everything back', async ({ page }) => {
    const figure = await open(page, 2)
    const before = await drawn(figure)
    await handleOf(figure).focus()
    await page.keyboard.press('Shift+ArrowUp')
    await page.keyboard.press('Shift+ArrowUp')
    await (layoutOf(page) === 'wide' ? says(figure, '1,974', '592') : says(figure, '1,046', '314'))
    await reset(figure)
    await expect(handleOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('keeps the satellite off the phone and on the sheet, with other places that fit on show', async ({ page }) => {
    const figure = await open(page, 2)
    const stage = figure.locator('.stage-layout:visible')
    const between = stage.locator('.stage-label').filter({ hasText: /^[\d,]+\sm$/ })
    await expect(between).toHaveText('450\u00a0m')
    await send(figure, PHONE)
    await says(figure, '334', '100')
    // So close, there is no room for the distance between the two, and only the readout gives it.
    await expect(between).toHaveCount(0)
    await send(figure, OFF_THE_SHEET)
    await says(figure, '3,788', '1,136')
    await expect(between).toHaveText('1,136\u00a0m')
    // Both numbers still point at something: the phone, and a dashed one.
    await expect(stage.locator('.leader')).toHaveCount(2)
    expect(Math.max(...(await offCircle(figure)))).toBeLessThan(0.05)
  })

  // At 450 px the distance once slipped in beside a short time, and everything under it moved up by a line.
  for (const width of [340, 360, 390, 412, 430, 450, 480, 760, 1280])
    test(`keeps its height wherever the satellite goes at ${width} px, and nothing scrolls sideways`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      const figure = await open(page, 2)
      const seen: number[] = []
      const look = async (metres: string) => {
        await expect(readout(figure, distance)).toHaveText(`${metres}\u00a0m`)
        const { height, overflow } = await figure.evaluate((element) => ({
          // Firefox gives a height that differs in the seventh digit.
          height: Math.round(element.getBoundingClientRect().height),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }))
        expect(overflow, `${metres} m`).toBeLessThanOrEqual(0)
        seen.push(height)
      }
      await look('450')
      await send(figure, PHONE)
      await look('100')
      await send(figure, OFF_THE_SHEET)
      await look('1,136')
      expect(new Set(seen).size, seen.join(', ')).toBe(1)
    })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the satellite, the circle, the six phones on it and the words, and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-2')
      const stage = figure.locator('.stage-layout:visible')
      await expect(stage.locator('.handle-look')).toHaveCount(1)
      await expect(stage.locator('.stage circle')).toHaveCount(1)
      expect(await offCircle(figure)).toHaveLength(6)
      await expect(verdictOf(figure)).toHaveText(words.verdict)
      await expect(captionOf(figure)).toHaveText(words.caption({ time: '1,500', distance: '450\u00a0m' }))
      for (const control of await figure.locator('button, input, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})
// phone-location figure 2: end
// phone-location figure 3: begin
import { GROUND, SHEETS } from '@/content/phone-location/figures/circles-state'
import { phoneLocationFigure3 as words3 } from '@/strings/en'

test.describe('figure 3, Three circles, one point', () => {
  const handleOf = (figure: Locator, name: string) => figure.getByRole('slider', { name, exact: true })
  const satelliteC = words3.satellite('C')
  const miss = (figure: Locator) => readout(figure, words3.miss)
  /** The dashed phone at the second crossing, and the stroke that rules it out. */
  const dashed = (figure: Locator) => figure.locator('.stage-layout:visible .mark .line-past')
  const stroke = (figure: Locator) => figure.locator('.stage-layout:visible .mark .line-context')
  /** The line through the three satellites. */
  const lineUp = (figure: Locator) => figure.locator('.stage-layout:visible .stage .line-context')
  /** Drags a thing to a place on the ground, in metres. Both drawings then show the same. */
  const send = (figure: Locator, name: string, x: number, y: number, options?: { release: boolean }) =>
    drag(figure, handleOf(figure, name), toStage(SHEETS[layoutOf(figure.page())], { x, y }), options)
  /** Presses an arrow key for a way on the ground, which a phone shows turned a quarter anticlockwise. */
  async function press(page: Page, way: 'right' | 'up' | 'down', times = 1, far = false) {
    const keys = layoutOf(page) === 'wide' ? { right: 'Right', up: 'Up', down: 'Down' } : { right: 'Up', up: 'Left', down: 'Right' }
    for (let i = 0; i < times; i++) await page.keyboard.press(`${far ? 'Shift+' : ''}Arrow${keys[way]}`)
  }

  async function isAtRest(figure: Locator) {
    await expect(verdictOf(figure)).toHaveText(words3.verdict['one-place'])
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(miss(figure)).toHaveText('413\u00a0m')
    await expect(captionOf(figure)).toHaveText(words3.caption['one-place']('413\u00a0m'))
    await expect(dashed(figure)).toHaveCount(1)
    await expect(stroke(figure)).toHaveCount(1)
    await expect(lineUp(figure)).toHaveCount(0)
  }

  test('leaves two places once satellite C is dragged onto the line of A and B, and one again when it leaves', async ({ page }) => {
    const figure = await open(page, 3)
    await isAtRest(figure)
    // At rest and later the only yellow is on the three hubs and under the phone.
    await expect(figure.locator('.stage-layout .live')).toHaveCount(4)

    // 40, -93 is on the line. The mouse lets go a few metres off it, and C lands on it all the same.
    await send(figure, satelliteC, 40, -86, { release: false })
    await expect(verdictOf(figure)).toHaveText(words3.verdict['two-places'])
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'fault')
    await expect(miss(figure)).toHaveText('0\u00a0m')
    await expect(captionOf(figure)).toHaveText(words3.caption['two-places']())
    await expect(lineUp(figure)).toHaveCount(1)
    await expect(dashed(figure)).toHaveCount(1)
    await expect(stroke(figure)).toHaveCount(0)
    await expect(figure.locator('.stage-layout .live')).toHaveCount(4)
    await expect(spokenBy(figure)).toBeEmpty()

    await page.mouse.up()
    await expect(spokenBy(figure)).toHaveText('Two places fit. Circle C misses by 0 metres.')
    // The second press is still within reach of the line, which must not take C back.
    for (const metres of [/^1[789]\u00a0m$/, /^3[678]\u00a0m$/, /^5[567]\u00a0m$/]) {
      await press(page, 'down')
      await expect(verdictOf(figure)).toHaveText(words3.verdict['one-place'])
      await expect(miss(figure)).toHaveText(metres)
    }
    await expect(lineUp(figure)).toHaveCount(0)

    await reset(figure)
    await isAtRest(figure)
    await expect(handleOf(figure, words3.satellite('A'))).toBeFocused()
  })

  test('gets there with the arrow keys too, 100 m at a time with Shift', async ({ page }) => {
    const figure = await open(page, 3)
    const handle = handleOf(figure, satelliteC)
    await expect(handle).toHaveAttribute('aria-valuetext', words3.fromPhone('289 metres'))
    await handle.focus()
    await press(page, 'right', 1, true)
    await press(page, 'up', 4, true)
    await expect(verdictOf(figure)).toHaveText(words3.verdict['one-place'])
    await expect(miss(figure)).toHaveText('147\u00a0m')
    await press(page, 'up', 1, true)
    await expect(verdictOf(figure)).toHaveText(words3.verdict['two-places'])
    await expect(miss(figure)).toHaveText('0\u00a0m')
    await expect(handle).toHaveAttribute('aria-valuetext', words3.fromPhone('278 metres'))
    await expect(handleOf(figure, words3.phone)).toHaveAttribute('aria-valuetext', words3.fromSatellites(['439 metres', '510 metres', '278 metres']))
    await expect(figure.locator('.stage')).toHaveAccessibleName(words3.description['two-places']('415 metres'))
    await press(page, 'down')
    await expect(verdictOf(figure)).toHaveText(words3.verdict['one-place'])
    await expect(captionOf(figure)).toHaveText(words3.caption['one-place']('15\u00a0m'))
  })

  test('says so when all four stand in one line and the circles only touch', async ({ page }) => {
    const figure = await open(page, 3)
    await handleOf(figure, satelliteC).focus()
    await press(page, 'right', 1, true)
    await press(page, 'up', 4, true)
    await press(page, 'up', 6)
    await handleOf(figure, words3.satellite('B')).focus()
    await press(page, 'down', 4)
    await expect(verdictOf(figure)).toHaveText(words3.verdict['two-places'])
    await handleOf(figure, words3.phone).focus()
    await press(page, 'up', 1, true)
    await press(page, 'up', 8)
    await expect(verdictOf(figure)).toHaveText(words3.verdict.touch)
    await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(captionOf(figure)).toHaveText(words3.caption.touch())
  })

  test('keeps the four apart, wherever one is dragged', async ({ page }) => {
    const figure = await open(page, 3)
    const phone = handleOf(figure, words3.phone)
    // Onto satellite A, from the right: it stops 125 m short.
    await send(figure, words3.phone, -420, -60)
    await expect(phone).toHaveAttribute('aria-valuetext', /^125 metres from A, /)
    await expect(verdictOf(figure)).toHaveText(words3.verdict['one-place'])
    // Far off the drawing it stops at the edge of the ground.
    await send(figure, words3.satellite('B'), 900, 700)
    const { x, y } = toStage(SHEETS[layoutOf(page)], GROUND.half)
    const place = handleOf(figure, words3.satellite('B')).locator('..')
    const placeOf = (name: string) => place.evaluate((element, name) => Math.round(Number(element.style.getPropertyValue(name))), name)
    await expect.poll(() => placeOf('--x')).toBe(Math.round(x))
    await expect.poll(() => placeOf('--y')).toBe(Math.round(y))
  })

  test('Reset puts everything back', async ({ page }) => {
    const figure = await open(page, 3)
    const before = await drawn(figure)
    await send(figure, words3.phone, 300, 200)
    await send(figure, words3.satellite('A'), -200, 300)
    expect(await drawn(figure)).not.toBe(before)
    await reset(figure)
    await expect(handleOf(figure, words3.satellite('A'))).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('keeps its height in every state, and nothing scrolls sideways', async ({ page }) => {
    const figure = await open(page, 3)
    for (const width of [340, 360, 390, 412, 430, 480, 760, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await expect(figure.locator('.stage-layout')).toHaveClass(new RegExp(`stage-${width < 700 ? 'narrow' : 'wide'}`))
      await reset(figure)
      const seen = new Map<string, number>()
      const look = async (name: string, caption: string | RegExp) => {
        await expect(captionOf(figure)).toHaveText(caption)
        const { height, overflow } = await figure.evaluate((element) => ({
          height: Math.round(element.getBoundingClientRect().height),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }))
        expect(overflow, `${width} px, ${name}`).toBeLessThanOrEqual(0)
        seen.set(name, height)
      }
      const { caption } = words3
      await look('one place', caption['one-place']('413\u00a0m'))
      // 200 m on, the phone stands 8 m from the line of A and B.
      await handleOf(figure, words3.phone).focus()
      await press(page, 'up', 2, true)
      await look('close', caption.close())
      await reset(figure)
      await handleOf(figure, satelliteC).focus()
      await press(page, 'right', 1, true)
      await press(page, 'up', 4, true)
      await press(page, 'up', 6)
      await handleOf(figure, words3.satellite('B')).focus()
      await press(page, 'down', 4)
      await look('two places', caption['two-places']())
      await handleOf(figure, words3.phone).focus()
      await press(page, 'up', 1, true)
      await press(page, 'up', 8)
      await look('touch', caption.touch())
      await reset(figure)
      // The other end of the readout from the 0 m above: A and B close to the top of the ground, and their second crossing far off it.
      await send(figure, words3.satellite('A'), -200, -400)
      await send(figure, words3.satellite('B'), 200, -400)
      await look('four digits', /^Circles A and B cross in two places, but circle C misses the second one by 1,0\d\d\u00a0m, which leaves one\.$/)
      expect(new Set(seen.values()).size, `${width} px: ${JSON.stringify([...seen])}`).toBe(1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the three circles, the place ruled out and the words, and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-3')
      await expect(figure.locator('.stage-layout:visible .stage circle')).toHaveCount(3)
      await expect(figure.locator('.stage-layout:visible .handle-look')).toHaveCount(4)
      await isAtRest(figure)
      for (const control of await figure.locator('button, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})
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

  /** How far the measured circle passes from the nearest balloon that isn't its own, in drawing units. A balloon is 9 px in radius. */
  const roomForBalloons = (figure: Locator) =>
    drawing(figure).evaluate((stage) => {
      const circle = stage.querySelector('.stage circle:not(.line-past)')!
      const [x, y, r] = ['cx', 'cy', 'r'].map((name) => Number(circle.getAttribute(name))) as [number, number, number]
      const others = [...stage.querySelectorAll<HTMLElement>('.stage-mark:has(.balloon)')].filter(({ textContent }) => textContent !== '2')
      const place = (balloon: HTMLElement) => ['--x', '--y'].map((name) => Number(balloon.style.getPropertyValue(name))) as [number, number]
      return Math.min(...others.map(place).map(([a, b]) => Math.abs(Math.hypot(a - x, b - y) - r)))
    })

  for (const width of [340, 360, 390, 412, 430, 480, 760, 1280])
    test(`keeps its height all along the slider at ${width} px, scrolls nothing sideways and runs its circle behind no balloon`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      const figure = await open(page, 4)
      const seen = new Map<number, number>()
      // One place for each verdict, and the numbers with the most digits.
      const places = [0, 1, 9, 20, 30, 166, 200, 288, 400, 500, 688, 888, 1000]
      for (const place of places) {
        await sliderOf(figure).fill(String(place))
        await expect(sliderOf(figure)).toHaveAttribute('aria-valuetext', new RegExp(`^${place.toLocaleString('en')}\u00a0`))
        const { height, overflow } = await figure.evaluate((element) => ({
          height: Math.round(element.getBoundingClientRect().height),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }))
        expect(overflow, `at ${place}`).toBeLessThanOrEqual(0)
        expect(await roomForBalloons(figure), `at ${place}`).toBeGreaterThan(12)
        seen.set(place, height)
      }
      expect(new Set(seen.values()).size, JSON.stringify([...seen])).toBe(1)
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
import { phoneLocationFigure5 as clockWords } from '@/strings/en'

test.describe('figure 5, Fix the phone’s clock', () => {
  const { verdict, caption, miss, readout: each, slider, solve, solved } = clockWords
  /** The numbers here are pinned in tests/gps/essay.test.ts. */
  const metres = (value: number) => `${value}\u00a0m`
  const sliderOf = (figure: Locator) => figure.getByRole('slider', { name: slider.label, exact: true })
  const solveOf = (figure: Locator) => figure.getByRole('button', { name: solve, exact: true })
  const dotOf = (figure: Locator) => figure.locator('.stage-layout:visible .live')
  const isAt = (figure: Locator, billionths: number | string) =>
    expect(sliderOf(figure)).toHaveAttribute('aria-valuetext', `${billionths}\u00a0${slider.unit}`)

  async function isAtRest(figure: Locator) {
    await expect(verdictOf(figure)).toHaveText(verdict['too-big'])
    await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(readout(figure, each)).toHaveText(miss['too-big'](metres(150)))
    await expect(captionOf(figure)).toHaveText(caption.start({ off: '0', miss: metres(150) }))
    await isAt(figure, 0)
    // Nothing on the map can be dragged, so nothing on it is yellow.
    await expect(dotOf(figure)).toHaveCount(0)
  }

  async function isSolved(figure: Locator) {
    await expect(captionOf(figure)).toHaveText(caption.solved({ off: '500', miss: '' }))
    await expect(verdictOf(figure)).toHaveText(verdict.meet)
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(readout(figure, each)).toHaveText(miss.meet())
    await isAt(figure, 500)
    await expect(sliderOf(figure)).toHaveValue('500')
    await expect(dotOf(figure)).toHaveCount(1)
    await expect(figure.locator('.stage-layout:visible .stage-mark .line-past')).toHaveCount(3)
  }

  test('has the three circles meet at 500 billionths, and at neither place beside it, by the arrow keys', async ({ page }) => {
    const figure = await open(page, 5)
    await isAtRest(figure)
    const lines = figure.locator('.stage-label').filter({ hasText: metres(150) })
    await expect(lines).toHaveCount(3)

    await sliderOf(figure).focus()
    for (let press = 1; press <= 24; press++) await page.keyboard.press('ArrowRight')
    await isAt(figure, 480)
    await expect(verdictOf(figure)).toHaveText(verdict['too-big'])
    await expect(readout(figure, each)).toHaveText(miss['too-big'](metres(6)))
    await expect(captionOf(figure)).toHaveText(caption['too-big']({ off: '480', miss: metres(6) }))

    await page.keyboard.press('ArrowRight')
    await isAt(figure, 500)
    await expect(verdictOf(figure)).toHaveText(verdict.meet)
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(readout(figure, each)).toHaveText(miss.meet())
    await expect(captionOf(figure)).toHaveText(caption.meet({ off: '500', miss: '' }))
    await expect(dotOf(figure)).toHaveCount(1)
    await expect(spokenBy(figure)).toHaveText('The circles meet. Each circle just right.')

    await page.keyboard.press('ArrowRight')
    await expect(verdictOf(figure)).toHaveText(verdict['too-small'])
    await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(readout(figure, each)).toHaveText(miss['too-small'](metres(6)))
    await expect(captionOf(figure)).toHaveText(caption['too-small']({ off: '520', miss: metres(6) }))
    await expect(dotOf(figure)).toHaveCount(0)
    await expect(spokenBy(figure)).toHaveText('The circles are too small. Each circle 6 metres too small.')
  })

  test('shrinks the circles while the slider is dragged, before it is let go', async ({ page }) => {
    const figure = await open(page, 5)
    const range = sliderOf(figure)
    await range.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const circle = figure.locator('.stage-layout:visible .stage circle').first()
    const radius = async () => Number(await circle.getAttribute('r'))
    const before = await radius()
    const { x, y, width, height } = (await range.boundingBox())!
    await page.mouse.move(x + 12, y + height / 2)
    await page.mouse.down()
    await page.mouse.move(x + width * 0.3, y + height / 2, { steps: 5 })
    await expect(verdictOf(figure)).toHaveText(verdict['too-big'])
    await expect(readout(figure, each)).toHaveText(/^[567]\d\u00a0m too big$/)
    expect(await radius()).toBeLessThan(before - 10)
    // Past the end of the slider, where a pixel of rounding makes no difference.
    await page.mouse.move(x + width + 20, y + height / 2, { steps: 5 })
    await isAt(figure, '1,000')
    await expect(verdictOf(figure)).toHaveText(verdict['too-small'])
    await expect(readout(figure, each)).toHaveText(miss['too-small'](metres(150)))
    await expect(spokenBy(figure)).toBeEmpty()
    await page.mouse.up()
    await expect(spokenBy(figure)).toHaveText('The circles are too small. Each circle 150 metres too small.')
  })

  test('solves by itself in three tries, taking off too much first, and is quiet until it has the answer', async ({ page }) => {
    const figure = await open(page, 5)
    /** Every caption and every announcement that comes by, in order. */
    const seen = await figure.evaluateHandle((element) => {
      const log = { captions: [] as string[], spoken: [] as string[] }
      const [line, region] = [element.querySelector('p.figure-caption')!, element.querySelector('[role=status]')!]
      const note = () => {
        for (const [list, text] of [[log.captions, line.textContent], [log.spoken, region.textContent]] as const)
          if (text && list.at(-1) !== text) list.push(text)
      }
      note()
      new MutationObserver(note).observe(element, { subtree: true, childList: true, characterData: true })
      return log
    })
    // From wherever the slider stands, it starts over with the clock uncorrected.
    await sliderOf(figure).focus()
    await page.keyboard.press('End')
    await expect(spokenBy(figure)).not.toBeEmpty()
    await solveOf(figure).click()
    await expect(captionOf(figure)).toHaveText(caption.guess())
    await isAt(figure, 0)
    // Three steps, 1.5 s apart.
    await expect(captionOf(figure)).toHaveText(caption.solved({ off: '500', miss: '' }), { timeout: 15_000 })
    await isSolved(figure)
    const answer = `${solved('500')}. Each circle just right.`
    await expect(spokenBy(figure)).toHaveText(answer)

    const { captions, spoken } = await seen.jsonValue()
    expect(captions.slice(-4)).toEqual([
      caption.guess(),
      caption['first-try']({ off: '606', miss: '' }),
      caption['next-try']({ off: '524', miss: '' }),
      caption.solved({ off: '500', miss: '' }),
    ])
    expect(spoken).toEqual(['The circles are too small. Each circle 150 metres too small.', answer])

    // With reduced motion it is there at once, on the same drawing.
    const ran = await drawn(figure)
    await reset(figure)
    await isAtRest(figure)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await solveOf(figure).click()
    await isSolved(figure)
    await expect.poll(() => drawn(figure)).toBe(ran)
  })

  test('stops solving where it is when the reader takes the slider, or scrolls the figure away', async ({ page }) => {
    const figure = await open(page, 5)
    await solveOf(figure).click()
    await expect(captionOf(figure)).toHaveText(caption.guess())
    await sliderOf(figure).focus()
    await page.keyboard.press('ArrowRight')
    const by20 = caption['too-big']({ off: '20', miss: metres(144) })
    await expect(captionOf(figure)).toHaveText(by20)
    await expect(dotOf(figure)).toHaveCount(0)
    // As long as a step takes, and a bit.
    await page.waitForTimeout(1800)
    await expect(captionOf(figure)).toHaveText(by20)

    await solveOf(figure).click()
    await expect(captionOf(figure)).toHaveText(caption.guess())
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    // It says where it has stopped, which it would not do in the middle of a run.
    await expect(spokenBy(figure)).toHaveText(/too big\.\u00a0?$/)
    await page.waitForTimeout(1800)
    await figure.scrollIntoViewIfNeeded()
    await expect(captionOf(figure)).toHaveText(caption.guess())
  })

  test('Reset puts everything back, also in the middle of solving, and moves the focus to the slider', async ({ page }) => {
    const figure = await open(page, 5)
    const before = await drawn(figure)
    await solveOf(figure).click()
    await expect(captionOf(figure)).toHaveText(caption['first-try']({ off: '606', miss: '' }))
    await reset(figure)
    await isAtRest(figure)
    await expect(sliderOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
    await page.waitForTimeout(1800)
    await isAtRest(figure)
  })

  for (const width of [340, 360, 390, 412, 430, 480, 760, 1280])
    test(`keeps its height in every state at ${width} px, and nothing scrolls sideways`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height: 800 })
      const figure = await open(page, 5)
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
      await sliderOf(figure).focus()
      await page.keyboard.press('ArrowRight')
      await expect(captionOf(figure)).toHaveText(caption['too-big']({ off: '20', miss: metres(144) }))
      await look('too big')
      await page.keyboard.press('End')
      await expect(verdictOf(figure)).toHaveText(verdict['too-small'])
      await look('too small')
      await solveOf(figure).click()
      await isSolved(figure)
      await look('solved')
      await sliderOf(figure).focus()
      await page.keyboard.press('ArrowLeft')
      await page.keyboard.press('ArrowRight')
      await expect(captionOf(figure)).toHaveText(caption.meet({ off: '500', miss: '' }))
      await look('meet')
      await page.keyboard.press('ArrowRight')
      await expect(readout(figure, each)).toHaveText(miss['too-small'](metres(6)))
      await look('6 m too small')
      expect(new Set(seen.values()).size, JSON.stringify([...seen])).toBe(1)
    })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the three circles running past the phone, the words, and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-5')
      const stage = figure.locator('.stage-layout:visible')
      await expect(stage.locator('.stage circle')).toHaveCount(3)
      await expect(stage.locator('.stage-label').filter({ hasText: metres(150) })).toHaveCount(3)
      await expect(verdictOf(figure)).toHaveText(verdict['too-big'])
      await expect(captionOf(figure)).toHaveText(caption.start({ off: '0', miss: metres(150) }))
      for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
    })
  })
})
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
import { SHEETS as CITY_SHEETS } from '@/content/phone-location/figures/city-state'
import { phoneLocationFigure7 } from '@/strings/en'

test.describe('figure 7, Walk into the city', () => {
  const { phone, verdict, readouts, caption, detour } = phoneLocationFigure7
  /** The numbers here are pinned in tests/gps/essay.test.ts. */
  const says = { heard: 0, total: 6, late: 0, blocked: 0, opening: { heard: '', late: '' }, miss: '', reach: '', alone: '' }
  const phoneOf = (figure: Locator) => figure.getByRole('slider', { name: phone.name, exact: true })
  const helpOf = (figure: Locator) => figure.getByRole('switch', { name: phoneLocationFigure7.help, exact: true })
  const reflectionsOf = (figure: Locator) => figure.getByRole('switch', { name: phoneLocationFigure7.reflections, exact: true })
  const balloons = (figure: Locator) => figure.locator('.stage-layout:visible .balloon')
  /** Drags the phone to a place on the map, in metres, which is the same place on both drawings. */
  const send = (figure: Locator, x: number, y: number, options?: { release: boolean }) =>
    drag(figure, phoneOf(figure), toStage(CITY_SHEETS[layoutOf(figure.page())], { x, y }), options)
  /** Walks so many metres with the arrow keys, into the city and across the street, in steps of 20 m and then of 2. */
  const walk = async (figure: Locator, into: number, across = 0) => {
    const isWide = layoutOf(figure.page()) === 'wide'
    await phoneOf(figure).focus()
    for (const [metres, there, back] of [
      [into, isWide ? 'ArrowRight' : 'ArrowUp', isWide ? 'ArrowLeft' : 'ArrowDown'],
      [across, isWide ? 'ArrowDown' : 'ArrowRight', isWide ? 'ArrowUp' : 'ArrowLeft'],
    ] as const) {
      const key = metres < 0 ? back : there
      for (let left = Math.abs(metres); left >= 20; left -= 20) await figure.page().keyboard.press(`Shift+${key}`)
      for (let left = Math.abs(metres) % 20; left > 0; left -= 2) await figure.page().keyboard.press(key)
    }
  }
  /** Everything the readouts say. */
  const reads = async (figure: Locator, now: keyof typeof verdict, heard: number, miss: string | RegExp, reach: string | RegExp) => {
    await expect(verdictOf(figure)).toHaveText(verdict[now])
    const tone = { close: 'pass', off: null }[now as string]
    if (tone === null) await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    else await expect(verdictOf(figure)).toHaveAttribute('data-tone', tone ?? 'fault')
    await expect(readout(figure, readouts.heard)).toHaveText(readouts.of(heard, 6))
    await expect(readout(figure, readouts.miss)).toHaveText(miss)
    await expect(readout(figure, readouts.reach)).toHaveText(reach)
  }
  async function isAtRest(figure: Locator) {
    await reads(figure, 'jumped', 4, '32\u00a0m', '55\u00a0m')
    await expect(captionOf(figure)).toHaveText(caption.start({ ...says, miss: '32\u00a0m' }))
    await expect(helpOf(figure)).not.toBeChecked()
    await expect(reflectionsOf(figure)).toBeChecked()
  }

  test('loses signals and throws the dot far off while the phone is dragged between the buildings, and the help brings it back', async ({ page }) => {
    const figure = await open(page, 7)
    await isAtRest(figure)
    // At rest the only yellow on the drawing is under the phone.
    await expect(figure.locator('.stage-layout .live')).toHaveCount(1)
    await expect(balloons(figure)).toHaveText(['1', '2', '3'])

    await send(figure, 246, 180, { release: false })
    // A metre of rounding across the street moves this by three.
    await reads(figure, 'jumped', 3, /^9[3-9]\u00a0m$/, /^1[34]\d\u00a0m$/)
    await expect(captionOf(figure)).toHaveText(/^One signal arrives late off a wall, and the dot is 9[3-9]\u00a0m off\.$/)
    await expect(figure.locator('.stage-layout .live')).toHaveCount(2)
    await expect(spokenBy(figure)).toBeEmpty()
    await page.mouse.up()
    await expect(spokenBy(figure)).toHaveText(/^The dot has jumped\. Signals heard 3 of 6\. Dot off by 9[3-9] metres\. Uncertainty 1[34]\d metres\.$/)

    await helpOf(figure).click()
    await reads(figure, 'off', 3, '19\u00a0m', '45\u00a0m')
    await expect(captionOf(figure)).toHaveText(/^With the help the dot is 19\u00a0m off, and without it 9[3-9]\u00a0m\.$/)
    await expect(figure.locator('.stage circle')).toHaveCount(1)
    await expect(balloons(figure)).toHaveText(['1', '2', '3', '4'])

    await reset(figure)
    await isAtRest(figure)
    await expect(phoneOf(figure)).toBeFocused()
  })

  test('gets there with the keyboard too, and has no fix without the help once the walls reflect nothing', async ({ page }) => {
    const figure = await open(page, 7)
    await expect(phoneOf(figure)).toHaveAttribute('aria-valuetext', phone.at(4, 6, '32 metres'))
    await walk(figure, 80)
    await reads(figure, 'jumped', 3, '96\u00a0m', '138\u00a0m')
    await expect(captionOf(figure)).toHaveText(caption.late({ ...says, late: 1, opening: { heard: '', late: 'One' }, miss: '96\u00a0m' }))
    await expect(phoneOf(figure)).toHaveAttribute('aria-valuetext', phone.at(3, 6, '96 metres'))
    await expect(figure.locator('.stage-label').filter({ hasText: detour('37\u00a0m') })).toHaveCount(1)

    await page.keyboard.press('Tab')
    await expect(helpOf(figure)).toBeFocused()
    await page.keyboard.press('Space')
    await reads(figure, 'off', 3, '19\u00a0m', '45\u00a0m')
    await expect(captionOf(figure)).toHaveText(caption.help({ ...says, miss: '19\u00a0m', alone: '96\u00a0m' }))

    await page.keyboard.press('Tab')
    await expect(reflectionsOf(figure)).toBeFocused()
    await page.keyboard.press('Space')
    await reads(figure, 'off', 2, '12\u00a0m', '49\u00a0m')
    await expect(captionOf(figure)).toHaveText(caption['help-needed']({ ...says, miss: '12\u00a0m' }))

    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Space')
    await reads(figure, 'no-fix', 2, readouts.none, readouts.none)
    await expect(captionOf(figure)).toHaveText(caption['too-few']({ ...says, heard: 2 }))
    await expect(phoneOf(figure)).toHaveAttribute('aria-valuetext', phone.at(2, 6, null))
    await expect(figure.locator('.stage')).toHaveAccessibleName(/those from C and E arrive straight and those from A, B, D and F are stopped by buildings\. There is no dot/)
    // The help alone knows a place, so without it there is neither a dot nor an oval.
    await expect(figure.locator('.stage ellipse')).toHaveCount(0)
    await expect(figure.locator('.stage-layout .live')).toHaveCount(1)
  })

  test('hears nothing inside a building: six hatched satellites, six crosses and no dot', async ({ page }) => {
    const figure = await open(page, 7)
    await send(figure, 200, 120)
    await reads(figure, 'no-fix-indoors', 0, readouts.none, readouts.none)
    await expect(captionOf(figure)).toHaveText(caption.indoors())
    await expect(figure.locator('.stage-layout pattern')).toHaveCount(6)
    await expect(figure.locator('.stage-layout .stage-mark.fault')).toHaveCount(6)
    await helpOf(figure).click()
    await reads(figure, 'off', 0, '24\u00a0m', '49\u00a0m')
    await expect(captionOf(figure)).toHaveText(caption['help-only']({ ...says, miss: '24\u00a0m' }))
  })

  test('is wrong without knowing it where late signals push the dot off the map, and an arrow shows the way there', async ({ page }) => {
    const figure = await open(page, 7)
    await walk(figure, 54, -40)
    await reads(figure, 'wrong', 3, '171\u00a0m', '95\u00a0m')
    await expect(captionOf(figure)).toHaveText(caption.outside({ ...says, late: 2, miss: '171\u00a0m' }))
    await expect(figure.locator('.stage-layout .live')).toHaveCount(1)
    await expect(balloons(figure).filter({ hasText: '1' })).toHaveCount(1)
  })

  test('Reset puts everything back, and the dashed ring at the first place goes', async ({ page }) => {
    const figure = await open(page, 7)
    const before = await drawn(figure)
    await walk(figure, 104)
    await helpOf(figure).click()
    await reflectionsOf(figure).click()
    await expect(figure.locator('.stage-layout .line-past')).toHaveCount(1)
    await reset(figure)
    await expect(phoneOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  for (const width of [340, 360, 412, 430, 480, 760, 1280])
    test(`keeps its height in every state at ${width} px, and nothing scrolls sideways`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      const figure = await open(page, 7)
      const seen = new Map<string, number>()
      const look = async (now: keyof typeof verdict, name: string) => {
        await expect(verdictOf(figure), `${width} px, ${name}`).toHaveText(verdict[now])
        const { height, overflow } = await figure.evaluate((element) => ({
          // Firefox gives a height that differs in the seventh digit.
          height: Math.round(element.getBoundingClientRect().height),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }))
        expect(overflow, `${width} px, ${name}`).toBeLessThanOrEqual(0)
        seen.set(name, height)
      }
      await look('jumped', 'start')
      await walk(figure, 80)
      await look('jumped', 'late')
      await walk(figure, 24)
      await look('close', 'five late')
      await walk(figure, -50, -40)
      await look('wrong', 'outside')
      await helpOf(figure).click()
      await look('wrong', 'help')
      await reflectionsOf(figure).click()
      await helpOf(figure).click()
      await walk(figure, 26, 40)
      await look('no-fix', 'too few')
      await walk(figure, -46, -60)
      await look('no-fix-indoors', 'indoors')
      await helpOf(figure).click()
      await look('off', 'help only')
      expect(new Set(seen.values()).size, `${width} px: ${JSON.stringify([...seen])}`).toBe(1)
    })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the street corner, the signals, the dot in its oval and the caption, and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-7')
      const stage = figure.locator('.stage-layout:visible')
      await expect(stage.locator('.handle-look')).toHaveCount(1)
      await expect(stage.locator('.stage rect')).toHaveCount(4)
      await expect(stage.locator('ellipse')).toHaveCount(1)
      await expect(stage.locator('.stage-mark.fault')).toHaveCount(2)
      await expect(verdictOf(figure)).toHaveText(verdict.jumped)
      await expect(captionOf(figure)).toHaveText(caption.start({ ...says, miss: '32\u00a0m' }))
      for (const control of await figure.locator('button, input, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})
// phone-location figure 7: end
