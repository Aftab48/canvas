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
