import type { Locator, Page } from '@playwright/test'
import { meta } from '@/content/train-ticket/meta'
import { trainTicketFigure1, trainTicketFigure2, trainTicketFigure3 } from '@/strings/en'
import { expect, test } from './test'

const ESSAY = '/train-ticket'

/** Opens the essay, scrolls to a figure and waits until React runs it. */
async function open(page: Page, n: number) {
  await page.goto(ESSAY)
  const figure = page.locator(`#figure-${n}`)
  await figure.scrollIntoViewIfNeeded()
  await expect(page.locator(`[data-figure="train-ticket/${n}"]`)).toHaveAttribute('data-live', 'true')
  return figure
}

const verdictOf = (figure: Locator) => figure.locator('.verdict')
const readout = (figure: Locator, label: string) => figure.locator('.readout').filter({ hasText: label }).locator('output')
const spokenBy = (figure: Locator) => figure.locator('[role=status]')
const captionOf = (figure: Locator) => figure.locator('p.figure-caption')
/** The tickets that the last action gave a new place. */
const yellow = (figure: Locator) => figure.locator('.live')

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

/** A replay that nobody waits for the end of. The site reads the token once, so it has to be there before its scripts are. */
const standStill = (page: Page) =>
  page.addInitScript(() => addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('--t-move', '60000ms')))

test('the page has its title, and the contents page leads to it past a small drawing without yellow', async ({ page }) => {
  await page.goto('/')
  const row = page.locator('.contents-row').filter({ hasText: meta.title })
  await expect(row).toContainText(meta.promise)
  await expect(row.locator('.contents-still')).toBeVisible()
  await expect(row.locator('.contents-still')).toHaveAttribute('aria-hidden', 'true')
  await expect(row.locator('.live')).toHaveCount(0)
  await row.getByRole('link', { name: meta.title }).click()
  await expect(page).toHaveURL(ESSAY)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(meta.title)
  await expect(page.locator('#figure-1')).toBeVisible()
})

test.describe('figure 1, Cancel somebody', () => {
  const { names, stations, status, verdict, readouts, caption, start, cancel, cancelled, trip, hint } = trainTicketFigure1
  type Told = Parameters<typeof caption.up>[0]
  const [ARKHEDA, , CHITVAN, DUMRELI, EKPALI, FULPETH] = stations as [string, string, string, string, string, string]
  const [MEERA, FARHAN, JOSEPH, KAVYA, , TARA, SUNITA, ROHAN, LATIKA, , NIKHIL] = names as [string, string, string, string, string, string, string, string, string, string, string]
  /** What tests/rail/essay.test.ts pins for a tap at rest. */
  const TAPS: Record<string, { from: string; to: string; key: keyof typeof caption; ticket: string; tone: string | null; told: Partial<Told>; yellow: number }> = {
    [MEERA]: { from: ARKHEDA, to: CHITVAN, key: 'in-past', ticket: status('CNF', null), tone: 'pass', told: { ahead: 2 }, yellow: 1 },
    [FARHAN]: { from: ARKHEDA, to: FULPETH, key: 'up', ticket: status('WL', 2), tone: null, told: { other: ROHAN, number: 2 }, yellow: 1 },
    [KAVYA]: { from: DUMRELI, to: FULPETH, key: 'passed', ticket: status('WL', 3), tone: null, told: { other: NIKHIL }, yellow: 1 },
    [TARA]: { from: CHITVAN, to: DUMRELI, key: 'nobody', ticket: status('WL', 3), tone: null, told: {}, yellow: 0 },
  }
  const say = (key: keyof typeof caption, told: Partial<Told>) => caption[key]({ by: '', other: '', ahead: 0, number: null, ...told })
  const button = (figure: Locator, name: string, from: string, to: string) => figure.getByRole('button', { name: cancel(name, trip(from, to)), exact: true })
  const ticketOf = (figure: Locator, name: string) => button(figure, name, TAPS[name]!.from, TAPS[name]!.to)

  async function expectAtRest(figure: Locator) {
    await expect(verdictOf(figure)).toHaveText(verdict.WL)
    await expect(readout(figure, readouts.booking)).toHaveText(status('WL', 3))
    await expect(readout(figure, readouts.current)).toHaveText(status('WL', 3))
    await expect(captionOf(figure)).toHaveText(start)
    await expect(yellow(figure)).toHaveCount(0)
  }

  async function expectAfter(figure: Locator, name: string) {
    const { key, ticket, tone, told, yellow: moved } = TAPS[name]!
    await expect(captionOf(figure)).toHaveText(say(key, { by: name, ...told }))
    await expect(verdictOf(figure)).toHaveText(tone ? verdict.CNF : verdict.WL)
    if (tone) await expect(verdictOf(figure)).toHaveAttribute('data-tone', tone)
    else await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(readout(figure, readouts.booking)).toHaveText(status('WL', 3))
    await expect(readout(figure, readouts.current)).toHaveText(ticket)
    await expect(yellow(figure)).toHaveCount(moved)
  }

  test('one cancellation only moves your number, and another confirms you', async ({ page }) => {
    const figure = await open(page, 1)
    await expectAtRest(figure)
    await expect(figure.getByText(hint)).toBeVisible()

    await ticketOf(figure, FARHAN).click()
    await expectAfter(figure, FARHAN)
    await expect(figure.getByText(hint)).toHaveCount(0)
    await expect(spokenBy(figure)).toHaveText(
      `${verdict.WL}. ${readouts.current} ${status('WL', 2)}. ${say('up', { by: FARHAN, other: ROHAN, number: 2 })}`,
    )
    await expect(figure.getByRole('img')).toHaveAccessibleName(new RegExp(`Berth 2: ${ROHAN} from ${ARKHEDA} to ${FULPETH}\\. .* WL\\s1: ${LATIKA} `))

    await figure.getByRole('button', { name: 'Reset' }).click()
    await expectAtRest(figure)
    await expect(figure.getByText(hint)).toBeVisible()

    await ticketOf(figure, MEERA).click()
    await expectAfter(figure, MEERA)
    await expect(spokenBy(figure)).toHaveText(`${verdict.CNF}. ${readouts.current} CNF. ${say('in-past', { by: MEERA, ahead: 2 })}`)
  })

  test('a third does nothing for you, whether somebody behind you gets in or nobody does', async ({ page }) => {
    const figure = await open(page, 1)
    for (const name of [KAVYA, TARA]) {
      await ticketOf(figure, name).click()
      await expectAfter(figure, name)
      await figure.getByRole('button', { name: 'Reset' }).click()
      await expectAtRest(figure)
    }
  })

  test('cancellations add up, and whoever has moved in can be cancelled too', async ({ page }) => {
    const figure = await open(page, 1)
    await ticketOf(figure, FARHAN).click()
    await expectAfter(figure, FARHAN)
    await button(figure, SUNITA, ARKHEDA, FULPETH).click()
    await expect(readout(figure, readouts.current)).toHaveText(status('WL', 1))
    // Rohan's ticket lies where Farhan's was, and Farhan's button is still under it until the next one.
    await button(figure, ROHAN, ARKHEDA, FULPETH).click()
    await expect(captionOf(figure)).toHaveText(say('in-with', { by: ROHAN, other: NIKHIL }))
    await expect(verdictOf(figure)).toHaveText(verdict.CNF)
    await expect(yellow(figure)).toHaveCount(2)
    // The stretch in between, and the last one of Sunita's berth, are still empty.
    await expect(figure.locator('.stage:not(.stage-old) .line-past')).toHaveCount(2)
    await expect(figure.getByRole('img')).toHaveAccessibleName(new RegExp(`empty from ${CHITVAN} to ${DUMRELI}.*${LATIKA} from ${ARKHEDA} to ${EKPALI}, empty from ${EKPALI} to ${FULPETH}\\. Nobody is waiting\\.$`))
    await button(figure, JOSEPH, ARKHEDA, CHITVAN).click()
    await expect(captionOf(figure)).toHaveText(say('no-queue', { by: JOSEPH }))
    await expect(yellow(figure)).toHaveCount(0)
  })

  test('is worked with the keyboard, which stays where it was', async ({ page }) => {
    const figure = await open(page, 1)
    await figure.getByRole('button', { name: 'Reset' }).focus()
    await page.keyboard.press('Tab')
    await expect(ticketOf(figure, MEERA)).toBeFocused()
    await page.keyboard.press('Enter')
    await expectAfter(figure, MEERA)
    // Meera's button keeps the focus, says what has become of it and does nothing more.
    const gone = figure.getByRole('button', { name: cancelled(MEERA), exact: true })
    await expect(gone).toBeFocused()
    await expect(gone).toHaveAttribute('aria-disabled', 'true')
    await page.keyboard.press('Enter')
    await expectAfter(figure, MEERA)

    // On along the same berth, past you, and then down.
    await page.keyboard.press('Tab')
    await expect(ticketOf(figure, TARA)).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(ticketOf(figure, KAVYA)).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(ticketOf(figure, FARHAN)).toBeFocused()
    await page.keyboard.press(' ')
    await expect(captionOf(figure)).toHaveText(say('had-other', { by: FARHAN, other: ROHAN }))
    await expect(gone).toHaveCount(0)
    await expect(figure.getByRole('button', { name: cancelled(FARHAN), exact: true })).toBeFocused()
  })

  test('shows who leaves, then who moves up, and tells the rest at the end; leaving the screen is the end', async ({ page }) => {
    await standStill(page)
    const figure = await open(page, 1)
    const past = figure.locator('.stage:not(.stage-old) .line-past')
    await ticketOf(figure, MEERA).click()
    await expect(past).toHaveCount(1)
    await expect(yellow(figure)).toHaveCount(0)
    await expect(readout(figure, readouts.current)).toHaveText(status('WL', 3))
    await expect(captionOf(figure)).toHaveText(start)

    // The next one goes on from there without waiting, and the words stand until everybody has a place.
    await ticketOf(figure, FARHAN).click()
    await expect(past).toHaveCount(1)
    await expect(captionOf(figure)).toHaveText(start)
    await figure.evaluate((element) => (element.style.translate = '0 300vh'))
    await expect(captionOf(figure)).toHaveText(say('had-other', { by: FARHAN, other: ROHAN }))
    await expect(verdictOf(figure)).toHaveText(verdict.CNF)
    await expect(past).toHaveCount(0)
  })

  test('a name travels with its ticket, over everybody else', async ({ page }) => {
    const figure = await open(page, 1)
    const { gaps, isOnTop } = await figure.evaluate(async (element) => {
      element.querySelector<HTMLElement>('.stage-spot button')!.click()
      const middle = (one: Element) => {
        const { top, height } = one.getBoundingClientRect()
        return top + height / 2
      }
      const gaps: number[] = []
      let isOnTop = false
      for (const began = performance.now(); performance.now() - began < 1200; ) {
        await new Promise(requestAnimationFrame)
        const [ticket, name] = [element.querySelector('.live'), element.querySelector('.stage-label.on-signal')]
        if (!ticket || !name) continue
        gaps.push(Math.abs(middle(ticket) - middle(name)))
        isOnTop ||= element.querySelectorAll('.on-top').length === 2
      }
      return { gaps, isOnTop }
    })
    expect(gaps.length).toBeGreaterThan(5)
    // New yellow is pulled into register from 2.4 px off.
    expect(Math.max(...gaps)).toBeLessThan(4)
    expect(isOnTop).toBe(true)
    await expect(figure.locator('.on-top')).toHaveCount(0)
  })

  test('a name stays with its ticket when the page misses some frames', async ({ page }) => {
    const figure = await open(page, 1)
    const gaps = await figure.evaluate(async (element) => {
      const frame = () => new Promise(requestAnimationFrame)
      const middle = (one: Element) => {
        const { top, height } = one.getBoundingClientRect()
        return top + height / 2
      }
      element.querySelector<HTMLElement>('.stage-spot button')!.click()
      while (!element.querySelector('.on-top')) await frame()
      const gaps: number[] = []
      while (element.querySelector('.on-top') && gaps.length < 4) {
        // Something else keeps the page busy, for longer than two steps of one movement may be apart.
        for (const began = performance.now(); performance.now() - began < 90; );
        await frame()
        await frame()
        const [ticket, name] = [element.querySelector('.live'), element.querySelector('.stage-label.on-signal')]
        if (ticket && name) gaps.push(Math.abs(middle(ticket) - middle(name)))
      }
      return gaps
    })
    expect(gaps.length).toBeGreaterThan(1)
    // New yellow is pulled into register from 2.4 px off.
    expect(Math.max(...gaps)).toBeLessThan(4)
  })

  test('somebody who cancels while another is on the way up leaves no name behind', async ({ page }) => {
    const figure = await open(page, 1)
    const before = await drawn(figure)
    await figure.evaluate(async (element, second) => {
      element.querySelector<HTMLElement>('.stage-spot button')!.click()
      while (!element.querySelector('.on-top')) await new Promise(requestAnimationFrame)
      element.querySelector<HTMLElement>(`button[aria-label="${second}"]`)!.click()
    }, cancel(FARHAN, trip(ARKHEDA, FULPETH)))
    await expect(captionOf(figure)).toHaveText(say('had-other', { by: FARHAN, other: ROHAN }))
    const here = names.filter((name) => name !== MEERA && name !== FARHAN)
    // Every ticket has its name on it once, and nobody who has gone is named.
    await expect.poll(async () => (await figure.locator('.stage-label.label-bare').allTextContents()).sort()).toEqual([...here].sort())
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('a double click cancels one person, also when somebody else is there at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 1)
    await ticketOf(figure, FARHAN).dblclick()
    await expectAfter(figure, FARHAN)
    // A click of its own on the same place takes the next one.
    await button(figure, ROHAN, ARKHEDA, FULPETH).click()
    await expect(captionOf(figure)).toHaveText(say('up', { by: ROHAN, other: LATIKA, number: 1 }))
  })

  test('a replay goes on when the window crosses 700 px, and Reset ends it', async ({ page }) => {
    await standStill(page)
    const figure = await open(page, 1)
    const before = await drawn(figure)
    const { width, height } = page.viewportSize()!
    await ticketOf(figure, KAVYA).click()
    await page.setViewportSize({ width: width < 700 ? 1000 : 500, height: 800 })
    await expect(figure.locator('.stage:not(.stage-old) .line-past')).toHaveCount(1)
    await expect(captionOf(figure)).toHaveText(start)
    await page.setViewportSize({ width, height })
    await figure.getByRole('button', { name: 'Reset' }).click()
    await page.keyboard.press('Shift')
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('with reduced motion the end is there at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 1)
    const seen = await figure.evaluate(async (element) => {
      element.querySelector<HTMLElement>('.stage-spot button')!.click()
      await new Promise(requestAnimationFrame)
      return [element.querySelectorAll('.live').length, element.querySelector('.figure-caption')!.textContent]
    })
    expect(seen).toEqual([1, say('in-past', { by: MEERA, ahead: 2 })])
  })

  test('Reset puts everything back and moves the focus to the first ticket', async ({ page }) => {
    const figure = await open(page, 1)
    const before = await drawn(figure)
    await ticketOf(figure, KAVYA).click()
    await expectAfter(figure, KAVYA)
    await ticketOf(figure, MEERA).click()
    await expect(verdictOf(figure)).toHaveText(verdict.CNF)
    expect(await drawn(figure)).not.toBe(before)
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(ticketOf(figure, MEERA)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('no cancellation moves the page under it or makes it scroll sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 1)
    for (const width of [340, 360, 412, 430, 480, 645, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      // The other drawing comes a moment after the window has crossed 700 px.
      await expect(figure.locator('svg.stage:not(.stage-old)')).toBeVisible()
      const heights = new Set<number>()
      const measure = async () => {
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
      await measure()
      for (const name of [MEERA, FARHAN, KAVYA, TARA]) {
        await ticketOf(figure, name).click()
        await expectAfter(figure, name)
        await measure()
        await figure.getByRole('button', { name: 'Reset' }).click()
      }
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the train at rest with its caption, and nothing that would need a tap', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-1')
      await expect(captionOf(figure)).toHaveText(start)
      await expect(verdictOf(figure)).toHaveText(verdict.WL)
      const layout = figure.locator(page.viewportSize()!.width < 700 ? '.stage-narrow' : '.stage-wide')
      await expect(layout.locator('svg.stage')).toBeVisible()
      for (const name of names) await expect(layout.getByText(name, { exact: true })).toBeVisible()
      await expect(layout.getByText(hint)).toBeHidden()
      for (const spot of await layout.locator('.stage-spot').all()) await expect(spot).toBeHidden()
    })
  })
})

// train-ticket figure 2: begin
test.describe('figure 2, Share one berth', () => {
  const { names, stations, caption, nobody, on, people, berth, waiting, standing, trip } = trainTicketFigure2
  const [ASHA, GOPAL, RUKHSAR, PETER, MANJU, YUSUF] = names as [string, string, string, string, string, string]
  const [ARKHEDA, BELMOTI, CHITVAN, DUMRELI, EKPALI, FULPETH] = stations as [string, string, string, string, string, string]
  const start = caption.start()
  const count = (n: number, berths: number) => on(`${n} ${people[n === 1 ? 0 : 1]}`, berths)
  const ticketOf = (figure: Locator, name: string) => figure.getByRole('slider', { name, exact: true })
  const lit = (figure: Locator) => figure.locator('.stage:not(.stage-old) .line-live')
  /** On the berth, and on the ticket in the hand. */
  const clash = (figure: Locator) => figure.locator('.stage-over .hatched > path')
  const taken = (figure: Locator) => figure.locator('[data-held] .hatched > path')
  const cross = (figure: Locator) => figure.locator('.stage-layout .fault')

  /** What a ticket says to a screen reader: where it is, and its trip. */
  const isAt = (figure: Locator, name: string, place: string, from: string, to: string) =>
    expect(ticketOf(figure, name)).toHaveAttribute('aria-valuetext', standing(place, trip(from, to)))

  /** With the mouse, to a point so far from the ticket's middle, in units of the drawing. `row` is the height of a row. */
  async function drag(page: Page, figure: Locator, name: string, to: { row: number; across?: number }, release = true) {
    const point = await ticketOf(figure, name).evaluate(async (element, { row, across = 0 }) => {
      // It may still be on its way from the drag before.
      await Promise.allSettled(element.parentElement!.getAnimations().map(({ finished }) => finished))
      const stage = element.closest<HTMLElement>('.stage-layout')!
      const box = stage.getBoundingClientRect()
      const [width, height] = ['--stage-width', '--stage-height'].map((size) => Number(stage.style.getPropertyValue(size)))
      const { left, top, width: wide, height: tall } = element.getBoundingClientRect()
      const unit = box.width / width!
      return {
        from: { x: left + wide / 2, y: top + tall / 2 },
        to: { x: left + wide / 2 + across * unit, y: box.top + box.height / 2 + (row - height! / 2) * unit },
      }
    }, to)
    await page.mouse.move(point.from.x, point.from.y)
    await page.mouse.down()
    await page.mouse.move(point.to.x, point.to.y, { steps: 6 })
    if (!release) return
    await page.mouse.up()
    // The browser reports the release a moment later.
    await expect(ticketOf(figure, name).locator('..')).not.toHaveAttribute('data-held')
  }
  const rowsOf = (page: Page) => (page.viewportSize()!.width < 700 ? { berths: [72, 126], between: 165 } : { berths: [77, 141], between: 180 }) as { berths: [number, number]; between: number }

  test('two who don’t overlap share a berth, and somebody who overlaps is refused before the ticket is let go', async ({ page }) => {
    const figure = await open(page, 2)
    const { berths } = rowsOf(page)
    await expect(verdictOf(figure)).toHaveText(nobody)
    await expect(captionOf(figure)).toHaveText(start)
    await expect(lit(figure)).toHaveCount(0)

    // Off to one side: the stretch it would take is lit, and that is where it lands.
    await drag(page, figure, ASHA, { row: berths[0] + 8, across: 20 }, false)
    await expect(lit(figure)).toHaveCount(1)
    await expect(verdictOf(figure)).toHaveText(nobody)
    await page.mouse.up()
    await expect(lit(figure)).toHaveCount(0)
    await expect(verdictOf(figure)).toHaveText(count(1, 1))
    await expect(captionOf(figure)).toHaveText(caption.placed({ name: ASHA, berth: 1, from: ARKHEDA, to: CHITVAN }))
    await isAt(figure, ASHA, berth(1), ARKHEDA, CHITVAN)

    await drag(page, figure, GOPAL, { row: berths[0] })
    await expect(verdictOf(figure)).toHaveText(count(2, 1))
    await expect(captionOf(figure)).toHaveText(caption.shared({ name: GOPAL, berth: 1, from: CHITVAN, to: FULPETH }))

    // Both of them are in Rukhsar's way, for a stretch each.
    const refused = caption.refused({ name: RUKHSAR, berth: 1, from: BELMOTI, to: DUMRELI })
    const length = async () => (await ticketOf(figure, RUKHSAR).locator('..').locator('.mark').boundingBox())!.width
    const before = await length()
    await drag(page, figure, RUKHSAR, { row: berths[0] - 4, across: -6 }, false)
    await expect(clash(figure)).toHaveCount(2)
    await expect(taken(figure)).toHaveCount(2)
    // What is held grows a little, but a ticket stays as long as its trip.
    await expect.poll(async () => Math.abs((await length()) - before)).toBeLessThan(0.5)
    await expect(cross(figure)).toHaveCount(1)
    await expect(lit(figure)).toHaveCount(0)
    await expect(captionOf(figure)).toHaveText(refused)
    await page.mouse.up()
    await isAt(figure, RUKHSAR, waiting, BELMOTI, DUMRELI)
    await expect(clash(figure)).toHaveCount(2)
    await expect(taken(figure)).toHaveCount(0)
    await expect(verdictOf(figure)).toHaveText(count(2, 1))
    await expect(spokenBy(figure)).toHaveText(new RegExp(`${refused}$`))
  })

  test('a ticket let go anywhere but over a berth goes home', async ({ page }) => {
    const figure = await open(page, 2)
    const { berths, between } = rowsOf(page)
    await drag(page, figure, MANJU, { row: between, across: -40 })
    await isAt(figure, MANJU, waiting, DUMRELI, FULPETH)
    await expect(captionOf(figure)).toHaveText(start)
    await drag(page, figure, MANJU, { row: berths[1] })
    await isAt(figure, MANJU, berth(2), DUMRELI, FULPETH)
    // Refused on berth 1, it goes back to the berth it came from. Let go in between, it is off again.
    await ticketOf(figure, GOPAL).press('End')
    await drag(page, figure, MANJU, { row: berths[0] })
    await isAt(figure, MANJU, berth(2), DUMRELI, FULPETH)
    await drag(page, figure, MANJU, { row: between })
    await isAt(figure, MANJU, waiting, DUMRELI, FULPETH)
    await expect(captionOf(figure)).toHaveText(caption.off({ name: MANJU, berth: 1, from: DUMRELI, to: FULPETH }))
    await expect(verdictOf(figure)).toHaveText(count(1, 1))
  })

  test('with the keyboard five people fit on two berths, and Reset takes them off', async ({ page }) => {
    const figure = await open(page, 2)
    const before = await drawn(figure)
    // Row by row and from the left, as they lie on the page.
    await expect(figure.locator('.stage-layout').getByRole('slider')).toHaveCount(names.length)
    expect(await figure.getByRole('slider').evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')))).toEqual([ASHA, MANJU, PETER, GOPAL, RUKHSAR, YUSUF])
    const up = async (name: string, times: number) => {
      for (let i = 0; i < times; i++) await ticketOf(figure, name).press('ArrowUp')
    }
    await up(ASHA, 2)
    await up(GOPAL, 2)
    for (const name of [RUKHSAR, PETER, MANJU]) await up(name, 1)
    await expect(verdictOf(figure)).toHaveText(count(5, 2))
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(captionOf(figure)).toHaveText(caption.full({ name: YUSUF, berth: 1, from: EKPALI, to: FULPETH }))
    await expect(spokenBy(figure)).toHaveText(`${count(5, 2)}. ${caption.full({ name: YUSUF, berth: 1, from: EKPALI, to: FULPETH })}`)
    await expect(figure.getByRole('img')).toHaveAccessibleName(
      new RegExp(`Berth 1: ${ASHA} from ${ARKHEDA} to ${CHITVAN}, ${GOPAL} from ${CHITVAN} to ${FULPETH}\\. Berth 2: ${PETER} .*, ${RUKHSAR} .*, ${MANJU} .*\\. ${waiting}: ${YUSUF} from ${EKPALI} to ${FULPETH}\\.$`),
    )

    // Neither berth has room, and the one tried last is named.
    await up(YUSUF, 1)
    await expect(captionOf(figure)).toHaveText(caption.refused({ name: YUSUF, berth: 1, from: EKPALI, to: FULPETH }))
    await expect(clash(figure)).toHaveCount(1)
    await expect(ticketOf(figure, YUSUF)).toBeFocused()

    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(ticketOf(figure, ASHA)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('the pair that waits side by side gets stuck, and the caption says how to go on', async ({ page }) => {
    const figure = await open(page, 2)
    for (const [name, key] of [[ASHA, 'End'], [MANJU, 'End'], [GOPAL, 'ArrowUp'], [PETER, 'ArrowUp']] as const) await ticketOf(figure, name).press(key)
    await expect(captionOf(figure)).toHaveText(caption.stuck())
    await expect(verdictOf(figure)).toHaveText(count(4, 2))
    await ticketOf(figure, MANJU).press('Home')
    await expect(captionOf(figure)).toHaveText(caption.off({ name: MANJU, berth: 1, from: DUMRELI, to: FULPETH }))
  })

  test('no move changes the figure’s height or makes the page scroll sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 2)
    for (const width of [340, 360, 373, 412, 430, 480, 645, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await expect(figure.locator('svg.stage:not(.stage-old)')).toBeVisible()
      const heights = new Set<number>()
      for (const [name, key] of [[ASHA, 'Home'], [RUKHSAR, 'ArrowUp'], [RUKHSAR, 'End'], [PETER, 'End'], [GOPAL, 'ArrowUp'], [YUSUF, 'ArrowUp']] as const) {
        await ticketOf(figure, name).press(key)
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
      expect([...heights], `${width} px`).toHaveLength(1)
      await figure.getByRole('button', { name: 'Reset' }).click()
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows six tickets with their names, two empty berths and the caption', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-2')
      await expect(captionOf(figure)).toHaveText(start)
      await expect(verdictOf(figure)).toHaveText(nobody)
      const layout = figure.locator(page.viewportSize()!.width < 700 ? '.stage-narrow' : '.stage-wide')
      for (const name of names) await expect(layout.getByText(name, { exact: true })).toBeVisible()
      for (const handle of await layout.locator('.handle').all()) await expect(handle).toBeHidden()
    })
  })
})
// train-ticket figure 2: end
// train-ticket figure 3: begin
test.describe('figure 3, Find one berth all the way', () => {
  const { names, stations, caption, verdict, readouts, ends, trip, of, status, berth, drawing } = trainTicketFigure3
  const [ARKHEDA, , CHITVAN, DUMRELI, EKPALI, FULPETH] = stations as [string, string, string, string, string, string]
  const YOU = names.at(-1)!
  const knob = (figure: Locator, name: string) => figure.getByRole('slider', { name, exact: true })
  const stage = (figure: Locator) => figure.locator('.stage-layout')
  const lit = (figure: Locator) => figure.locator('.stage:not(.stage-old) .live')
  const hatched = (figure: Locator) => stage(figure).locator('.hatched > path')
  /** The berth your ticket lies on, from 1, or 0 in the queue: how high up the drawing your name stands. */
  const liesOn = async (figure: Locator, page: Page) => {
    const y = await stage(figure).locator('.stage-label.on-top').evaluate((label) => Number(label.style.getPropertyValue('--y')))
    return (page.viewportSize()!.width < 700 ? [268, 97, 146, 195] : [306, 107, 169, 231]).indexOf(y)
  }

  /** The drawing at rest, once the hatching has measured the scale of the stage and is drawn again for it. */
  const atRest = async (figure: Locator) => {
    const isMeasured = () =>
      figure.evaluate((element) => {
        const { a } = element.querySelector<SVGSVGElement>('.stage-layout > .stage')!.getScreenCTM()!
        return Math.abs(element.querySelector<SVGPatternElement>('pattern')!.patternTransform.baseVal.getItem(0).matrix.a * a - 1) < 0.001
      })
    await expect.poll(isMeasured).toBe(true)
    return drawn(figure)
  }

  async function expectTrip(figure: Locator, from: string, to: string, legs: number, isIn: number) {
    await expect(readout(figure, readouts.trip)).toHaveText(trip(from, to))
    await expect(readout(figure, readouts.empty)).toHaveText(of(legs, legs))
    await expect(verdictOf(figure)).toHaveText(isIn ? verdict.CNF : verdict.WL)
    await expect(captionOf(figure)).toHaveText(caption[isIn ? 'free' : 'split']({ berth: isIn, from, to }))
    await expect(stage(figure).locator('.pass')).toHaveCount(isIn ? 1 : 0)
    await expect(stage(figure).locator('.fault')).toHaveCount(isIn ? 2 : 3)
    if (isIn) await expect(hatched(figure)).toHaveCount(0)
    else await expect(hatched(figure)).not.toHaveCount(0)
  }

  test('the whole way has to wait, and a shorter trip has a berth, from either end', async ({ page }) => {
    const figure = await open(page, 3)
    const before = await atRest(figure)
    await expectTrip(figure, ARKHEDA, FULPETH, 5, 0)
    await expect(yellow(figure)).toHaveCount(2)
    expect(await liesOn(figure, page)).toBe(0)

    const destination = knob(figure, ends.to)
    await destination.press('ArrowLeft')
    await expectTrip(figure, ARKHEDA, EKPALI, 4, 0)
    await destination.press('ArrowLeft')
    await expectTrip(figure, ARKHEDA, DUMRELI, 3, 0)
    await destination.press('ArrowLeft')
    await expectTrip(figure, ARKHEDA, CHITVAN, 2, 1)
    await expect.poll(() => liesOn(figure, page)).toBe(1)
    await expect(spokenBy(figure)).toHaveText(
      `${verdict.CNF}. ${readouts.trip} ${trip(ARKHEDA, CHITVAN)}. ${readouts.empty} ${of(2, 2)}. ${caption.free({ berth: 1, from: ARKHEDA, to: CHITVAN })}`,
    )
    await expect(figure.getByRole('img')).toHaveAccessibleName(new RegExp(`${berth(1)}: ${YOU} from ${ARKHEDA} to ${CHITVAN}, .*${drawing.noQueue}$`))

    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(knob(figure, ends.from)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)

    for (let i = 0; i < 3; i++) await knob(figure, ends.from).press('ArrowRight')
    await expectTrip(figure, DUMRELI, FULPETH, 2, 3)
    await expect.poll(() => liesOn(figure, page)).toBe(3)
  })

  test('the berth that fits lights up under the finger, and your ticket goes up when it lets go', async ({ page }) => {
    const figure = await open(page, 3)
    const box = (await knob(figure, ends.to).boundingBox())!
    const leg = (await figure.locator('.figure-stage .stage-layout').boundingBox())!.width / (page.viewportSize()!.width < 700 ? 360 / 56 : 880 / 140)
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x - 3 * leg, y + 4, { steps: 8 })
    await expectTrip(figure, ARKHEDA, CHITVAN, 2, 1)
    // The berth in the drawing is lit, and the ticket still waits.
    await expect(lit(figure)).toHaveCount(1)
    expect(await liesOn(figure, page)).toBe(0)
    // One station back, and it goes out.
    await page.mouse.move(x - 2 * leg, y + 4, { steps: 3 })
    await expect(lit(figure)).toHaveCount(0)
    await expectTrip(figure, ARKHEDA, DUMRELI, 3, 0)
    await page.mouse.move(x - 3 * leg, y + 4, { steps: 3 })
    // Every place it is seen at from the release on: many heights, and no step to the side.
    const places = figure.locator('.stage-layout').evaluate(async (element) => {
      const [across, down] = [new Set<number>(), new Set<number>()]
      for (const began = performance.now(); performance.now() - began < 1000; await new Promise(requestAnimationFrame)) {
        const { left, top } = element.querySelector('.stage-label.on-top .mark')!.getBoundingClientRect()
        across.add(Math.round(left))
        down.add(Math.round(top))
      }
      return { across: across.size, down: down.size }
    })
    await page.mouse.up()
    const { across, down } = await places
    expect(across).toBe(1)
    expect(down).toBeGreaterThan(4)
    expect(await liesOn(figure, page)).toBe(1)
    await expect(lit(figure)).toHaveCount(0)
  })

  test('Home and End send a knob as far as the other one lets it, and a tap changes nothing', async ({ page }) => {
    const figure = await open(page, 3)
    const before = await atRest(figure)
    await knob(figure, ends.to).click()
    await expect(captionOf(figure)).toHaveText(caption.split({ berth: 0, from: ARKHEDA, to: FULPETH }))
    await expect(yellow(figure)).toHaveCount(2)
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect.poll(() => drawn(figure)).toBe(before)
    await knob(figure, ends.from).press('End')
    await expectTrip(figure, EKPALI, FULPETH, 1, 1 + 2)
    await expect(knob(figure, ends.from)).toHaveAttribute('aria-valuetext', EKPALI)
    await expect(knob(figure, ends.to)).toHaveAttribute('aria-valuetext', FULPETH)
  })

  test('no trip changes the figure’s height or makes the page scroll sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 3)
    for (const width of [340, 360, 412, 430, 480, 645, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await expect(figure.locator('svg.stage:not(.stage-old)')).toBeVisible()
      const heights = new Set<number>()
      for (const key of ['End', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft']) {
        await knob(figure, ends.to).press(key)
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
      expect([...heights], `${width} px`).toHaveLength(1)
      await figure.getByRole('button', { name: 'Reset' }).click()
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows you waiting under three berths with a gap each, and says why', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-3')
      await expect(captionOf(figure)).toHaveText(caption.split({ berth: 0, from: ARKHEDA, to: FULPETH }))
      await expect(verdictOf(figure)).toHaveText(verdict.WL)
      const layout = figure.locator(page.viewportSize()!.width < 700 ? '.stage-narrow' : '.stage-wide')
      for (const name of [...names, status('WL', 1)]) await expect(layout.getByText(name, { exact: true })).toBeVisible()
      await expect(layout.locator('.fault')).toHaveCount(3)
    })
  })
})
// train-ticket figure 3: end
// train-ticket figure 4: begin
import { trainTicketFigure4 } from '@/strings/en'

test.describe('figure 4, Two to a berth', () => {
  const { names, stations, status, verdict, readouts, caption, start, cancel, cancelled, trip, onSeat, hint } = trainTicketFigure4
  const [POOJA, ANAND, ZOYA, BASHIR, DIVYA, YOU] = names as [string, string, string, string, string, string]
  const [ARKHEDA, BELMOTI, , , EKPALI, FULPETH] = stations as [string, string, string, string, string, string]
  const told = { by: '', other: '', ahead: 0, number: null }
  /** Everybody who can be cancelled at some moment, and their trip. */
  const TRIPS: Record<string, string> = {
    [POOJA]: trip(ARKHEDA, FULPETH),
    [ANAND]: trip(ARKHEDA, BELMOTI),
    [ZOYA]: trip(BELMOTI, FULPETH),
    [BASHIR]: trip(ARKHEDA, FULPETH),
    [DIVYA]: trip(BELMOTI, FULPETH),
  }
  /** What tests/rail/essay.test.ts pins for a tap at rest. */
  const TAPS = [
    { name: POOJA, says: caption.chain({ ...told, by: POOJA, other: BASHIR }), seated: true },
    { name: ZOYA, says: caption['chain-second']({ ...told, by: ZOYA, other: DIVYA }), seated: true },
    { name: ANAND, says: caption.nobody({ ...told, by: ANAND }), seated: false },
  ]
  const ticketOf = (figure: Locator, name: string) => figure.getByRole('button', { name: cancel(name, TRIPS[name]!), exact: true })
  const onTickets = async (figure: Locator) => (await figure.locator('.stage-label.label-bare').allTextContents()).sort()

  async function expectAtRest(figure: Locator) {
    await expect(captionOf(figure)).toHaveText(start)
    await expect(verdictOf(figure)).toHaveText(verdict.WL)
    await expect(readout(figure, readouts.booking)).toHaveText(status('WL', 1))
    await expect(readout(figure, readouts.current)).toHaveText(status('WL', 1))
    await expect(yellow(figure)).toHaveCount(0)
  }
  async function expectAfter(figure: Locator, { says, seated }: (typeof TAPS)[number]) {
    await expect(captionOf(figure)).toHaveText(says)
    await expect(verdictOf(figure)).toHaveText(seated ? verdict.RAC : verdict.WL)
    await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(readout(figure, readouts.booking)).toHaveText(status('WL', 1))
    await expect(readout(figure, readouts.current)).toHaveText(seated ? status('RAC', 2) : status('WL', 1))
    await expect(yellow(figure)).toHaveCount(seated ? 2 : 0)
  }

  test('one cancellation moves three people, another two of them, and a third nobody', async ({ page }) => {
    const figure = await open(page, 4)
    await expectAtRest(figure)
    await expect(figure.getByText(hint)).toBeVisible()
    for (const tap of TAPS) {
      await ticketOf(figure, tap.name).click()
      await expectAfter(figure, tap)
      await expect(figure.getByText(hint)).toHaveCount(0)
      await figure.getByRole('button', { name: 'Reset' }).click()
      await expectAtRest(figure)
    }
  })

  test('shows the one with a seat go up first and then you, and reads out what became of both', async ({ page }) => {
    const figure = await open(page, 4)
    const counts = await figure.evaluate(async (element) => {
      element.querySelector<HTMLElement>('.stage-spot button')!.click()
      const counts: number[] = []
      for (const began = performance.now(); performance.now() - began < 3000 && counts.at(-1) !== 2; ) {
        await new Promise(requestAnimationFrame)
        const now = element.querySelectorAll('.live').length
        if (now !== counts.at(-1)) counts.push(now)
      }
      return counts
    })
    expect(counts).toEqual([0, 1, 2])
    await expectAfter(figure, TAPS[0]!)
    await expect(spokenBy(figure)).toHaveText(`${verdict.RAC}. ${readouts.current} ${status('RAC', 2)}. ${TAPS[0]!.says}`)
    expect(await onTickets(figure)).toEqual([ANAND, BASHIR, ZOYA, onSeat(DIVYA, status('RAC', 1)), onSeat(YOU, status('RAC', 2))].sort())
    await expect(figure.getByRole('img')).toHaveAccessibleName(
      new RegExp(`On the shared berth, RAC\\s1: ${DIVYA} from ${BELMOTI} to ${FULPETH}\\. On the shared berth, RAC\\s2: ${YOU} from ${ARKHEDA} to ${EKPALI}\\. Nobody is waiting\\.$`),
    )
  })

  test('a name stays on its ticket when a frame takes long', async ({ page }) => {
    const figure = await open(page, 4)
    const gaps = await figure.evaluate(async (element) => {
      element.querySelector<HTMLElement>('.stage-spot button')!.click()
      const middle = (one: Element) => {
        const { top, height } = one.getBoundingClientRect()
        return top + height / 2
      }
      while (!element.querySelector('.on-top')) await new Promise(requestAnimationFrame)
      const gaps: number[] = []
      for (const began = performance.now(); performance.now() - began < 500; ) {
        await new Promise(requestAnimationFrame)
        gaps.push(Math.abs(middle(element.querySelector('.live')!) - middle(element.querySelector('.stage-label.on-signal')!)))
        // Longer than two changes of place that the kit takes for one movement, and short enough to be still on the way.
        if (gaps.length === 2) for (const stop = performance.now() + 100; performance.now() < stop; );
      }
      return gaps
    })
    expect(Math.max(...gaps)).toBeLessThan(4)
  })

  test('from your seat you go up a number, and then to a berth of your own', async ({ page }) => {
    const figure = await open(page, 4)
    await ticketOf(figure, POOJA).click()
    await expectAfter(figure, TAPS[0]!)
    await ticketOf(figure, ZOYA).click()
    await expect(captionOf(figure)).toHaveText(caption.up({ ...told, by: ZOYA, other: DIVYA, number: 1 }))
    await expect(readout(figure, readouts.current)).toHaveText(status('RAC', 1))
    await ticketOf(figure, BASHIR).click()
    await expect(captionOf(figure)).toHaveText(caption.in({ ...told, by: BASHIR }))
    await expect(verdictOf(figure)).toHaveText(verdict.CNF)
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(readout(figure, readouts.current)).toHaveText('CNF')
    await expect(figure.getByRole('img')).toHaveAccessibleName(/Nobody is on the shared berth\./)
    await ticketOf(figure, DIVYA).click()
    await expect(captionOf(figure)).toHaveText(caption.had())
  })

  test('is worked with the keyboard, and Reset puts everything back and moves the focus to the first ticket', async ({ page }) => {
    const figure = await open(page, 4)
    const before = await drawn(figure)
    await figure.getByRole('button', { name: 'Reset' }).focus()
    await page.keyboard.press('Tab')
    await expect(ticketOf(figure, POOJA)).toBeFocused()
    await page.keyboard.press('Enter')
    await expectAfter(figure, TAPS[0]!)
    await expect(figure.getByRole('button', { name: cancelled(POOJA), exact: true })).toBeFocused()
    // On past Bashir, who has moved in, to the second berth. Nobody on the shared one can be cancelled.
    for (const name of [BASHIR, ANAND, ZOYA]) {
      await page.keyboard.press('Tab')
      await expect(ticketOf(figure, name)).toBeFocused()
    }
    await expect(figure.locator('.stage-spot button')).toHaveCount(4)
    await figure.getByRole('button', { name: 'Reset' }).press('Enter')
    await expect(ticketOf(figure, POOJA)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('somebody who cancels while another is on the way up leaves no name behind', async ({ page }) => {
    const figure = await open(page, 4)
    const before = await drawn(figure)
    await figure.evaluate(async (element, second) => {
      element.querySelector<HTMLElement>('.stage-spot button')!.click()
      while (!element.querySelector('.on-top')) await new Promise(requestAnimationFrame)
      element.querySelector<HTMLElement>(`button[aria-label="${second}"]`)!.click()
    }, cancel(ZOYA, TRIPS[ZOYA]!))
    await expect(captionOf(figure)).toHaveText(caption.up({ ...told, by: ZOYA, other: DIVYA, number: 1 }))
    await expect.poll(() => onTickets(figure)).toEqual([ANAND, BASHIR, DIVYA, onSeat(YOU, status('RAC', 1))].sort())
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('no cancellation moves the page under it or makes it scroll sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 4)
    for (const width of [340, 360, 412, 430, 480, 645, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await expect(figure.locator('svg.stage:not(.stage-old)')).toBeVisible()
      const heights = new Set<number>()
      const measure = async () => {
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
      await measure()
      for (const tap of TAPS) {
        await ticketOf(figure, tap.name).click()
        await expectAfter(figure, tap)
        await measure()
        await figure.getByRole('button', { name: 'Reset' }).click()
      }
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the train at rest with its caption, and nothing that would need a tap', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-4')
      await expect(captionOf(figure)).toHaveText(start)
      await expect(verdictOf(figure)).toHaveText(verdict.WL)
      const layout = figure.locator(page.viewportSize()!.width < 700 ? '.stage-narrow' : '.stage-wide')
      await expect(layout.locator('svg.stage')).toBeVisible()
      for (const name of [POOJA, ANAND, ZOYA, onSeat(BASHIR, status('RAC', 1)), onSeat(DIVYA, status('RAC', 2)), YOU])
        await expect(layout.getByText(name, { exact: true })).toBeVisible()
      await expect(layout.getByText(hint)).toBeHidden()
      for (const spot of await layout.locator('.stage-spot').all()) await expect(spot).toBeHidden()
    })
  })
})
// train-ticket figure 4: end
// train-ticket figure 5: begin
import { trainTicketFigure5 } from '@/strings/en'

test.describe('figure 5, Two number ones', () => {
  const { names, stations, status, verdict, readouts, caption, start, cancel, cancelled, trip, quotas, drawing, hint } = trainTicketFigure5
  const [ARJUN, LEELA, SALIM, MARIA, VIKRAM, YOU, NISHA, DEV] = names as [string, string, string, string, string, string, string, string]
  const [ARKHEDA, BELMOTI, CHITVAN, DUMRELI, , FULPETH] = stations as [string, string, string, string, string, string]
  const told = { by: '', other: '', ahead: 0, number: 1 }
  const GENERAL = { ...told, quota: quotas.GN }
  const POOLED = { ...told, quota: quotas.PQ }
  /** A trip as a button says it, with the quota of the berth. */
  const TRIPS: Record<string, string> = {
    [ARJUN]: drawing.ofQuota(trip(ARKHEDA, FULPETH), quotas.GN),
    [LEELA]: drawing.ofQuota(trip(ARKHEDA, FULPETH), quotas.GN),
    [SALIM]: drawing.ofQuota(trip(BELMOTI, FULPETH), quotas.PQ),
    [MARIA]: drawing.ofQuota(trip(CHITVAN, FULPETH), quotas.PQ),
    [VIKRAM]: drawing.ofQuota(trip(ARKHEDA, FULPETH), quotas.GN),
  }
  const ticketOf = (figure: Locator, name: string) => figure.getByRole('button', { name: cancel(name, TRIPS[name]!), exact: true })
  const reset = (figure: Locator) => figure.getByRole('button', { name: 'Reset' })

  async function expectNow(figure: Locator, says: string, isIn: boolean, moved: number) {
    await expect(captionOf(figure)).toHaveText(says)
    await expect(verdictOf(figure)).toHaveText(isIn ? verdict.CNF : verdict.WL)
    if (isIn) await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    else await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(readout(figure, readouts.booking)).toHaveText(status('WL', 1))
    await expect(readout(figure, readouts.current)).toHaveText(isIn ? 'CNF' : status('WL', 1))
    await expect(yellow(figure)).toHaveCount(moved)
  }

  test('a general berth goes to the other number one, and a pooled one to you', async ({ page }) => {
    const figure = await open(page, 5)
    await expectNow(figure, start, false, 0)
    await expect(figure.getByText(hint)).toBeVisible()

    await ticketOf(figure, ARJUN).click()
    const theirs = caption.theirs({ ...GENERAL, by: ARJUN, other: VIKRAM })
    await expectNow(figure, theirs, false, 1)
    await expect(figure.getByText(hint)).toHaveCount(0)
    await expect(spokenBy(figure)).toHaveText(`${verdict.WL}. ${theirs}`)
    // Nisha has moved up in one queue, and in the other nobody.
    await expect(figure.getByRole('img')).toHaveAccessibleName(
      new RegExp(`WL\\s1, general: ${NISHA} from ${ARKHEDA} to ${DUMRELI}\\. WL\\s1, pooled: ${YOU} from ${CHITVAN} to ${FULPETH}\\. WL\\s2, pooled: ${DEV} from ${DUMRELI} to ${FULPETH}\\.$`),
    )

    await ticketOf(figure, SALIM).click()
    await expectNow(figure, caption['yours-only']({ ...POOLED, by: SALIM }), true, 1)
    await ticketOf(figure, MARIA).click()
    await expectNow(figure, caption.goes({ ...POOLED, by: MARIA, other: DEV }), true, 1)

    await reset(figure).click()
    await expectNow(figure, start, false, 0)
    await ticketOf(figure, SALIM).click()
    await expectNow(figure, caption.yours({ ...POOLED, by: SALIM }), true, 1)
  })

  test('each queue has the name of its quota over its number one, and each berth says it to a screen reader', async ({ page }) => {
    const figure = await open(page, 5)
    const rows = await figure.locator('.stage-label').evaluateAll((labels) =>
      labels
        .filter(({ textContent }) => /^(General|Pooled|WL\s1)$/.test(textContent!))
        .map((label) => ({ text: label.textContent!.replace(/\s/, ' '), top: label.getBoundingClientRect().top }))
        .sort((a, b) => a.top - b.top)
        .map(({ text }) => text),
    )
    expect(rows).toEqual([quotas.GN, quotas.GN, 'WL 1', quotas.PQ, quotas.PQ, 'WL 1'])
    for (const name of [ARJUN, LEELA, SALIM, MARIA]) await expect(ticketOf(figure, name)).toBeVisible()
  })

  test('is worked with the keyboard, and Reset puts everything back and moves the focus to the first ticket', async ({ page }) => {
    const figure = await open(page, 5)
    const before = await drawn(figure)
    await reset(figure).focus()
    for (const name of [ARJUN, LEELA, SALIM]) {
      await page.keyboard.press('Tab')
      await expect(ticketOf(figure, name)).toBeFocused()
    }
    await page.keyboard.press('Enter')
    await expectNow(figure, caption.yours({ ...POOLED, by: SALIM }), true, 1)
    await expect(figure.getByRole('button', { name: cancelled(SALIM), exact: true })).toBeFocused()
    // Past you, who can't be cancelled.
    await page.keyboard.press('Tab')
    await expect(ticketOf(figure, MARIA)).toBeFocused()
    await reset(figure).press('Enter')
    await expect(ticketOf(figure, ARJUN)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('somebody who cancels while another is on the way up leaves no name behind', async ({ page }) => {
    const figure = await open(page, 5)
    const before = await drawn(figure)
    await figure.evaluate(async (element, second) => {
      element.querySelector<HTMLElement>('.stage-spot button')!.click()
      while (!element.querySelector('.on-top')) await new Promise(requestAnimationFrame)
      element.querySelector<HTMLElement>(`button[aria-label="${second}"]`)!.click()
    }, cancel(SALIM, TRIPS[SALIM]!))
    await expectNow(figure, caption['yours-only']({ ...POOLED, by: SALIM }), true, 1)
    await expect
      .poll(async () => (await figure.locator('.stage-label.label-bare').allTextContents()).sort())
      .toEqual([LEELA, MARIA, VIKRAM, YOU, NISHA, DEV].sort())
    await reset(figure).click()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('no cancellation moves the page under it or makes it scroll sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 5)
    // At 370 px the longest caption is one that needs two cancellations.
    for (const width of [340, 360, 370, 412, 430, 480, 645, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await expect(figure.locator('svg.stage:not(.stage-old)')).toBeVisible()
      const heights = new Set<number>()
      const measure = async () => {
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
      await measure()
      for (const [name, says] of [
        [LEELA, caption.theirs({ ...GENERAL, by: LEELA, other: VIKRAM })],
        [VIKRAM, caption.theirs({ ...GENERAL, by: VIKRAM, other: NISHA })],
        [MARIA, caption['yours-only']({ ...POOLED, by: MARIA })],
      ] as const) {
        await ticketOf(figure, name).click()
        await expect(captionOf(figure)).toHaveText(says)
        await measure()
      }
      await reset(figure).click()
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows both queues at rest with the caption, and nothing that would need a tap', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-5')
      await expect(captionOf(figure)).toHaveText(start)
      await expect(verdictOf(figure)).toHaveText(verdict.WL)
      const layout = figure.locator(page.viewportSize()!.width < 700 ? '.stage-narrow' : '.stage-wide')
      await expect(layout.locator('svg.stage')).toBeVisible()
      for (const name of names) await expect(layout.getByText(name, { exact: true })).toBeVisible()
      await expect(layout.getByText(hint)).toBeHidden()
      for (const spot of await layout.locator('.stage-spot').all()) await expect(spot).toBeHidden()
    })
  })
})
// train-ticket figure 5: end
// train-ticket figure 6: begin
import { trainTicketFigure6 } from '@/strings/en'

test.describe('figure 6, Make the chart', () => {
  const { captions, empty, names, open: opened, readouts, status, verdict, title } = trainTicketFigure6
  /** What tests/rail/essay.test.ts pins for the six steps. */
  const TICKETS = [status('WL', 5), status('WL', 4), status('WL', 3), status('WL', 3), status('CNF', null), status('CNF', null)]
  const YELLOW = [0, 2, 0, 2, 1, 0]
  const button = (figure: Locator, name: string) => figure.getByRole('button', { name, exact: true })
  const nameOf = (figure: Locator, name: string) => figure.locator('.stage-label').filter({ hasText: new RegExp(`^${name}\\b`) })

  async function expectStep(figure: Locator, step: number, yellowNow = YELLOW[step - 1]!) {
    await expect(figure.getByText(`Step ${step} of 6`, { exact: true })).toBeVisible()
    await expect(captionOf(figure)).toHaveText(captions[step - 1]!)
    await expect(readout(figure, readouts.booking)).toHaveText(status('WL', 5))
    await expect(readout(figure, readouts.current)).toHaveText(TICKETS[step - 1]!)
    await expect(verdictOf(figure)).toHaveText(step < 5 ? verdict.WL : verdict.CNF)
    await expect(figure.locator('.stage:not(.stage-old) .live, .stage-over .live')).toHaveCount(yellowNow)
  }

  test('five steps get you berth 4 past two people, and leave them on the platform', async ({ page }) => {
    const figure = await open(page, 6)
    await expect(figure.getByRole('heading')).toContainText(title)
    await expectStep(figure, 1)
    // The two stretches that step 4 opens are named from the start.
    await expect(figure.getByText(empty, { exact: true })).toHaveCount(2)
    for (let step = 2; step <= 6; step++) {
      await button(figure, 'Next').click()
      await expectStep(figure, step)
      await expect(figure.getByText(empty, { exact: true })).toHaveCount(step < 4 ? 2 : 0)
      await expect(figure.getByText(opened, { exact: true })).toHaveCount(step === 4 ? 2 : 0)
      // Gita and Paul, and Asif from the other queue.
      await expect(figure.locator('.stage-mark.fault')).toHaveCount(step === 6 ? 3 : 0)
      if (step === 5) await expect(spokenBy(figure)).toHaveText(`Step 5 of 6. ${verdict.CNF}. ${readouts.current} CNF. ${captions[4]}`)
    }
    await expect(button(figure, 'Next')).toHaveAttribute('aria-disabled', 'true')
    await expect(figure.getByRole('img')).toHaveAccessibleName(/The two quotas are now one pool\. .* Berth 4: You from Arkheda to Chitvan, Tenzin .* Gita, Paul and Asif are dropped\.$/)

    // Back shows the step before as it was, and nothing on it has just changed.
    await button(figure, 'Back').click()
    await expectStep(figure, 5, 0)
    await button(figure, 'Back').click()
    await expectStep(figure, 4, 0)
  })

  test('Play runs to the end by itself, and a step fits into its beat', async ({ page }) => {
    const figure = await open(page, 6)
    await button(figure, 'Play').click()
    for (let step = 2; step <= 6; step++) {
      await expect(figure.getByText(`Step ${step} of 6`, { exact: true })).toBeVisible()
      await expect(readout(figure, readouts.current)).toHaveText(TICKETS[step - 1]!)
      await expect(figure.getByText(`Step ${step} of 6`, { exact: true })).toBeVisible({ timeout: 1 })
    }
    await expect(button(figure, 'Play')).toBeVisible()
    await expectStep(figure, 6)
  })

  test('you rise past Paul and Gita, over everybody else', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const figure = await open(page, 6)
    for (let step = 2; step <= 4; step++) {
      await button(figure, 'Next').click()
      await expectStep(figure, step)
    }
    const { from, to, way, isOnTop } = await figure.evaluate(async (element, [gita, paul]) => {
      const middle = (text: string) => {
        const { top, height } = [...element.querySelectorAll('.stage-label')].find(({ textContent }) => textContent === text)!.getBoundingClientRect()
        return top + height / 2
      }
      const past = [middle(gita!), middle(paul!)]
      const from = middle('You')
      ;[...element.querySelectorAll('button')].find(({ textContent }) => textContent === 'Next')!.click()
      const way: number[] = []
      let isOnTop = false
      for (const began = performance.now(); performance.now() - began < 700; ) {
        await new Promise(requestAnimationFrame)
        way.push(middle('You'))
        isOnTop ||= element.querySelectorAll('.on-top').length === 2
      }
      return { from: past.filter((y) => y < from).length, to: past.filter((y) => y > way.at(-1)!).length, way, isOnTop }
    }, [names[10]!, names[11]!])
    // Both are above you before, and both below you after. You only ever go up.
    expect([from, to, isOnTop]).toEqual([2, 2, true])
    expect(way.every((y, i) => i === 0 || y <= way[i - 1]! + 0.5)).toBe(true)
    expect(new Set(way.map(Math.round)).size).toBeGreaterThan(3)
  })

  test('is worked with the keyboard, and steps taken while tickets move leave nothing behind', async ({ page }) => {
    const figure = await open(page, 6)
    const before = await drawn(figure)
    await button(figure, 'Next').focus()
    await page.keyboard.press('Enter')
    await expect(figure.locator('.on-top').first()).toBeAttached()
    for (let i = 0; i < 4; i++) await page.keyboard.press('Enter')
    await expect(button(figure, 'Next')).toBeFocused()
    await expectStep(figure, 6)
    // Sana and Noor have gone, and everybody else is named once.
    for (const [id, name] of names.entries()) await expect(nameOf(figure, name)).toHaveCount(id === 1 || id === 9 ? 0 : 1)
    await button(figure, 'Reset').click()
    await expect(button(figure, 'Next')).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('shows Sana go before anybody moves up, and leaving the screen is the end', async ({ page }) => {
    await standStill(page)
    const figure = await open(page, 6)
    await button(figure, 'Next').click()
    await expect(figure.locator('.stage:not(.stage-old) .line-past')).toHaveCount(1)
    await expect(readout(figure, readouts.current)).toHaveText(status('WL', 5))
    await figure.evaluate((element) => (element.style.translate = '0 300vh'))
    await expectStep(figure, 2)
    // The same step stands in the other drawing. Only now, because the page above gets longer or shorter as the window
    // crosses 700 px, which can take the figure off the screen by itself.
    await figure.evaluate((element) => (element.style.translate = ''))
    await page.setViewportSize({ width: page.viewportSize()!.width < 700 ? 1000 : 500, height: 800 })
    await expectStep(figure, 2)
  })

  test('no step moves the page under it or makes it scroll sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 6)
    for (const width of [340, 360, 412, 430, 480, 645, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await expect(figure.locator('svg.stage:not(.stage-old)')).toBeVisible()
      const heights = new Set<number>()
      for (let step = 1; step <= 6; step++) {
        await expectStep(figure, step)
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
        await button(figure, step < 6 ? 'Next' : 'Reset').click()
      }
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the first step with its caption', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-6')
      await expect(captionOf(figure)).toHaveText(captions[0]!)
      await expect(verdictOf(figure)).toHaveText(verdict.WL)
      const layout = figure.locator(page.viewportSize()!.width < 700 ? '.stage-narrow' : '.stage-wide')
      for (const name of names) await expect(layout.locator('.stage-label').filter({ hasText: new RegExp(`^${name}\\b`) })).toBeVisible()
      await expect(figure.locator('.figure-controls')).toBeHidden()
    })
  })
})
// train-ticket figure 6: end
// train-ticket figure 7: begin
import * as rail from '@/lib/rail'
import { trainTicketFigure7 } from '@/strings/en'

test.describe('figure 7, Fill the train', () => {
  const { caption, controls, dropped, got, knobs, quotas, readouts, shared, start, stations, status, verdict } = trainTicketFigure7
  const crowd = rail.makeCrowd()
  const REST = { trip: { from: 2, to: 3 }, quota: 'GN', cancellations: 12, skip: true } as const
  const knob = (figure: Locator, name: string) => figure.getByRole('slider', { name, exact: true })
  const people = (figure: Locator) => figure.getByRole('slider', { name: controls.cancel, exact: true })
  const queue = (figure: Locator, quota: rail.Quota) => figure.getByRole('radio', { name: quotas[quota], exact: true })
  const skips = (figure: Locator) => figure.getByRole('switch', { name: controls.skip })

  /** What the drawing holds, counted in its paths, and what the figure says, against the library's own answer. */
  async function expectSetting(figure: Locator, setting: Parameters<typeof rail.run>[1], touched = true) {
    const run = rail.run(crowd, setting)
    const [first, last, end] = [run.booked, run.waiting, run.charted].map((train) => rail.standing(train, crowd.you))
    const words = ({ status: code, number }: rail.Standing) => status(code, number)
    await expect(verdictOf(figure)).toHaveText(verdict[end!.status as 'CNF' | 'RAC' | 'DROPPED'])
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', end!.place ? 'pass' : 'fault')
    // The drawing says it as well, for a phone on which the verdict lies below the screen: the part you are in has its name in ink.
    const part = !end!.place ? dropped : end!.place.on === 'seat' ? shared : quotas[run.charted.berths[end!.place.index]!]
    await expect(figure.locator('.stage-label:not(.label-soft)').filter({ hasText: new RegExp(`^(${[...Object.values(quotas), shared, dropped].join('|')})$`) })).toHaveText(part)
    await expect(readout(figure, readouts.booking)).toHaveText(status('WL', 6))
    await expect(readout(figure, readouts.last)).toHaveText(words(last!))
    await expect(readout(figure, readouts.got)).toHaveText(got(run.gotIn.length, 23))
    const said = caption[rail.runNews(run, crowd.you)]({ first: first!.number!, last: last!.number!, waiting: 23 })
    await expect(captionOf(figure)).toHaveText(touched ? said : start)
    const left = rail.queueOf(run.waiting, setting.quota).filter((id) => id !== crowd.you && run.charted.passengers[id]!.gone)
    const others = run.gotIn.filter((id) => id !== crowd.you)
    const boxes = (selector: string) =>
      figure.locator(`.stage:not(.stage-old) ${selector}`).evaluateAll((paths) => paths.map((path) => (path.getAttribute('d')!.match(/z/g) ?? []).length))
    await expect.poll(() => boxes('path.solid')).toEqual([run.charted.passengers.filter(({ place }) => place).length - run.gotIn.length, others.length])
    await expect.poll(() => boxes('path.line-past')).toEqual([left.length])
  }

  test('a WL 1 is dropped and a WL 5 gets a berth, with the keyboard', async ({ page }) => {
    const figure = await open(page, 7)
    await expectSetting(figure, REST, false)
    await expect(verdictOf(figure)).toHaveText(verdict.RAC)
    await expect(readout(figure, readouts.last)).toHaveText(status('RAC', 2))
    await expect(readout(figure, readouts.got)).toHaveText('4 of 23')

    await knob(figure, knobs.from).press('Home')
    await expect(knob(figure, knobs.from)).toHaveAttribute('aria-valuetext', stations[0]!)
    await expect(verdictOf(figure)).toHaveText(verdict.DROPPED)
    await expect(readout(figure, readouts.last)).toHaveText(status('WL', 2))
    await people(figure).press('ArrowRight')
    await people(figure).press('ArrowRight')
    await expect(readout(figure, readouts.last)).toHaveText(status('WL', 1))
    await expect(spokenBy(figure)).toHaveText(new RegExp(`^${stations[0]} to ${stations[3]}, 14 people cancel\\. ${verdict.DROPPED}\\..*${caption['first-dropped']()}$`))
    await expectSetting(figure, { trip: { from: 0, to: 3 }, quota: 'GN', cancellations: 14, skip: true })
    // The other rule gives you a seat here.
    await skips(figure).press('Space')
    await expect(verdictOf(figure)).toHaveText(verdict.RAC)
    await expectSetting(figure, { trip: { from: 0, to: 3 }, quota: 'GN', cancellations: 14, skip: false })

    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(knob(figure, knobs.from)).toBeFocused()
    await queue(figure, 'PQ').check()
    await knob(figure, knobs.from).press('ArrowLeft')
    await knob(figure, knobs.to).press('ArrowLeft')
    await people(figure).press('ArrowLeft')
    await people(figure).press('ArrowLeft')
    await expect(verdictOf(figure)).toHaveText(verdict.CNF)
    await expect(readout(figure, readouts.last)).toHaveText(status('WL', 5))
    await expectSetting(figure, { trip: { from: 1, to: 2 }, quota: 'PQ', cancellations: 10, skip: true })
    await people(figure).press('Home')
    await expect(captionOf(figure)).toHaveText(caption['no-cancel']({ first: 6, last: 6, waiting: 23 }))
    await expect(readout(figure, readouts.got)).toHaveText('0 of 23')
  })

  test('both of the essay’s settings can be dragged to, and a knob never passes the other', async ({ page }) => {
    const figure = await open(page, 7)
    const middle = async (one: Locator) => {
      await one.scrollIntoViewIfNeeded()
      const { x, y, width, height } = (await one.boundingBox())!
      return { x: x + width / 2, y: y + height / 2, width }
    }
    const drag = async (one: Locator, by: number) => {
      const { x, y } = await middle(one)
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + by, y, { steps: 8 })
      await page.mouse.up()
    }
    const cancel = async (from: number, to: number) => {
      const { x, y, width } = await middle(people(figure))
      // The thumb is 24 px wide, and its middle stays inside the scale.
      const at = (value: number) => x - width / 2 + 12 + ((width - 24) * value) / 20
      await page.mouse.move(at(from), y)
      await page.mouse.down()
      await page.mouse.move(at(to), y, { steps: 8 })
      await page.mouse.up()
    }
    const leg = (await middle(knob(figure, knobs.to))).x - (await middle(knob(figure, knobs.from))).x
    await drag(knob(figure, knobs.from), -2 * leg)
    await cancel(12, 14)
    await expectSetting(figure, { trip: { from: 0, to: 3 }, quota: 'GN', cancellations: 14, skip: true })
    await figure.getByRole('button', { name: 'Reset' }).click()

    await queue(figure, 'PQ').check()
    // On past the other end, where it has to stop.
    await drag(knob(figure, knobs.from), 4 * leg)
    await expect(knob(figure, knobs.from)).toHaveAttribute('aria-valuetext', stations[2]!)
    await drag(knob(figure, knobs.from), -leg)
    await drag(knob(figure, knobs.to), -leg)
    await cancel(12, 10)
    await expectSetting(figure, { trip: { from: 1, to: 2 }, quota: 'PQ', cancellations: 10, skip: true })
  })

  test('tickets settle after a key, and keys in the middle of that leave everything where it belongs', async ({ page }) => {
    const figure = await open(page, 7)
    const before = await drawn(figure)
    await knob(figure, knobs.from).press('Home')
    for (const cancellations of [13, 14]) {
      await people(figure).press('ArrowRight')
      await expectSetting(figure, { trip: { from: 0, to: 3 }, quota: 'GN', cancellations, skip: true })
    }
    // Without skipping you go from the first row of the list up to a seat, and you are seen on the way.
    const way = await figure.evaluate(async (element) => {
      element.querySelector<HTMLElement>('[role=switch]')!.click()
      const seen = new Set<number>()
      for (const began = performance.now(); performance.now() - began < 500; ) {
        await new Promise(requestAnimationFrame)
        seen.add(Math.round(element.querySelector('.stage:not(.stage-old) path.live')!.getBoundingClientRect().top))
      }
      return [...seen]
    })
    expect(way.length).toBeGreaterThan(3)
    expect(way.at(-1)!).toBeLessThan(way[0]!)
    await expectSetting(figure, { trip: { from: 0, to: 3 }, quota: 'GN', cancellations: 14, skip: false })
    await skips(figure).press('Space')
    for (const key of ['Home', 'End', 'ArrowLeft', 'ArrowLeft', 'Home', 'ArrowRight']) await people(figure).press(key)
    await expectSetting(figure, { ...REST, trip: { from: 0, to: 3 }, cancellations: 1 })
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(knob(figure, knobs.from)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('nothing moves the page under it or makes it scroll sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 7)
    for (const width of [340, 360, 412, 430, 480, 645, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await expect(figure.locator('svg.stage:not(.stage-old)')).toBeVisible()
      const heights = new Set<number>()
      const measure = async () => {
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
      await measure()
      await knob(figure, knobs.from).press('Home')
      await measure()
      // The longest caption there is comes with the list that stops at the first who doesn't fit.
      await skips(figure).press('Space')
      await measure()
      await knob(figure, knobs.to).press('End')
      await measure()
      await people(figure).press('Home')
      await measure()
      await figure.getByRole('button', { name: 'Reset' }).click()
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the train at rest with its caption and its key', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-7')
      await expect(captionOf(figure)).toHaveText(start)
      await expect(verdictOf(figure)).toHaveText(verdict.RAC)
      await expect(figure.locator('.figure-key li')).toHaveCount(4)
      await expect(figure.locator('.figure-controls')).toBeHidden()
      const layout = figure.locator(page.viewportSize()!.width < 700 ? '.stage-narrow' : '.stage-wide')
      await expect(layout.locator('svg.stage')).toBeVisible()
      for (const handle of await layout.locator('.handle').all()) await expect(handle).toBeHidden()
    })
  })
})
// train-ticket figure 7: end
