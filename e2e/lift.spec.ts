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
import { liftFigure2 } from '@/strings/en'

test.describe('figure 2, Three rules, three callers', () => {
  const { verdict, caption, description, names, waits, rules, step, pass, passShort, done, next } = liftFigure2
  const S = '\u00a0s'
  const ruleOf = (figure: Locator, rule: keyof typeof rules) => figure.getByRole('radio', { name: rules[rule], exact: true })
  const labels = (figure: Locator) => figure.locator('.stage-layout:visible .stage-label')
  /** What tests/lift/essay.test.ts pins for each rule. */
  const PINNED = {
    first: { home: 78, last: 81, waits: [9, 27, 49], moments: [9, 28, 51, 78] },
    nearest: { home: 62, last: 65, waits: [9, 46, 22], moments: [9, 24, 47, 62] },
    collective: { home: 62, last: 65, waits: [28, 46, 11], moments: [6, 13, 28, 47, 62] },
  }

  async function expectRule(figure: Locator, rule: keyof typeof PINNED) {
    const pinned = PINNED[rule]
    await expect(ruleOf(figure, rule)).toBeChecked()
    await expect(verdictOf(figure)).toHaveText(verdict(pinned.home))
    await expect(captionOf(figure)).toHaveText(caption[rule])
    await expect(figure.getByRole('img')).toHaveAccessibleName(description[rule])
    await expect(labels(figure).getByText(`${pinned.home}${S}`, { exact: true })).toBeVisible()
    for (const [i, name] of names.entries()) {
      await expect(readout(figure, waits(name))).toHaveText(`${pinned.waits[i]}${S}`)
      await expect(labels(figure).getByText(step(name, `${pinned.waits[i]}${S}`), { exact: true })).toBeVisible()
    }
    await expect(labels(figure).getByText(/^Passes\sAsha$/)).toHaveCount(rule === 'collective' ? 1 : 0)
  }

  test('goes past the one who pressed first, and has all three down 16 seconds sooner', async ({ page }) => {
    const figure = await open(page, 2)
    await expectRule(figure, 'first')
    // The handle alone.
    await expect(yellow(figure)).toHaveCount(1)
    await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', '3 seconds')
    await expect(figure.locator('.stage:not(.stage-old):visible .line-past')).toHaveCount(0)

    await ruleOf(figure, 'collective').check()
    await expectRule(figure, 'collective')
    // The way it went before is dashed, and where the new one ends is yellow.
    await expect(figure.locator('.stage:not(.stage-old):visible .line-past')).toHaveCount(1)
    await expect(yellow(figure)).toHaveCount(2)
    await button(figure, next.moment).click()
    await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', '6 seconds')
    await expect(spokenBy(figure)).toHaveText(/^6 seconds\. The lift goes past Asha\./)
    await expect(labels(figure).getByText(page.viewportSize()!.width < 700 ? passShort : pass)).toBeVisible()

    await ruleOf(figure, 'nearest').check()
    await expectRule(figure, 'nearest')
  })

  test('is worked with the keys alone, and stops at each moment of each rule', async ({ page }) => {
    const figure = await open(page, 2)
    await ruleOf(figure, 'first').focus()
    // Safari doesn't go round from the last option to the first.
    for (const [key, rule] of [['ArrowRight', 'nearest'], ['ArrowRight', 'collective'], ['ArrowLeft', 'nearest'], ['ArrowLeft', 'first']] as const) {
      await page.keyboard.press(key)
      await expectRule(figure, rule)
      await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', '3 seconds')
      const { moments, last } = PINNED[rule]
      // From the last one it goes round to the first.
      for (const at of [...moments, moments[0]]) {
        await button(figure, next.moment).press('Enter')
        await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', `${at} seconds`)
      }
      await knobOf(figure).press('End')
      await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', `${last} seconds`)
      await ruleOf(figure, rule).focus()
    }
    await button(figure, next.moment).press('Enter')
    await expect(spokenBy(figure)).toHaveText(/^9 seconds\. The doors open on floor 6\. Asha gets in\./)
  })

  test('runs until all three are out, with their names beside them for as long as they wait', async ({ page }) => {
    const figure = await open(page, 2)
    await holdClock(page)
    const words = figure.locator('.stage-layout:visible .label-large')
    const name = (who: string) => labels(figure).getByText(who, { exact: true })
    await button(figure, 'Play').click()
    // Eight times faster than life, from second 3: Asha is in, and the lift is on its way down to Bilal.
    await page.clock.fastForward(2000)
    await expect(words).toHaveText(/^(?:19|20)\u00a0s$/)
    await expect(name(names[0]!)).toHaveCount(0)
    await expect(name(names[1]!)).toBeVisible()
    await expect(name(names[2]!)).toBeVisible()
    // Another rule stops it, and everybody is back.
    await ruleOf(figure, 'collective').check()
    await expect(button(figure, 'Play')).toBeVisible()
    await expect(name(names[0]!)).toBeVisible()
    await expect(words).toHaveText(`3${S}`)
    await button(figure, 'Play').click()
    await page.clock.fastForward(9000)
    await expect(button(figure, 'Play')).toBeVisible()
    await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', '65 seconds')
    for (const who of names) await expect(name(who)).toHaveCount(0)
    await expectRule(figure, 'collective')
    await page.clock.fastForward(1000)
    await expect(spokenBy(figure)).toHaveText(new RegExp(`^${done('65 seconds')} ${verdict(62)}\\.`))
  })

  test('Reset puts everything back, in the middle of a run too, and moves the focus to the clock', async ({ page }) => {
    const figure = await open(page, 2)
    const before = await drawn(figure)
    await ruleOf(figure, 'nearest').check()
    await button(figure, 'Play').click()
    await expect(button(figure, 'Pause')).toBeVisible()
    await button(figure, 'Reset').click()
    await expect(knobOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('keeps its words on the drawing with larger type on a phone', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 360, height: 800 })
    const figure = await open(page, 2)
    await page.evaluate(() => document.documentElement.style.setProperty('font-size', '150%'))
    for (const rule of ['first', 'nearest', 'collective'] as const) {
      await ruleOf(figure, rule).check()
      const waits = PINNED[rule].waits.map((wait, i) => step(names[i]!, `${wait}${S}`))
      for (const text of [...waits, `${PINNED[rule].home}${S}`]) {
        const { x, width } = (await labels(figure).getByText(text, { exact: true }).boundingBox())!
        expect(x + width, text).toBeLessThanOrEqual(360)
      }
    }
  })

  test('no rule moves the page under it or makes it scroll sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 2)
    const { height } = page.viewportSize()!
    for (const width of [330, 340, 360, 412, 430, 480, 645, 699, 760, 1280]) {
      await page.setViewportSize({ width, height })
      // The other drawing comes in a moment later.
      await expect(figure.locator(width < 700 ? '.stage-narrow' : '.stage-wide')).toBeVisible()
      const heights = new Set<number>()
      for (const rule of ['first', 'nearest', 'collective'] as const) {
        await ruleOf(figure, rule).check()
        await expect(captionOf(figure)).toHaveText(caption[rule])
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the three who wait and the whole way of the first rule', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-2')
      for (const who of names) await expect(labels(figure).getByText(who, { exact: true })).toBeVisible()
      await expect(captionOf(figure)).toHaveText(caption.first)
      await expect(verdictOf(figure)).toHaveText(verdict(78))
      for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
    })
  })
})
// lift figure 2: end
// lift figure 3: begin
import { liftFigure3 } from '@/strings/en'

test.describe('figure 3, Wait on the eighth floor', () => {
  const { verdict, caption, description, taken, readouts, rules, every: sliderName, her, last: lastTrip, sayWait, next } = liftFigure3
  const S = '\u00a0s'
  const MIN = '\u00a0min'
  const ruleOf = (figure: Locator, rule: keyof typeof rules) => figure.getByRole('radio', { name: rules[rule], exact: true })
  const sliderOf = (figure: Locator) => figure.getByRole('slider', { name: sliderName, exact: true })
  const labels = (figure: Locator) => figure.locator('.stage-layout:visible .stage-label')
  /** What tests/lift/essay.test.ts pins for each of these: Zoya's wait, as it is printed and spoken, and everybody else's. */
  const PINNED = {
    'nearest 30': { key: 'steady', wait: `39${S}`, spoken: '39 seconds', others: 7 },
    'nearest 21': { key: 'slips', wait: `2${MIN} 42${S}`, spoken: '2 minutes 42 seconds', others: 13 },
    'nearest 20': { key: 'stuck', wait: `10${MIN} 43${S}`, spoken: '10 minutes 43 seconds', others: 12 },
    'collective 20': { key: 'ahead', wait: `39${S}`, spoken: '39 seconds', others: 12 },
  } as const

  async function expectDay(figure: Locator, day: keyof typeof PINNED) {
    const { key, wait, spoken, others } = PINNED[day]
    const [rule, every] = [day.split(' ')[0] as keyof typeof rules, Number(day.split(' ')[1])]
    await expect(ruleOf(figure, rule)).toBeChecked()
    await expect(sliderOf(figure)).toHaveAttribute('aria-valuetext', `${every} seconds`)
    await expect(verdictOf(figure)).toHaveText(verdict[key])
    await expect(readout(figure, readouts.her)).toHaveText(wait)
    await expect(readout(figure, readouts.others)).toHaveText(`${others}\u00a0${readouts.unit}`)
    await expect(labels(figure).getByText(wait, { exact: true })).toBeVisible()
    await expect(figure.getByRole('img')).toHaveAccessibleName(description(every, taken[rule], spoken).replaceAll('\u00a0', ' '))
  }

  test('leaves Zoya waiting for as long as the short trips go on, and the lift rule doesn’t', async ({ page }) => {
    const figure = await open(page, 3)
    await expectDay(figure, 'nearest 30')
    await expect(captionOf(figure)).toHaveText(caption.start)
    // The handle of the clock alone.
    await expect(yellow(figure)).toHaveCount(1)

    const slider = sliderOf(figure)
    for (let i = 0; i < 9; i++) await slider.press('ArrowRight')
    await expectDay(figure, 'nearest 21')
    await slider.press('ArrowRight')
    await expectDay(figure, 'nearest 20')
    await expect(captionOf(figure)).toHaveText(caption.stuck(20, `10${MIN}\u00a043${S}`))
    await expect(yellow(figure)).toHaveCount(2)
    await expect(spokenBy(figure)).toHaveText(
      `${verdict.stuck}. ${readouts.her} 10 minutes 43 seconds. ${readouts.others} ${readouts.average('12 seconds')}.`,
    )

    await ruleOf(figure, 'collective').check()
    await expectDay(figure, 'collective 20')
    await expect(captionOf(figure)).toHaveText(caption.ahead(20))
  })

  test('answers a finger on the slider at once, and puts the clock back', async ({ page }) => {
    const figure = await open(page, 3)
    await knobOf(figure).press('End')
    await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', /^9 minutes/)
    const slider = sliderOf(figure)
    await slider.scrollIntoViewIfNeeded()
    const { x, y, width, height } = (await slider.boundingBox())!
    await page.mouse.move(x + 12, y + height / 2)
    await page.mouse.down()
    await page.mouse.move(x + width - 12, y + height / 2, { steps: 8 })
    await expect(verdictOf(figure)).toHaveText(verdict.stuck)
    await expect(readout(figure, readouts.her)).toHaveText(/^10\smin/)
    await page.mouse.up()
    await expect(knobOf(figure)).toHaveAttribute('aria-valuetext', '1 second')
  })

  test('goes on minute by minute, stops as the doors open for Zoya, and is worked with the keys alone', async ({ page }) => {
    const figure = await open(page, 3)
    const knob = knobOf(figure)
    const slider = sliderOf(figure)
    for (let i = 0; i < 10; i++) await slider.press('ArrowRight')
    const zoya = labels(figure).getByText(her, { exact: true })
    await button(figure, next.moment).press('Enter')
    await expect(knob).toHaveAttribute('aria-valuetext', '1 minute')
    await expect(spokenBy(figure)).toHaveText(new RegExp(`^${sayWait.waiting('1 minute')}`))
    for (let i = 0; i < 10; i++) await button(figure, next.moment).press('Enter')
    await expect(knob).toHaveAttribute('aria-valuetext', '10 minutes 44 seconds')
    await expect(spokenBy(figure)).toHaveText(new RegExp(`^${sayWait.open('10 minutes 44 seconds')}`))
    await expect(zoya).toBeVisible()
    for (const [key, at] of [
      ['ArrowRight', '10 minutes 50 seconds'],
      ['Shift+ArrowLeft', '9 minutes 10 seconds'],
      // Zoya presses in the first second, and the clock doesn't go back beyond it.
      ['Home', '1 second'],
      ['ArrowLeft', '1 second'],
      ['ArrowRight', '10 seconds'],
    ] as const) {
      await knob.press(key)
      await expect(knob).toHaveAttribute('aria-valuetext', at)
      await expect(zoya).toHaveCount(key === 'ArrowRight' && at.startsWith('10 minutes') ? 0 : 1)
    }
  })

  test('draws Zoya’s wait as the clock runs, and lets the clock’s words change every ten seconds', async ({ page }) => {
    const figure = await open(page, 3)
    const slider = sliderOf(figure)
    for (let i = 0; i < 10; i++) await slider.press('ArrowRight')
    await holdClock(page)
    const words = figure.locator('.stage-layout:visible .label-large')
    /** Zoya's line on the chart, and the hairline of the pen, by where they end. */
    const ends = () =>
      figure.locator('.stage-layout:visible .stage:not(.stage-old)').evaluate((stage) => {
        const paths = [...stage.querySelectorAll('path')].map((path) => path.getAttribute('d') ?? '')
        const line = paths.find((d) => /^M[\d.]+ 72H[\d.]+$/.test(d))!
        const pen = paths.find((d) => /^M[\d.]+ 34V/.test(d))!
        return [Number(line.split('H')[1]), parseFloat(pen.slice(1))]
      })
    await button(figure, 'Play').click()
    // Not a step back to 0.
    await expect(words).toHaveText(`1${S}`)
    // A minute in every second.
    await page.clock.fastForward(5000)
    await expect(words).toHaveText(/^(?:4\smin 50\ss|5\smin(?: [1-4]0\ss)?)$/)
    const [line, pen] = await ends()
    expect(line).toBeCloseTo(pen!, 1)
    await page.clock.fastForward(8000)
    await expect(button(figure, 'Play')).toBeVisible()
    const [stopped, end] = await ends()
    // Zoya is in by then, and the lift has come down again.
    expect(stopped).toBeGreaterThan(line!)
    expect(stopped).toBeLessThan(end!)
    await page.clock.fastForward(1000)
    await expect(spokenBy(figure)).toHaveText(new RegExp(`^${sayWait.gone('11 minutes 12 seconds')}`))
  })

  test('Reset puts everything back, in the middle of a run too, and moves the focus to the clock', async ({ page }) => {
    const figure = await open(page, 3)
    const before = await drawn(figure)
    for (let i = 0; i < 5; i++) await sliderOf(figure).press('ArrowRight')
    await ruleOf(figure, 'collective').check()
    await button(figure, 'Play').click()
    await expect(button(figure, 'Pause')).toBeVisible()
    await button(figure, 'Reset').click()
    await expect(knobOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('no state moves the page under it or makes it scroll sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 3)
    const { height } = page.viewportSize()!
    for (const width of [330, 340, 360, 412, 432, 480, 645, 699, 760, 1280]) {
      await page.setViewportSize({ width, height })
      await expect(figure.locator(width < 700 ? '.stage-narrow' : '.stage-wide')).toBeVisible()
      await button(figure, 'Reset').click()
      const heights = new Set<number>()
      const measure = async (key: keyof typeof verdict) => {
        await expect(verdictOf(figure)).toHaveText(verdict[key])
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
      await measure('steady')
      const slider = sliderOf(figure)
      await slider.press('ArrowRight')
      await measure('steady')
      for (let i = 0; i < 8; i++) await slider.press('ArrowRight')
      await measure('slips')
      await slider.press('End')
      await measure('stuck')
      await ruleOf(figure, 'collective').check()
      await measure('ahead')
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows Zoya on the eighth floor, the lift on the ground, and a wait of 39 seconds', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-3')
      await expect(labels(figure).getByText(her, { exact: true })).toBeVisible()
      await expect(labels(figure).getByText(lastTrip)).toBeVisible()
      await expect(captionOf(figure)).toHaveText(caption.start)
      await expect(verdictOf(figure)).toHaveText(verdict.steady)
      await expect(readout(figure, readouts.her)).toHaveText(`39${S}`)
      for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
    })
  })
})
// lift figure 3: end
// lift figure 4: begin
// lift figure 4: end
// lift figure 5: begin
// lift figure 5: end
// lift figure 6: begin
// lift figure 6: end
// lift figure 7: begin
// lift figure 7: end
