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
// phone-location figure 6: end
// phone-location figure 7: begin
// phone-location figure 7: end
