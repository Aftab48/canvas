import type { Locator, Page } from '@playwright/test'
import { meta } from '@/content/train-ticket/meta'
import { trainTicketFigure1 } from '@/strings/en'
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
// train-ticket figure 2: end
// train-ticket figure 3: begin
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
// train-ticket figure 6: end
// train-ticket figure 7: begin
// train-ticket figure 7: end
