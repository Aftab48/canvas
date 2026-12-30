import type { Locator, Page } from '@playwright/test'
import { contentsRows } from '@/content'
import { meta } from '@/content/lift/meta'
import { liftFigure1 } from '@/strings/en'
import { expect, test } from './test'

const ESSAY = '/lift'

/** Opens the essay, scrolls to a figure and waits until React runs it. */
async function open(page: Page, n: number) {
  await page.goto(ESSAY)
  const figure = page.locator(`#figure-${n}`)
  await figure.scrollIntoViewIfNeeded()
  await expect(page.locator(`[data-figure="lift/${n}"]`)).toHaveAttribute('data-live', 'true')
  return figure
}

const verdictOf = (figure: Locator) => figure.locator('.verdict')
const readout = (figure: Locator, label: string) => figure.locator('.readout').filter({ hasText: label }).locator('output')
const spokenBy = (figure: Locator) => figure.locator('[role=status]')
const captionOf = (figure: Locator) => figure.locator('p.figure-caption')
const button = (figure: Locator, name: string) => figure.getByRole('button', { name, exact: true })
const knobOf = (figure: Locator) => figure.getByRole('slider', { name: 'Time', exact: true })
/** Yellow on the drawing, the handle of the clock included. */
const yellow = (figure: Locator) => figure.locator('.stage-layout:visible > :not(.stage-old) .live')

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

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Takes the page’s clock away from it, so that a run goes on only when the test says so, and then in one leap. */
async function holdClock(page: Page) {
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(1000)
}

test.describe('figure 1, Press the button', () => {
  const { verdict, caption, readouts, rules, first, empty, description, pressUp, pressDown, next } = liftFigure1
  const S = '\u00a0s'
  const ruleOf = (figure: Locator, rule: keyof typeof rules) => figure.getByRole('radio', { name: rules[rule], exact: true })
  const label = (figure: Locator, text: string) => figure.locator('.stage-layout:visible .stage-label').getByText(text, { exact: true })

  /** What tests/lift/essay.test.ts pins for each way, once the clock has been through it. */
  async function expectArrived(figure: Locator, key: keyof typeof verdict, you: number, other: number) {
    await expect(verdictOf(figure)).toHaveText(verdict[key])
    await expect(readout(figure, readouts.you)).toHaveText(readouts.after(`${you}${S}`))
    await expect(readout(figure, readouts.other)).toHaveText(readouts.after(`${other}${S}`))
    await expect(captionOf(figure)).toHaveText(caption[key])
    await expect(figure.getByRole('img')).toHaveAccessibleName(description[key])
  }

  test('goes past you on the way up, and a lift that stops for you gets you there in the same second', async ({ page }) => {
    const figure = await open(page, 1)
    await expect(verdictOf(figure)).toHaveText(verdict.start)
    await expect(yellow(figure)).toHaveCount(0)
    await expect(button(figure, next.moment)).toBeDisabled()
    await expect(label(figure, empty)).toBeVisible()

    await button(figure, pressUp).click()
    await expect(label(figure, empty)).toHaveCount(0)
    // The button on the landing and the handle of the clock.
    await expect(yellow(figure)).toHaveCount(2)
    for (const [at, other] of [[12, readouts.notYet], [21, readouts.after(`21${S}`)], [38, readouts.after(`21${S}`)]] as const) {
      await button(figure, next.moment).click()
      await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', `${at} seconds`)
      await expect(verdictOf(figure)).toHaveText(verdict.running)
      await expect(readout(figure, readouts.you)).toHaveText(readouts.notYet)
      await expect(readout(figure, readouts.other)).toHaveText(other)
    }
    await expect(label(figure, first.pass(`12${S}`))).toBeVisible()
    await button(figure, next.moment).click()
    await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', '57 seconds')
    await expectArrived(figure, 'passed', 57, 21)

    await ruleOf(figure, 'nearest').check()
    await expect(verdictOf(figure)).toHaveText(verdict.running)
    for (const at of [15, 32, 57]) {
      await button(figure, next.moment).click()
      await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', `${at} seconds`)
    }
    await expectArrived(figure, 'same', 57, 32)
    await expect(label(figure, first.open(`15${S}`))).toBeVisible()
    // The other way up is still there, dashed.
    await expect(figure.locator('.stage-sheet:not(.stage-old):visible .line-past')).toHaveCount(1)
  })

  test('is worked with the keys alone, and reads out each moment', async ({ page }) => {
    const figure = await open(page, 1)
    await button(figure, pressUp).press('Enter')
    await button(figure, next.moment).press('Enter')
    await expect(spokenBy(figure)).toHaveText(`12 seconds. The lift goes past you. ${verdict.running}.`)
    await button(figure, next.moment).press('Enter')
    await expect(spokenBy(figure)).toHaveText(
      `21 seconds. The doors open on the ground floor. The other passenger gets out. ${verdict.running}. ${readouts.other} after 21 seconds.`,
    )
    const knob = knobOf(figure)
    for (const [key, at] of [['ArrowRight', 22], ['Shift+ArrowRight', 32], ['ArrowLeft', 31], ['Home', 0], ['End', 58]] as const) {
      await knob.press(key)
      await expect(knob).toHaveAttribute('aria-valuetext', `${at} seconds`)
    }
    await expectArrived(figure, 'passed', 57, 21)

    await button(figure, pressDown).press('Enter')
    for (let i = 0; i < 2; i++) await button(figure, next.moment).press('Enter')
    await expect(spokenBy(figure)).toHaveText(new RegExp(`^32 seconds\\. The doors open on the ground floor\\. You and the other passenger get out\\. ${verdict.down}\\.`))
    await expectArrived(figure, 'down', 32, 32)
    await expect(knob).toHaveAttribute('aria-valuetext', '32 seconds')

    await button(figure, pressUp).press('Enter')
    await ruleOf(figure, 'collective').press('ArrowRight')
    await expect(ruleOf(figure, 'nearest')).toBeChecked()
    for (let i = 0; i < 3; i++) await button(figure, next.moment).press('Enter')
    await expectArrived(figure, 'same', 57, 32)
  })

  test('runs to its end by itself, keeps quiet on the way, and says what came of it', async ({ page }) => {
    test.slow()
    const figure = await open(page, 1)
    const car = figure.locator('.stage-sheet:not(.stage-old):visible > g > g:last-child')
    const before = await car.getAttribute('transform')
    await button(figure, pressUp).click()
    await expect(button(figure, 'Pause')).toBeVisible()
    await expect.poll(() => car.getAttribute('transform')).not.toBe(before)
    await expect(spokenBy(figure)).toHaveText('')
    await expect(button(figure, 'Play')).toBeVisible({ timeout: 20_000 })
    await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', '58 seconds')
    await expectArrived(figure, 'passed', 57, 21)
    await expect(spokenBy(figure)).toHaveText(`${verdict.passed}. ${readouts.you} after 57 seconds. ${readouts.other} after 21 seconds.`)
  })

  test('stands where the reader takes hold of the clock while it runs, and goes on from where they leave it', async ({ page }) => {
    const figure = await open(page, 1)
    await figure.locator('.stage-layout:visible').evaluate((stage) => stage.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const knob = knobOf(figure)
    const words = figure.locator('.stage-layout:visible .label-large')
    const middle = async () => {
      const { x, y, width, height } = (await knob.boundingBox())!
      return [x + width / 2, y + height / 2] as const
    }
    /** The second on the drawing, which is also what the handle says when the clock stands between two of them. */
    const second = async () => {
      const printed = parseInt(await words.innerText())
      await expect(knob).toHaveAttribute('aria-valuetext', `${printed} seconds`)
      return printed
    }
    await holdClock(page)
    await button(figure, pressUp).click()
    const [start, y] = await middle()
    // Six times faster than life.
    await page.clock.fastForward(2000)
    await expect(words).toHaveText(/^1[12]\u00a0s$/)
    await expect(button(figure, 'Pause')).toBeVisible()
    const [held] = await middle()
    // A fifth of the axis.
    const axis = (held - start) * 5
    await page.mouse.move(held, y)
    await page.mouse.down()
    await expect(button(figure, 'Play')).toBeVisible()
    expect(await second()).toBeGreaterThan(10)
    await page.mouse.move(held + axis / 6, y, { steps: 5 })
    await expect(words).toHaveText(/^2[123]\u00a0s$/)
    await page.mouse.up()

    await button(figure, 'Play').click()
    await page.clock.fastForward(1000)
    await expect(words).toHaveText(/^2[789]\u00a0s$/)
    // A key while it runs starts from where the clock is, too, and goes to the next whole second.
    const before = parseInt(await words.innerText())
    await knob.press('ArrowRight')
    expect(await second()).toBe(before + 1)

    // A tap on the chart brings the clock there.
    await page.mouse.click(start + axis / 2, y - 150)
    await expect(knob).toHaveAttribute('aria-valuetext', /^(?:29|30|31) seconds$/)

    // As far as it goes is the very end, with you outside.
    const [last] = await middle()
    await page.mouse.move(last, y)
    await page.mouse.down()
    await page.mouse.move(start + axis * 1.2, y, { steps: 5 })
    await page.mouse.up()
    expect(await second()).toBe(58)
    await expect(label(figure, liftFigure1.you)).toBeVisible()
  })

  test('counts a way as seen once you have got there, even if the next one is chosen before the run is over', async ({ page }) => {
    const figure = await open(page, 1)
    await holdClock(page)
    await button(figure, pressUp).click()
    // Second 57.6 of 58.
    await page.clock.fastForward(9600)
    await expect(verdictOf(figure)).toHaveText(verdict.passed)
    await expect(button(figure, 'Pause')).toBeVisible()
    await ruleOf(figure, 'nearest').check()
    await expect(verdictOf(figure)).toHaveText(verdict.running)
    await page.clock.fastForward(10_000)
    await expectArrived(figure, 'same', 57, 32)
  })

  test('stops when it leaves the screen, and runs on in the other drawing when the window crosses 700 px', async ({ page }) => {
    const figure = await open(page, 1)
    await button(figure, pressUp).click()
    await expect(button(figure, 'Pause')).toBeVisible()
    await figure.evaluate((element) => (element.style.translate = '0 300vh'))
    await expect(button(figure, 'Play')).toHaveCount(1)
    const stood = await knobOf(figure).getAttribute('aria-valuetext')
    await figure.evaluate((element) => (element.style.translate = ''))
    await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', stood!)

    await button(figure, 'Play').click()
    await page.setViewportSize({ width: page.viewportSize()!.width < 700 ? 1000 : 500, height: 900 })
    await expect(button(figure, 'Pause')).toBeVisible()
    // The handle and the hairline of the pen are at one place again.
    await expect
      .poll(() =>
        figure.locator('.stage-layout:visible').evaluate((stage) => {
          const { left, width } = stage.getBoundingClientRect()
          const units = Number(getComputedStyle(stage).getPropertyValue('--stage-width'))
          const line = [...stage.querySelectorAll('.stage-sheet .line-detail')].find((path) => /^M[\d.]+ 34V/.test(path.getAttribute('d') ?? ''))
          const pen = (parseFloat(line!.getAttribute('d')!.slice(1)) * width) / units
          const knob = stage.querySelector('.time-knob')!.getBoundingClientRect().left - left
          return Math.abs(pen - knob) < 2
        }),
      )
      .toBe(true)
  })

  test('with reduced motion the whole line is there at once, and Next goes through its moments', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 1)
    await button(figure, pressUp).click()
    await expectArrived(figure, 'passed', 57, 21)
    await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', '58 seconds')
    await button(figure, next.moment).click()
    await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', '12 seconds')
    await ruleOf(figure, 'nearest').check()
    await expectArrived(figure, 'same', 57, 32)
  })

  test('Reset puts everything back, in the middle of a run too, and moves the focus to the first button', async ({ page }) => {
    const figure = await open(page, 1)
    const before = await drawn(figure)
    await button(figure, pressUp).click()
    for (let i = 0; i < 4; i++) await button(figure, next.moment).click()
    await ruleOf(figure, 'nearest').check()
    expect(await drawn(figure)).not.toBe(before)
    await button(figure, 'Reset').click()
    await expect(button(figure, pressUp)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('no state moves the page under it or makes it scroll sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 1)
    const { height } = page.viewportSize()!
    for (const width of [330, 340, 357, 360, 412, 430, 480, 645, 699, 760, 1280]) {
      await page.setViewportSize({ width, height })
      await button(figure, 'Reset').click()
      const heights = new Set<number>()
      const measure = async (key: keyof typeof caption) => {
        await expect(captionOf(figure)).toHaveText(caption[key])
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
      await measure('start')
      await button(figure, pressDown).click()
      await measure('down')
      await ruleOf(figure, 'nearest').check()
      await button(figure, pressUp).click()
      await measure('stopped')
      await ruleOf(figure, 'collective').check()
      await measure('same')
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })
})

test('the essay has its title, and its row on the contents page leads there and shows a still', async ({ page }) => {
  await page.goto('/')
  const at = contentsRows().findIndex(({ slug }) => slug === meta.slug)
  const row = page.locator('.contents-row').nth(at)
  await expect(row.locator('.contents-promise')).toHaveText(meta.promise)
  const still = row.locator('.contents-still')
  await expect(still).toBeVisible()
  await expect(still).toHaveAttribute('aria-hidden', 'true')
  // Nobody can grab anything here, and it has no words.
  await expect(still.locator('.live, text')).toHaveCount(0)
  await row.getByRole('link', { name: meta.title }).click()
  await expect(page).toHaveURL(ESSAY)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(meta.title)
  await expect(page).toHaveTitle(new RegExp(meta.title))
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('the essay shows you on the third floor, the lift above you, and no control that would do nothing', async ({ page }) => {
    await page.goto(ESSAY)
    const figure = page.locator('#figure-1')
    await expect(figure.locator('.stage-layout:visible .stage-sheet')).toBeVisible()
    await expect(figure.locator('.stage-layout:visible .stage-label').getByText(liftFigure1.you, { exact: true })).toBeVisible()
    await expect(figure.locator('.stage-layout:visible .stage-label').getByText(liftFigure1.empty, { exact: true })).toBeHidden()
    await expect(figure.locator('.live')).toHaveCount(0)
    await expect(captionOf(figure)).toHaveText(liftFigure1.caption.start)
    await expect(verdictOf(figure)).toHaveText(liftFigure1.verdict.start)
    for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
    expect(await overflow(page)).toBeLessThanOrEqual(0)
  })
})

// lift figure 2: begin
// lift figure 2: end
// lift figure 3: begin
// lift figure 3: end
// lift figure 4: begin
import { liftFigure4 } from '@/strings/en'

test.describe('figure 4, Count what a stop costs', () => {
  const { verdict, caption, readouts, next, floor, speed, unit, description } = liftFigure4
  const S = '\u00a0s'
  const FLOORS = `\u00a0${readouts.floors}`
  const slider = (figure: Locator) => figure.getByRole('slider', { name: speed, exact: true })
  const label = (figure: Locator, text: string) => figure.locator('.stage-layout:visible .stage-label').getByText(text, { exact: true })

  async function expectTrip(figure: Locator, seconds: number, stop: string, worth: string, says: keyof typeof verdict) {
    await expect(verdictOf(figure)).toHaveText(verdict[says])
    await expect(readout(figure, readouts.trip)).toHaveText(`${seconds}${S}`)
    await expect(readout(figure, readouts.stop)).toHaveText(`${stop}${S}`)
    await expect(readout(figure, readouts.worth)).toHaveText(`${worth}${FLOORS}`)
    // The clock stands at the end of the trip.
    await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', `${seconds} seconds`)
  }

  test('a stop less takes 11 seconds off, and twice the speed takes 2', async ({ page }) => {
    const figure = await open(page, 4)
    await expectTrip(figure, 69, '11', '5.5', 'stops')
    await expect(captionOf(figure)).toHaveText(caption.start)
    await expect(label(figure, `44${S}`)).toBeVisible()
    // Nothing but what the reader can take hold of.
    await expect(yellow(figure)).toHaveCount(1)
    const eight = button(figure, floor(8))
    await expect(eight).toHaveAttribute('aria-pressed', 'true')

    await eight.click()
    await expect(eight).toHaveAttribute('aria-pressed', 'false')
    await expectTrip(figure, 58, '11', '5.5', 'stops')
    await expect(captionOf(figure)).toHaveText(caption.some('Three stops', 33, 25))
    await expect(label(figure, `33${S}`)).toBeVisible()
    await expect(yellow(figure)).toHaveCount(1)

    await eight.click()
    await expectTrip(figure, 69, '11', '5.5', 'stops')
    // The handle, the button, and the step that it makes in the line.
    await expect(yellow(figure)).toHaveCount(3)

    await slider(figure).press('End')
    await expectTrip(figure, 67, '12.9', '12.9', 'stops')
    await expect(captionOf(figure)).toHaveText(caption.speed(`3 ${unit(3)}`, 67, 69))
    await expect(slider(figure)).toHaveAttribute('aria-valuetext', '3 metres a second')
  })

  test('says something else for one stop, for none, and for as many as there are', async ({ page }) => {
    const figure = await open(page, 4)
    for (const stop of [2, 4, 6]) await button(figure, floor(stop)).click()
    await expectTrip(figure, 36, '11', '5.5', 'ride')
    await expect(captionOf(figure)).toHaveText(caption.one(11, 25))
    await button(figure, floor(8)).click()
    await expectTrip(figure, 25, '11', '5.5', 'none')
    await expect(captionOf(figure)).toHaveText(caption.none(25))
    await expect(figure.getByRole('img')).toHaveAccessibleName(description('', 25, 25))
    await expect(figure.locator('.stage:visible .line-past')).toHaveCount(0)
    for (let stop = 1; stop < 10; stop++) await button(figure, floor(stop)).click()
    await expectTrip(figure, 124, '11', '5.5', 'stops')
    await slider(figure).press('End')
    await expect(captionOf(figure)).toHaveText(caption['speed-same'](`3 ${unit(3)}`, 124))
    // The slowest trip there is, whose end is still on the axis.
    await slider(figure).press('Home')
    await expectTrip(figure, 128, '10.4', '3.5', 'stops')
    await expect(slider(figure)).toHaveAttribute('aria-valuetext', '1 metre a second')
  })

  test('is worked with the keys alone, and reads out each stop', async ({ page }) => {
    const figure = await open(page, 4)
    await button(figure, next.moment).press('Enter')
    await expect(spokenBy(figure)).toHaveText(`9 seconds. The doors open on floor 2. ${verdict.stops}.`)
    for (const at of [24, 39, 54]) {
      await button(figure, next.moment).press('Enter')
      await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', `${at} seconds`)
    }
    // The last one too, although the figure stands there at rest without a word.
    await button(figure, next.moment).press('Enter')
    await expect(spokenBy(figure)).toHaveText(`69 seconds. The doors open on floor 10. You get out. ${verdict.stops}.`)
    for (const [key, at] of [['Shift+ArrowLeft', 59], ['Home', 0], ['Shift+ArrowRight', 10], ['End', 69]] as const) {
      await knobOf(figure).press(key)
      await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', `${at} seconds`)
    }
    await button(figure, floor(8)).press('Space')
    await expectTrip(figure, 58, '11', '5.5', 'stops')
    await expect(spokenBy(figure)).toHaveText(`${verdict.stops}. ${readouts.trip} 58 seconds.`)
  })

  test('runs from the ground, and a button pressed on the way stops it and shows the new trip whole', async ({ page }) => {
    const figure = await open(page, 4)
    await holdClock(page)
    await button(figure, 'Play').click()
    // Eight times faster than life.
    await page.clock.fastForward(3000)
    await expect(figure.locator('.stage-layout:visible .label-large')).toHaveText(/^2[345]\u00a0s$/)
    await expect(button(figure, 'Pause')).toBeVisible()
    await button(figure, floor(5)).click()
    await expect(button(figure, 'Play')).toBeVisible()
    await page.clock.fastForward(1000)
    await expectTrip(figure, 80, '11', '5.5', 'stops')
    await button(figure, 'Play').click()
    await page.clock.fastForward(11_000)
    await expect(button(figure, 'Play')).toBeVisible()
    await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', '80 seconds')
  })

  test('Reset puts everything back and moves the focus to the first control', async ({ page }) => {
    const figure = await open(page, 4)
    const before = await drawn(figure)
    await button(figure, floor(3)).click()
    await slider(figure).press('End')
    await button(figure, next.moment).click()
    expect(await drawn(figure)).not.toBe(before)
    await button(figure, 'Reset').click()
    await expect(knobOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('no state moves the page under it or makes it scroll sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 4)
    const { height } = page.viewportSize()!
    for (const width of [330, 340, 357, 360, 412, 430, 480, 645, 699, 760, 1280]) {
      await page.setViewportSize({ width, height })
      await button(figure, 'Reset').click()
      const heights = new Set<number>()
      const measure = async () => {
        heights.add((await figure.boundingBox())!.height)
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
      await measure()
      for (const stop of [2, 4, 6, 8]) {
        await button(figure, floor(stop)).click()
        await measure()
      }
      for (let stop = 1; stop < 10; stop++) await button(figure, floor(stop)).click()
      await slider(figure).press('ArrowRight')
      await measure()
      await slider(figure).press('Home')
      await measure()
      // Firefox gives one height as 1010.44 and 1010.46, by where the page has scrolled to.
      expect(Math.max(...heights) - Math.min(...heights), `${width} px`).toBeLessThan(0.1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the four steps, the line without them, and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-4')
      await expect(label(figure, `44${S}`)).toBeVisible()
      await expect(figure.locator('.stage:visible .line-past')).toHaveCount(1)
      await expect(captionOf(figure)).toHaveText(caption.start)
      for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
    })
  })
})
// lift figure 4: end
// lift figure 5: begin
import { liftFigure5 } from '@/strings/en'

test.describe('figure 5, Which lift should answer?', () => {
  const { verdict, caption, readouts, floor, send, back } = liftFigure5
  /** The verdict has the word "closest" in it too. */
  const closest = (figure: Locator) => figure.locator('.readout:not(.verdict)').filter({ hasText: readouts.closest }).locator('output')
  const S = '\u00a0s'
  const group = (figure: Locator, name: string) => figure.getByRole('group', { name, exact: true })
  const pick = (figure: Locator, name: string, option: string | number) => group(figure, name).getByRole('radio', { name: String(option), exact: true }).check()
  const guess = (figure: Locator, n: number) => pick(figure, liftFigure5.guess, liftFigure5.lift(n))
  const answer = (figure: Locator) => group(figure, liftFigure5.guess).locator('.control-help')
  const liftOf = (figure: Locator, n: number) => figure.getByRole('slider', { name: liftFigure5.lift(n), exact: true })
  const drawing = (figure: Locator) => figure.locator('.stage-layout:visible')
  const label = (figure: Locator, text: string) => drawing(figure).locator('.stage-label').getByText(text, { exact: true })
  const strip = (n: number, seconds: number) => liftFigure5.strip(n, `${seconds}${S}`)
  /** The words under a strip and the sign beside them. */
  const signed = (figure: Locator, text: string, sign: 'pass' | 'fault') =>
    drawing(figure).locator('.stage-label').filter({ hasText: text }).locator(`.mark.${sign}`)

  test('a wrong guess gets its cross, the first lift its tick, and the closest one comes last', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 5)
    await expect(verdictOf(figure)).toHaveText(verdict.start)
    await expect(captionOf(figure)).toHaveText(caption.start)
    // Nothing but the three lifts.
    await expect(yellow(figure)).toHaveCount(3)
    await expect(drawing(figure).locator('.pass, .fault')).toHaveCount(0)

    await guess(figure, 3)
    await expect(answer(figure)).toHaveText(liftFigure5.wrong(1, '15 seconds'))
    await expect(signed(figure, liftFigure5.guessed, 'fault')).toHaveCount(1)
    await expect(signed(figure, liftFigure5.first, 'pass')).toHaveCount(1)
    for (const [n, seconds] of [[1, 15], [2, 22], [3, 45]] as const) await expect(label(figure, strip(n, seconds))).toBeVisible()
    await expect(verdictOf(figure)).toHaveText(verdict.last)
    await expect(readout(figure, readouts.soonest)).toHaveText(readouts.value(1, `15${S}`))
    await expect(closest(figure)).toHaveText(readouts.value(3, `45${S}`))
    await expect(captionOf(figure)).toHaveText(caption.loses(3, 'one floor away', 'two stops', 1, '30 seconds'))
    await expect(spokenBy(figure)).toHaveText(new RegExp(`^No, lift 1 does, after 15 seconds\\. ${verdict.last}\\.`))

    await guess(figure, 1)
    await expect(answer(figure)).toHaveText(liftFigure5.right(1, '15 seconds'))
    await expect(signed(figure, liftFigure5.guessed, 'pass')).toHaveCount(1)
    await expect(drawing(figure).locator('.fault')).toHaveCount(0)
  })

  test('with the keys alone the closest lift can be made to win', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 5)
    await button(figure, send).press('Enter')
    await expect(verdictOf(figure)).toHaveText(verdict.last)
    await button(figure, back).press('Enter')
    const third = liftOf(figure, 3)
    await expect(third).toHaveAttribute('aria-valuetext', 'on floor 3, going to 5 and 8')
    await third.press('ArrowUp')
    await expect(third).toHaveAttribute('aria-valuetext', 'on floor 4, going to 5 and 8')
    await expect(button(figure, floor(4))).toBeDisabled()
    // On your floor and still not yours.
    await expect(captionOf(figure)).toHaveText(caption.loses(3, 'on your floor', 'two stops', 1, '28 seconds'))
    for (const stop of [5, 8]) {
      await expect(button(figure, floor(stop))).toHaveAttribute('aria-pressed', 'true')
      await button(figure, floor(stop)).press('Enter')
      await expect(button(figure, floor(stop))).toHaveAttribute('aria-pressed', 'false')
    }
    await expect(third).toHaveAttribute('aria-valuetext', 'on floor 4')
    await expect(verdictOf(figure)).toHaveText(verdict.closest)
    await expect(readout(figure, readouts.soonest)).toHaveText(readouts.value(3, `2${S}`))
    await expect(captionOf(figure)).toHaveText(caption.closest(3, '2 seconds'))
    // Home and End are the ground and the top.
    await third.press('End')
    await expect(third).toHaveAttribute('aria-valuetext', 'on floor 9')
    await third.press('Home')
    await expect(third).toHaveAttribute('aria-valuetext', 'on the ground floor')
  })

  test('a lift follows the hand, shows its own buttons, and gets its passengers back when it comes back', async ({ page }) => {
    const figure = await open(page, 5)
    await drawing(figure).evaluate((stage) => stage.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const second = liftOf(figure, 2)
    const { x, y, width, height } = (await second.boundingBox())!
    const other = (await liftOf(figure, 1).boundingBox())!
    /** Lift 1 is two floors higher. */
    const pitch = (y - other.y) / 2
    const [middle, top] = [x + width / 2, y + height / 2]
    await page.mouse.move(middle, top)
    await page.mouse.down()
    await expect(label(figure, liftFigure5.panel(2))).toBeVisible()
    await expect(captionOf(figure)).toHaveText(caption.start)
    await page.mouse.move(middle, top + 2 * pitch, { steps: 6 })
    // Past floor 6, so whoever wanted that is gone.
    await expect(second).toHaveAttribute('aria-valuetext', 'on floor 5')
    await expect(captionOf(figure)).toHaveText(caption.unsent)
    await page.mouse.move(middle, top, { steps: 6 })
    await expect(second).toHaveAttribute('aria-valuetext', 'on floor 7, going to 6')
    await page.mouse.up()
    await expect(second).toHaveAttribute('aria-valuetext', 'on floor 7, going to 6')
  })

  test('the guess is settled when the first lift opens, and the rest come after it', async ({ page }) => {
    const figure = await open(page, 5)
    await holdClock(page)
    await guess(figure, 3)
    await expect(verdictOf(figure)).toHaveText(verdict.running)
    await expect(liftOf(figure, 1)).toHaveCount(0)
    // The lift that was guessed keeps its yellow. Eight times faster than life.
    await expect(yellow(figure)).toHaveCount(1)
    await page.clock.fastForward(1600)
    await expect(label(figure, liftFigure5.strip(1, liftFigure5.unknown))).toBeVisible()
    await expect(answer(figure)).toHaveText('')
    await page.clock.fastForward(500)
    await expect(label(figure, strip(1, 15))).toBeVisible()
    await expect(label(figure, liftFigure5.strip(3, liftFigure5.unknown))).toBeVisible()
    await expect(answer(figure)).toHaveText(liftFigure5.wrong(1, '15 seconds'))
    await expect(signed(figure, liftFigure5.guessed, 'fault')).toHaveCount(1)
    await expect(verdictOf(figure)).toHaveText(verdict.running)
    await page.clock.fastForward(4000)
    await expect(verdictOf(figure)).toHaveText(verdict.last)
    await expect(label(figure, strip(3, 45))).toBeVisible()

    // Sent a second time, the readouts and the caption keep what the strips still show.
    await guess(figure, 1)
    await expect(verdictOf(figure)).toHaveText(verdict.running)
    await expect(label(figure, strip(1, 15))).toBeVisible()
    await expect(readout(figure, readouts.soonest)).toHaveText(readouts.value(1, `15${S}`))
    await expect(closest(figure)).toHaveText(readouts.value(3, `45${S}`))
    await expect(captionOf(figure)).toHaveText(caption.loses(3, 'one floor away', 'two stops', 1, '30 seconds'))
    await expect(answer(figure)).toHaveText('')
    await page.clock.fastForward(6000)
    await expect(answer(figure)).toHaveText(liftFigure5.right(1, '15 seconds'))

    // At rest again, and to be taken hold of where they stand: the others go back when one is moved.
    await expect(yellow(figure)).toHaveCount(3)
    await expect(liftOf(figure, 1)).toHaveAttribute('aria-valuetext', liftFigure5.arrived)
    await liftOf(figure, 1).press('ArrowUp')
    await expect(liftOf(figure, 1)).toHaveAttribute('aria-valuetext', 'on floor 5')
    await expect(liftOf(figure, 2)).toHaveAttribute('aria-valuetext', 'on floor 7, going to 6')
  })

  test('has two lifts or four, and lets go of a run that is under way when a button is pressed', async ({ page }) => {
    const figure = await open(page, 5)
    await pick(figure, liftFigure5.count, 4)
    await expect(liftOf(figure, 4)).toHaveAttribute('aria-valuetext', 'on the ground floor, going to 2 and 6')
    await button(figure, send).click()
    await button(figure, floor(7)).click()
    await expect(button(figure, send)).toBeVisible()
    // Nobody has seen them come yet.
    await expect(verdictOf(figure)).toHaveText(verdict.start)
    await expect(liftOf(figure, 3)).toHaveAttribute('aria-valuetext', 'on floor 3, going to 5, 7 and 8')
    await pick(figure, liftFigure5.count, 2)
    await expect(liftOf(figure, 3)).toHaveCount(0)
    await expect(label(figure, liftFigure5.panel(2))).toBeVisible()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await guess(figure, 2)
    await expect(answer(figure)).toHaveText(liftFigure5.wrong(1, '15 seconds'))
    await expect(verdictOf(figure)).toHaveText(verdict.last)
  })

  test('Reset puts everything back, in the middle of a run too, and moves the focus to the first lift', async ({ page }) => {
    const figure = await open(page, 5)
    const before = await drawn(figure)
    await liftOf(figure, 2).press('ArrowUp')
    await button(figure, floor(0)).click()
    await guess(figure, 2)
    expect(await drawn(figure)).not.toBe(before)
    await button(figure, 'Reset').click()
    await expect(liftOf(figure, 1)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('no state moves the page under it or makes it scroll sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 5)
    const { height } = page.viewportSize()!
    for (const width of [330, 340, 357, 360, 412, 430, 480, 645, 699, 760, 1280]) {
      await page.setViewportSize({ width, height })
      await button(figure, 'Reset').click()
      const heights = new Set<number>()
      const measure = async () => {
        heights.add((await figure.boundingBox())!.height)
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
      await measure()
      await guess(figure, 3)
      await measure()
      await liftOf(figure, 3).press('ArrowUp')
      await measure()
      await pick(figure, liftFigure5.count, 4)
      await guess(figure, 4)
      await measure()
      for (const stop of [6, 9]) await button(figure, floor(stop)).click()
      await measure()
      // Firefox gives one height as 1010.44 and 1010.46, by where the page has scrolled to.
      expect(Math.max(...heights) - Math.min(...heights), `${width} px`).toBeLessThan(0.1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows where the lifts are and why the closest is slow, and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-5')
      await expect(figure.locator('.handle-look:visible')).toHaveCount(3)
      await expect(label(figure, liftFigure5.strip(3, liftFigure5.unknown))).toBeVisible()
      await expect(captionOf(figure)).toHaveText(caption.start)
      for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
    })
  })
})
// lift figure 5: end
// lift figure 6: begin
// lift figure 6: end
// lift figure 7: begin
// lift figure 7: end
