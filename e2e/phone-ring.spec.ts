import type { Locator, Page } from '@playwright/test'
import { contentsRows } from '@/content'
import { meta } from '@/content/phone-ring/meta'
import { phoneRingFigure1 } from '@/strings/en'
import { expect, test } from './test'

const ESSAY = '/phone-ring'

/** Opens the essay, scrolls to a figure and waits until React runs it. */
async function open(page: Page, n: number) {
  await page.goto(ESSAY)
  const figure = page.locator(`#figure-${n}`)
  await figure.scrollIntoViewIfNeeded()
  await expect(page.locator(`[data-figure="phone-ring/${n}"]`)).toHaveAttribute('data-live', 'true')
  return figure
}

const verdictOf = (figure: Locator) => figure.locator('.verdict')
const readout = (figure: Locator, label: string) => figure.locator('.readout').filter({ hasText: label }).locator('output')
const spokenBy = (figure: Locator) => figure.locator('[role=status]')
const captionOf = (figure: Locator) => figure.locator('p.figure-caption')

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

test.describe('figure 1, Flip the phone’s state', () => {
  const { states, verdict, readouts, screen, sound, basis, caption, description, call, sayAgain } = phoneRingFigure1
  const stateOf = (figure: Locator, state: keyof typeof states) => figure.getByRole('radio', { name: states[state], exact: true })
  const button = (figure: Locator) => figure.getByRole('button', { name: call })

  /** What tests/ring/essay.test.ts pins for each state, in the order of the choice. */
  const LANDS = {
    locked: ['full-screen', 'full-screen', 'pass', 'ringtone', 'documented'],
    'in-use': ['banner', 'banner', 'pass', 'ringtone', 'documented'],
    dnd: ['silent', 'silent', 'fault', 'none', 'platform-source'],
    saver: ['full-screen', 'inferred', 'pass', 'ringtone', 'inferred'],
  } as const

  async function expectLanded(figure: Locator, state: keyof typeof LANDS) {
    const [landing, says, tone, hears, sure] = LANDS[state]
    await expect(verdictOf(figure)).toHaveText(verdict[says])
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', tone)
    await expect(readout(figure, readouts.screen)).toHaveText(screen[landing])
    await expect(readout(figure, readouts.sound)).toHaveText(sound[hears])
    await expect(readout(figure, readouts.basis)).toHaveText(basis[sure])
    await expect(captionOf(figure)).toHaveText(caption[state])
    await expect(figure.getByRole('img')).toHaveAccessibleName(description(state, landing))
  }

  test('lands the same call in another way as soon as the state changes', async ({ page }) => {
    const figure = await open(page, 1)
    const yellow = figure.locator('.stage:not(.stage-old) .live')
    await expectLanded(figure, 'locked')
    await expect(yellow).toHaveCount(0)

    await stateOf(figure, 'dnd').check()
    await expectLanded(figure, 'dnd')
    // The line on the phone and the same line on the small one.
    await expect(yellow).toHaveCount(2)
    await expect(spokenBy(figure)).toHaveText(
      `${verdict.silent}. ${readouts.screen} ${screen.silent}. ${readouts.sound} ${sound.none}. ${readouts.basis} ${basis['platform-source']}.`,
    )
    for (const state of ['in-use', 'saver', 'locked'] as const) {
      await stateOf(figure, state).check()
      await expectLanded(figure, state)
      await expect(yellow).not.toHaveCount(0)
    }
  })

  test('is flipped with the arrow keys and called with Enter', async ({ page }) => {
    const figure = await open(page, 1)
    await stateOf(figure, 'locked').focus()
    // There and back, because WebKit doesn't go round from the last radio button to the first.
    for (const [key, state] of [
      ['ArrowRight', 'in-use'],
      ['ArrowRight', 'dnd'],
      ['ArrowRight', 'saver'],
      ['ArrowLeft', 'dnd'],
      ['ArrowLeft', 'in-use'],
      ['ArrowLeft', 'locked'],
    ] as const) {
      await page.keyboard.press(key)
      await expect(stateOf(figure, state)).toBeFocused()
      await expectLanded(figure, state)
    }
    await button(figure).focus()
    await page.keyboard.press('Enter')
    await expect(spokenBy(figure)).toHaveText(`${sayAgain} ${verdict['full-screen']}.`)
    await expectLanded(figure, 'locked')
  })

  test('says that the call arrived again when nothing else has changed, each time', async ({ page }) => {
    const figure = await open(page, 1)
    await stateOf(figure, 'dnd').check()
    await expect(spokenBy(figure)).toContainText(basis['platform-source'])
    for (const end of ['', '\u00a0']) {
      await button(figure).click()
      await expect.poll(() => spokenBy(figure).evaluate((region) => region.textContent)).toBe(`${sayAgain} ${verdict.silent}.${end}`)
    }
  })

  test('empties the phone while the call travels, and a flip on the way lands it', async ({ page }) => {
    const figure = await open(page, 1)
    await stateOf(figure, 'dnd').check()
    // In one go inside the page, because the trip takes 600 ms.
    const seen = await figure.evaluate(async (element) => {
      const now = async () => {
        await new Promise(requestAnimationFrame)
        return { yellow: element.querySelectorAll('.stage:not(.stage-old) .live').length, travelling: element.querySelectorAll('.stage-mark .live').length }
      }
      const before = await now()
      element.querySelector<HTMLElement>('.figure-controls button')!.click()
      const during = await now()
      element.querySelector<HTMLElement>('input[value=in-use]')!.click()
      return [before, during, await now()]
    })
    expect(seen).toEqual([
      { yellow: 2, travelling: 0 },
      { yellow: 0, travelling: 1 },
      { yellow: 2, travelling: 0 },
    ])
    await expectLanded(figure, 'in-use')
    await button(figure).click()
    await expect(figure.locator('.stage:not(.stage-old) .live')).toHaveCount(2)
  })

  test('a call on its way lands when the figure leaves the screen, and when the window crosses 700 px', async ({ page }) => {
    const figure = await open(page, 1)
    const travelling = figure.locator('.stage-mark .live')
    await stateOf(figure, 'dnd').check()
    // A trip of a minute, so that arriving can't be what lands the call.
    await page.evaluate(() => document.documentElement.style.setProperty('--t-travel', '60000ms'))
    await button(figure).click()
    await expect(travelling).toHaveCount(1)
    await figure.evaluate((element) => (element.style.translate = '0 300vh'))
    await expect(travelling).toHaveCount(0)
    await figure.evaluate((element) => (element.style.translate = ''))
    await expectLanded(figure, 'dnd')

    await button(figure).click()
    await expect(travelling).toHaveCount(1)
    await page.setViewportSize({ width: page.viewportSize()!.width < 700 ? 1000 : 500, height: 800 })
    await expect(travelling).toHaveCount(0)
    await expect(figure.locator('.stage:not(.stage-old) .live')).toHaveCount(2)
    await expectLanded(figure, 'dnd')
  })

  test('with reduced motion the call lands at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 1)
    await stateOf(figure, 'dnd').check()
    const travelling = await figure.evaluate(async (element) => {
      element.querySelector<HTMLElement>('.figure-controls button')!.click()
      await new Promise(requestAnimationFrame)
      return element.querySelectorAll('.stage-mark .live').length
    })
    expect(travelling).toBe(0)
    await expect(figure.locator('.stage:not(.stage-old) .live')).toHaveCount(2)
  })

  test('Reset puts everything back and moves the focus to the first state', async ({ page }) => {
    const figure = await open(page, 1)
    const before = await drawn(figure)
    await stateOf(figure, 'saver').check()
    await button(figure).click()
    expect(await drawn(figure)).not.toBe(before)
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(stateOf(figure, 'locked')).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('no state moves the page under it or makes it scroll sideways', async ({ page }) => {
    const figure = await open(page, 1)
    // At 645 px the three readouts under the verdict only just fit on one line.
    for (const width of [340, 360, 412, 430, 480, 645, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      const heights = new Set<number>()
      for (const state of ['in-use', 'dnd', 'saver', 'locked'] as const) {
        await stateOf(figure, state).check()
        await expect(captionOf(figure)).toHaveText(caption[state])
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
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

  test('the essay shows the ringing phone, its words and no control that would do nothing', async ({ page }) => {
    await page.goto(ESSAY)
    const figure = page.locator('#figure-1')
    await expect(figure.locator('.stage-layout:visible svg.stage:not(.stage-old)')).toBeVisible()
    await expect(figure.locator('.live')).toHaveCount(0)
    await expect(captionOf(figure)).toHaveText(phoneRingFigure1.caption.locked)
    await expect(verdictOf(figure)).toHaveText(phoneRingFigure1.verdict['full-screen'])
    for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
  })
})

// phone-ring figure 2: begin
import { duration } from '@/kit/format'
import { HANDOVERS, STOPS, TIMES, WINDOW_MS, type HandoverId } from '@/lib/ring'
import { phoneRingFigure2 } from '@/strings/en'

test.describe('figure 2, Follow the ring', () => {
  const { stops, verdict, caption, readouts, limit, second, breakAt, done, description, break: name } = phoneRingFigure2
  const breakOf = (figure: Locator) => figure.getByRole('slider', { name, exact: true })
  const button = (figure: Locator, text: string) => figure.getByRole('button', { name: text, exact: true })
  const yellow = (figure: Locator) => figure.locator('.stage:not(.stage-old) .live')
  const travelling = (figure: Locator) => figure.locator('.stage-mark:not(.handle-place) .live')
  const WAIT = duration(TIMES.secondRingWaitMs)

  /** What tests/ring/essay.test.ts pins for each stop on the way. */
  const ON_THE_WAY = [
    ['server', 'waiting', TIMES.agentStartMs],
    ['push-network', 'waiting', TIMES.pushLifetimeMs],
    ['phone', 'waiting', 0],
    ['app', 'waiting', WINDOW_MS],
    ['screen', 'ringing', TIMES.ringMs],
    ['voice', 'through', TIMES.longestCallMs],
  ] as const

  async function expectAt(figure: Locator, step: number, cut: HandoverId | null = null) {
    const [stop, says, ms] = ON_THE_WAY[step - 1]!
    const lost = cut !== null && HANDOVERS[step - 1]?.id === cut
    await expect(captionOf(figure)).toHaveText(caption[lost ? cut : stop])
    await expect(verdictOf(figure)).toHaveText(verdict[lost ? 'stopped' : says])
    if (lost) await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'fault')
    await expect(readout(figure, readouts.done)).toHaveText(done(step - 1, 5))
    await expect(readout(figure, readouts.limit)).toHaveText(limit[stop](duration(ms)))
    await expect(readout(figure, readouts.second)).toHaveText(!lost ? second.unneeded() : cut === 'send' ? second.message() : second.again(WAIT))
    await expect(figure.locator('.stepper-count')).toHaveText(`Step ${step} of ${STOPS.length}`)
    await expect(figure.getByRole('img')).toHaveAccessibleName(description(stops[stop], cut))
    await expect(breakOf(figure)).toHaveAttribute('aria-valuetext', breakAt(cut))
  }

  test('follows the call to a voice with Next, one stop at a time, and back', async ({ page }) => {
    const figure = await open(page, 2)
    await expectAt(figure, 1)
    await expect(yellow(figure)).toHaveCount(0)
    for (const step of [2, 3, 4, 5, 6]) {
      await button(figure, 'Next').click()
      await expectAt(figure, step)
      // The stop the call has just reached, and nothing else.
      await expect(yellow(figure)).toHaveCount(1)
      await expect(travelling(figure)).toHaveCount(0)
    }
    await expect(button(figure, 'Next')).toHaveAttribute('aria-disabled', 'true')
    await button(figure, 'Back').click()
    await expect(travelling(figure)).toHaveCount(0)
    await expectAt(figure, 5)
    await expect(spokenBy(figure)).toHaveText(
      `${stops.screen}. Step 5 of 6. ${verdict.ringing}. ${readouts.done} 4 of 5. ${readouts.limit} ${limit.screen('40 seconds')}.`,
    )
  })

  test('loses the call where the break is put with the keys', async ({ page }) => {
    const figure = await open(page, 2)
    await breakOf(figure).focus()
    await page.keyboard.press('ArrowRight')
    await expectAt(figure, 1, 'send')
    await page.keyboard.press('ArrowRight')
    await expectAt(figure, 2, 'deliver')
    await expect(readout(figure, readouts.second)).toHaveText('in 3\u00a0min')
    await expect(spokenBy(figure)).toHaveText(
      `${stops['push-network']}. Step 2 of 6. ${verdict.stopped}. ${readouts.done} 1 of 5. ${readouts.limit} ${limit['push-network']('1 minute')}. ${readouts.second} ${second.again('3 minutes')}.`,
    )
    await expect(button(figure, 'Next')).toHaveAttribute('aria-disabled', 'true')
    for (const [key, step, cut] of [
      ['ArrowDown', 3, 'start'],
      ['ArrowRight', 4, 'show'],
      ['End', 5, 'join'],
    ] as const) {
      await page.keyboard.press(key)
      await expectAt(figure, step, cut)
    }
    // Before the call gets as far as the break, nothing has been lost yet.
    await button(figure, 'Back').click()
    await expectAt(figure, 4, 'join')
    await button(figure, 'Next').click()
    await expectAt(figure, 5, 'join')
    await breakOf(figure).focus()
    await page.keyboard.press('Home')
    await expectAt(figure, 5)
  })

  test('loses the call while the break is still in the hand, and takes it back when it is let go off the relay', async ({ page }) => {
    const figure = await open(page, 2)
    await figure.locator('.stage-layout:visible').evaluate((stage) => stage.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const middle = async (part: Locator) => {
      const { x, y, width, height } = (await part.boundingBox())!
      return [x + width / 2, y + height / 2] as const
    }
    const parked = await middle(breakOf(figure))
    const [two, three] = [await middle(figure.locator('.balloon:visible').nth(1)), await middle(figure.locator('.balloon:visible').nth(2))]
    await page.mouse.move(...parked)
    await page.mouse.down()
    // Between the balloons of stops 2 and 3, which stand a little over the link.
    await page.mouse.move((two[0] + three[0]) / 2 + 22, two[1] + 20, { steps: 8 })
    await expect(verdictOf(figure)).toHaveText(verdict.stopped)
    await expect(captionOf(figure)).toHaveText(caption.deliver)
    await expect(spokenBy(figure)).toHaveText('')
    await page.mouse.up()
    await expectAt(figure, 2, 'deliver')
    await expect.poll(() => figure.locator('.handle-place').evaluate((place) => place.getAnimations().length)).toBe(0)

    await page.mouse.move(...(await middle(breakOf(figure))))
    await page.mouse.down()
    await page.mouse.move(parked[0] + 12, parked[1] + 8, { steps: 8 })
    await page.mouse.up()
    await expectAt(figure, 2)
  })

  test('sends the call on its way, and changes nothing else until it arrives or is cut short', async ({ page }) => {
    const figure = await open(page, 2)
    // A trip of a minute, so that arriving can't be what lands the call.
    await page.evaluate(() => document.documentElement.style.setProperty('--t-travel', '60000ms'))
    await button(figure, 'Next').click()
    await expect(travelling(figure)).toHaveCount(1)
    await expect(yellow(figure)).toHaveCount(0)
    await expect(verdictOf(figure)).toHaveText(verdict.waiting)
    await expect(captionOf(figure)).toHaveText(caption.server)
    await figure.evaluate((element) => (element.style.translate = '0 300vh'))
    await expect(travelling(figure)).toHaveCount(0)
    await figure.evaluate((element) => (element.style.translate = ''))
    await expectAt(figure, 2)

    await button(figure, 'Next').click()
    await expect(travelling(figure)).toHaveCount(1)
    await page.setViewportSize({ width: page.viewportSize()!.width < 700 ? 1000 : 500, height: 800 })
    await expect(travelling(figure)).toHaveCount(0)
    await expectAt(figure, 3)

    // A break put in its way takes a call that is travelling with it.
    await button(figure, 'Next').click()
    await expect(travelling(figure)).toHaveCount(1)
    await breakOf(figure).press('End')
    await expect(travelling(figure)).toHaveCount(0)
    await expectAt(figure, 5, 'join')
  })

  test('with reduced motion the call is there at once, and Play stops at the break', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 2)
    await breakOf(figure).press('ArrowRight')
    await breakOf(figure).press('ArrowRight')
    await breakOf(figure).press('ArrowRight')
    await button(figure, 'Play').click()
    await expect(figure.locator('.stepper-count')).toHaveText('Step 1 of 6')
    await expectAt(figure, 2, 'start')
    await expectAt(figure, 3, 'start')
    await expect(button(figure, 'Play')).toBeVisible()
  })

  test('Reset puts everything back and moves the focus to the break', async ({ page }) => {
    const figure = await open(page, 2)
    const before = await drawn(figure)
    await breakOf(figure).press('End')
    await button(figure, 'Back').click()
    expect(await drawn(figure)).not.toBe(before)
    await button(figure, 'Reset').click()
    await expect(breakOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('no step and no break moves the page under it or makes it scroll sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 2)
    for (const width of [340, 360, 412, 430, 480, 645, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await button(figure, 'Reset').click()
      const heights = new Set<number>()
      const measure = async () => {
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
      await measure()
      for (const [stop] of ON_THE_WAY.slice(1)) {
        await button(figure, 'Next').click()
        await expect(captionOf(figure)).toHaveText(caption[stop])
        await measure()
      }
      await breakOf(figure).press('Home')
      for (const { id } of HANDOVERS) {
        await breakOf(figure).press('ArrowRight')
        await expect(captionOf(figure)).toHaveText(caption[id])
        await measure()
      }
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the call at the server, the break beside the relay and the caption', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-2')
      await expect(figure.locator('.stage-layout:visible svg.stage:not(.stage-old)').first()).toBeVisible()
      await expect(captionOf(figure)).toHaveText(caption.server)
      await expect(verdictOf(figure)).toHaveText(verdict.waiting)
      for (const control of await figure.locator('button, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})
// phone-ring figure 2: end
// phone-ring figure 3: begin
import { phoneRingFigure3 } from '@/strings/en'

test.describe('figure 3, Should it ring at all?', () => {
  const words = phoneRingFigure3
  const { verdict, readouts, gets, caption } = words
  const time = (figure: Locator) => figure.getByRole('slider', { name: words.time, exact: true })
  const senderIs = (figure: Locator, sender: keyof typeof words.senders) =>
    figure.getByRole('radio', { name: words.senders[sender], exact: true })
  const slider = (figure: Locator, name: string) => figure.getByRole('slider', { name, exact: true })
  const flip = (figure: Locator, name: string) => figure.getByRole('switch', { name, exact: true })
  const QUIET = ['23:00', '08:00'] as const

  async function press(page: Page, key: string, times = 1) {
    for (let i = 0; i < times; i++) await page.keyboard.press(key)
  }

  /** What tests/ring/essay.test.ts pins: the verdict, what you get, Pager's words, and how many of the doors are open. */
  async function expectAnswer(
    figure: Locator,
    [rule, get, outcome, passed]: readonly [rule: keyof typeof verdict, gets: string, outcome: string, passed: number],
  ) {
    await expect(verdictOf(figure)).toHaveText(verdict[rule])
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', passed === 5 ? 'pass' : 'fault')
    await expect(readout(figure, readouts.gets)).toHaveText(get)
    await expect(readout(figure, readouts.words)).toHaveText(outcome)
    const stage = figure.locator('.stage-layout:visible')
    await expect(stage.locator('.mark.pass')).toHaveCount(passed)
    await expect(stage.locator('.mark.fault')).toHaveCount(passed === 5 ? 0 : 1)
  }

  const REST = ['quiet-hours', gets.held('08:00'), 'no call: quiet hours, held until 08:00', 1] as const
  const RINGS = ['all-clear', gets.call(), 'call', 5] as const

  test('rings once the time is dragged out of quiet hours', async ({ page }) => {
    const figure = await open(page, 3)
    await expectAnswer(figure, REST)
    await expect(captionOf(figure)).toHaveText(caption.quiet('02:00', ...QUIET))
    // Only the handle is yellow until something changes.
    await expect(figure.locator('.stage:not(.stage-old) .live')).toHaveCount(0)

    const handle = time(figure)
    await handle.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const stage = (await figure.locator('.stage-layout:visible').boundingBox())!
    const { x, y, width, height } = (await handle.boundingBox())!
    await page.mouse.move(x + width / 2, y + height / 2)
    await page.mouse.down()
    // A sixth of the day line back, which is about four hours.
    await page.mouse.move(x + width / 2 - stage.width * 0.145, y + height / 2, { steps: 8 })
    await expectAnswer(figure, RINGS)
    await page.mouse.up()
    await expect.poll(async () => (await handle.getAttribute('aria-valuetext'))!).toMatch(/^2[12]:/)
    await expect(captionOf(figure)).toHaveText(caption.clear())
    // The email, and the phone it got through to.
    await expect(figure.locator('.stage:not(.stage-old) .live')).toHaveCount(2)
  })

  test('gives every refusal its own words, from the keyboard alone', async ({ page }) => {
    const figure = await open(page, 3)
    await time(figure).focus()
    await press(page, 'Shift+ArrowLeft', 4)
    await expect(time(figure)).toHaveAttribute('aria-valuetext', '22:00')
    await expectAnswer(figure, RINGS)
    await expect(spokenBy(figure)).toHaveText(`${verdict['all-clear']}. ${readouts.gets} ${gets.call()}. ${readouts.words} call.`)
    // One step short of quiet hours, and into them.
    await press(page, 'Shift+ArrowRight')
    await expectAnswer(figure, REST)
    await press(page, 'ArrowLeft')
    await expect(time(figure)).toHaveAttribute('aria-valuetext', '22:54')
    await expectAnswer(figure, RINGS)

    await flip(figure, words.thread).focus()
    await press(page, 'Space')
    await expectAnswer(figure, ['thread-rang', gets.message(), 'no call: this thread rang in the last 2 hours', 3])
    // A thread that rang is a call that was made.
    await expect(slider(figure, words.calls)).toHaveValue('1')

    await slider(figure, words.age).focus()
    await press(page, 'ArrowRight', 28)
    await expect(slider(figure, words.age)).toHaveAttribute('aria-valuetext', '30 minutes')
    await expectAnswer(figure, ['thread-rang', gets.message(), 'no call: this thread rang in the last 2 hours', 3])
    await press(page, 'ArrowRight')
    await expect(slider(figure, words.age)).toHaveAttribute('aria-valuetext', '31 minutes')
    await expectAnswer(figure, ['too-old', gets.message(), 'no call: over 30 minutes old', 2])
    await press(page, 'ArrowLeft')

    await slider(figure, words.calls).focus()
    await press(page, 'Home')
    await expect(flip(figure, words.thread)).not.toBeChecked()
    await expectAnswer(figure, RINGS)
    await press(page, 'End')
    await expectAnswer(figure, ['daily-limit', gets.message(), 'no call: reached 5 calls today', 4])

    await senderIs(figure, 'none').focus()
    await press(page, 'ArrowLeft')
    await expectAnswer(figure, ['never-list', gets.digest('18:00'), 'digest', 0])
    await expect(captionOf(figure)).toHaveText(caption['never-list']())
  })

  test('lets an always-call sender through at night only with night calls on, and holds what is refused then', async ({ page }) => {
    const figure = await open(page, 3)
    await senderIs(figure, 'always').check()
    await expectAnswer(figure, REST)
    await expect(captionOf(figure)).toHaveText(caption['quiet-always']('02:00', ...QUIET))
    // The verdict is the one from before, so the reason is what a screen reader has to hear.
    await expect(spokenBy(figure)).toHaveText(`${caption['quiet-always']('02:00', ...QUIET)} ${verdict['quiet-hours']}.`)
    await flip(figure, words.night).click()
    await expectAnswer(figure, RINGS)
    await expect(captionOf(figure)).toHaveText(caption.waived())
    await expect(figure.locator('.stage-layout:visible .stage-label').filter({ hasText: words.values.waived })).toHaveCount(1)
    await flip(figure, words.thread).click()
    const held = 'no call: this thread rang in the last 2 hours, held until 08:00'
    await expectAnswer(figure, ['thread-rang', gets.held('08:00'), held, 3])
    await expect(captionOf(figure)).toHaveText(caption['thread-rang-held']('02:00', ...QUIET))
    await senderIs(figure, 'none').check()
    await expect(captionOf(figure)).toHaveText(caption['quiet-night']('02:00', ...QUIET))
  })

  test('Reset puts everything back and moves the focus to the time', async ({ page }) => {
    const figure = await open(page, 3)
    // The kit corrects the pitch of the hatching once it has measured the stage, a moment after the figure is live.
    await expect
      .poll(() =>
        figure.locator('.stage-layout:visible svg.stage:not(.stage-old)').evaluate((svg: SVGSVGElement) => {
          const [, scale] = svg.querySelector('pattern')!.getAttribute('patternTransform')!.match(/scale\(([\d.]+)/)!
          return Math.abs(Number(scale) * svg.getScreenCTM()!.a - 1)
        }),
      )
      .toBeLessThan(0.001)
    const before = await drawn(figure)
    await time(figure).press('End')
    await senderIs(figure, 'always').check()
    await flip(figure, words.thread).click()
    expect(await drawn(figure)).not.toBe(before)
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(time(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('no answer moves the page under it or makes it scroll sideways', async ({ page }) => {
    const figure = await open(page, 3)
    const to = {
      quiet: async () => figure.getByRole('button', { name: 'Reset' }).click(),
      'never-list': async () => senderIs(figure, 'never').check(),
      'quiet-always': async () => senderIs(figure, 'always').check(),
      waived: async () => flip(figure, words.night).check(),
      'thread-rang-held': async () => flip(figure, words.thread).check(),
      'too-old-held': async () => slider(figure, words.age).fill('60'),
      'too-old': async () => time(figure).press('Home'),
      'thread-rang': async () => slider(figure, words.age).fill('0'),
      'daily-limit': async () => {
        await flip(figure, words.thread).uncheck()
        await slider(figure, words.calls).fill('5')
      },
      clear: async () => slider(figure, words.calls).fill('4'),
    } satisfies Partial<Record<keyof typeof caption, () => Promise<void>>>
    for (const width of [340, 360, 412, 430, 480, 645, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      const heights = new Set<number>()
      for (const [key, go] of Object.entries(to) as [keyof typeof to, () => Promise<void>][]) {
        await go()
        await expect(captionOf(figure)).toHaveText(caption[key](key === 'quiet' ? '02:00' : '', ...QUIET))
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the email that quiet hours stopped, its words and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-3')
      await expectAnswer(figure, REST)
      await expect(captionOf(figure)).toHaveText(caption.quiet('02:00', ...QUIET))
      for (const control of await figure.locator('button, input, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})
// phone-ring figure 3: end
// phone-ring figure 4: begin
import { phoneRingFigure4 } from '@/strings/en'

test.describe('figure 4, Wake a sleeping phone', () => {
  const { handles, lower, verdict, caption, readouts, noWait, rings, never, dropped, sentAt, tracks } = phoneRingFigure4
  const handleOf = (figure: Locator, which: keyof typeof handles) => figure.getByRole('slider', { name: handles[which], exact: true })
  const lowerIn = (figure: Locator) => figure.getByRole('switch', { name: lower })
  const yellow = (figure: Locator) => figure.locator('.stage:not(.stage-old) .live')
  /** Not the shared `readout`, because the verdict starts with the words of a label: “The call”. */
  const valueOf = (figure: Locator, label: string) => figure.locator('.readout:not(.verdict)').filter({ hasText: label }).locator('output')

  /** What tests/ring/essay.test.ts and tests/ring/night.test.ts pin. */
  async function expectNight(
    figure: Locator,
    says: { call: keyof typeof verdict; waits: string; arrives: string; rings: string; caption: string },
  ) {
    await expect(verdictOf(figure)).toHaveText(verdict[says.call])
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', says.call === 'rings' ? 'pass' : 'fault')
    await expect(valueOf(figure, readouts.wait)).toHaveText(says.waits)
    await expect(valueOf(figure, readouts.arrives)).toHaveText(says.arrives)
    await expect(valueOf(figure, readouts.call)).toHaveText(says.rings)
    await expect(captionOf(figure)).toHaveText(says.caption)
  }
  const REST = { call: 'rings', waits: '1 h 35 min', arrives: 'at 03:05', rings: rings('01:30'), caption: caption.start() } as const

  test('an ordinary alert sent two hours later with the keyboard waits until the last window', async ({ page }) => {
    const figure = await open(page, 4)
    await expectNight(figure, REST)
    await expect(yellow(figure)).toHaveCount(0)
    const alert = handleOf(figure, 'ordinary')
    await alert.focus()
    await page.keyboard.press('Shift+ArrowRight')
    await page.keyboard.press('Shift+ArrowRight')
    await expect(alert).toHaveAttribute('aria-valuetext', sentAt.arrives('03:30', '07:15'))
    await expectNight(figure, { ...REST, waits: '3 h 45 min', arrives: 'at 07:15', caption: caption.window('03:30', '07:15') })
    // The alert where it arrived. The call's night is its own.
    await expect(yellow(figure)).toHaveCount(1)
    await expect(spokenBy(figure)).toHaveText(
      `${verdict.rings}. ${readouts.wait} 3 hours 45 minutes. ${readouts.arrives} at 07:15.`,
    )

    await page.keyboard.press('End')
    await expect(alert).toHaveAttribute('aria-valuetext', sentAt.arrives('07:54', '08:00'))
    await expectNight(figure, { ...REST, waits: '6 min', arrives: 'at 08:00', caption: caption.morning() })
    await page.keyboard.press('Home')
    await expectNight(figure, { ...REST, waits: '1 h', arrives: 'at 01:00', caption: caption.window('00:00', '01:00') })
  })

  test('both are dragged along the night, and the answer follows the finger', async ({ page }) => {
    const figure = await open(page, 4)
    const stage = figure.locator('.stage-layout:visible').first()
    await stage.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const { width } = (await stage.boundingBox())!
    /** Drags a handle by a share of the drawing's width, and lets go only after `during`. */
    const drag = async (which: keyof typeof handles, share: number, during: () => Promise<void>) => {
      const box = (await handleOf(figure, which).boundingBox())!
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + share * width, y, { steps: 8 })
      await during()
      await page.mouse.up()
    }
    // About four hours on, which is far from both windows beside it.
    await drag('ordinary', 0.35, async () => {
      await expect(valueOf(figure, readouts.arrives)).toHaveText('at 07:15')
      await expect(valueOf(figure, readouts.wait)).toHaveText(/^[12]\sh/)
    })
    await expect(captionOf(figure)).toHaveText(/^Sent at 0[45]:\d\d, .* opens at 07:15\.$/)
    await drag('call', 0.35, () => expect(valueOf(figure, readouts.call)).toHaveText(/^rings at 0[45]:\d\d$/))
    await expect(captionOf(figure)).toHaveText(/^The call was sent at 0[45]:\d\d as urgent/)
    await expect(verdictOf(figure)).toHaveText(verdict.rings)
  })

  test('a call treated as ordinary is dropped, and in an open window it can’t start', async ({ page }) => {
    const figure = await open(page, 4)
    const call = handleOf(figure, 'call')
    const label = figure.locator('.stage-layout:visible .stage-label').filter({ hasText: dropped('1\u00a0min') })
    await expect(label).toHaveCount(0)
    await lowerIn(figure).check()
    await expectNight(figure, { ...REST, call: 'dropped', rings: never, caption: caption.dropped() })
    await expect(call).toHaveAttribute('aria-valuetext', sentAt.dropped('01:30'))
    await expect(label).toBeVisible()
    await expect(figure.locator('.stage-layout:visible .hatch-fault')).toHaveCount(1)
    await expect(figure.locator('.stage-layout:visible .stage-label').filter({ hasText: tracks.lowered.split('\n')[0]! })).toBeVisible()
    await expect(figure.locator('.stage-layout:visible .mark.fault')).toHaveCount(1)
    await expect(yellow(figure)).toHaveCount(0)

    // 01:30, 02:30, 03:30, and four steps back to 03:06.
    await call.focus()
    for (const key of ['Shift+ArrowRight', 'Shift+ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft']) await page.keyboard.press(key)
    await expect(call).toHaveAttribute('aria-valuetext', sentAt['no-right']('03:06'))
    await expectNight(figure, { ...REST, call: 'no-right', rings: never, caption: caption['no-right']() })
    await expect(figure.locator('.stage-layout:visible .mark.fault')).toHaveCount(1)
    await expect(label).toHaveCount(0)

    await lowerIn(figure).uncheck()
    await expectNight(figure, { ...REST, rings: rings('03:06'), caption: caption.call('03:06') })

    // The same minute for the ordinary alert, which needs no wait there either.
    await handleOf(figure, 'ordinary').focus()
    for (const key of ['Shift+ArrowRight', 'Shift+ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft']) await page.keyboard.press(key)
    await expectNight(figure, { ...REST, waits: noWait, arrives: 'at 03:06', rings: rings('03:06'), caption: caption.open('03:06') })
  })

  test('Reset puts everything back and moves the focus to the ordinary alert', async ({ page }) => {
    const figure = await open(page, 4)
    const before = await drawn(figure)
    await handleOf(figure, 'ordinary').press('End')
    await handleOf(figure, 'call').press('Home')
    await lowerIn(figure).check()
    expect(await drawn(figure)).not.toBe(before)
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(handleOf(figure, 'ordinary')).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('no state moves the page under it, leaves the stage or makes it scroll sideways', async ({ page }) => {
    const figure = await open(page, 4)
    const [alert, call] = [handleOf(figure, 'ordinary'), handleOf(figure, 'call')]
    for (const width of [340, 360, 412, 430, 480, 645, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await figure.getByRole('button', { name: 'Reset' }).click()
      const heights = new Set<number>()
      const measure = async (says: string) => {
        await expect(captionOf(figure)).toHaveText(says)
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
        const beyond = await figure.locator('.stage-layout:visible').first().evaluate((stage) => {
          const edge = stage.getBoundingClientRect()
          return [...stage.querySelectorAll('.stage-label')]
            .filter((label) => label.getBoundingClientRect().left < edge.left || label.getBoundingClientRect().right > edge.right)
            .map((label) => label.textContent)
        })
        expect(beyond, `${width} px`).toEqual([])
      }
      await measure(caption.start())
      await alert.press('Shift+ArrowRight')
      await alert.press('Shift+ArrowRight')
      await measure(caption.window('03:30', '07:15'))
      await alert.press('End')
      await measure(caption.morning())
      await call.press('End')
      await measure(caption.call('07:54'))
      await lowerIn(figure).check()
      await measure(caption.dropped())
      await call.press('Home')
      await call.press('Shift+ArrowRight')
      await measure(caption['no-right']())
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows both alerts sent at 01:30, the answer and the caption', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-4')
      await expect(figure.locator('.stage-layout:visible svg.stage:not(.stage-old)').first()).toBeVisible()
      await expect(yellow(figure)).toHaveCount(0)
      await expectNight(figure, REST)
      for (const control of await figure.locator('button, input, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})
// phone-ring figure 4: end
// phone-ring figure 5: begin
import { phoneRingFigure5 } from '@/strings/en'

test.describe('figure 5, Beat the deadline', () => {
  const { steps, order, orders, verdict, caption, shows, showsAfter } = phoneRingFigure5
  const time = (seconds: string) => `${seconds}\u00a0s`
  const grip = (figure: Locator, step: keyof typeof steps) => figure.getByRole('slider', { name: steps[step], exact: true })
  const show = (figure: Locator, when: keyof typeof orders) =>
    figure.getByRole('group', { name: order }).getByRole('radio', { name: orders[when], exact: true })

  /** What tests/ring/essay.test.ts pins. `used` is how long the call took to show, in seconds. */
  async function expectRace(figure: Locator, says: string, used: string, tone: 'pass' | 'fault', why: keyof typeof caption) {
    await expect(verdictOf(figure)).toHaveText(says)
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', tone)
    await expect(readout(figure, shows)).toHaveText(showsAfter(time(used)))
    await expect(captionOf(figure)).toHaveText(caption[why])
  }

  /** Drags a grip sideways by some seconds of the scale. */
  async function pull(page: Page, figure: Locator, step: keyof typeof steps, seconds: number) {
    await figure.locator('.figure-stage').evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const [stage, box] = [(await figure.locator('.stage-layout:visible').boundingBox())!, (await grip(figure, step).boundingBox())!]
    const second = page.viewportSize()!.width < 700 ? (stage.width * 25) / 360 : (stage.width * 50) / 880
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + seconds * second, y, { steps: 8 })
  }

  test('loses the call with the same steps when it is shown last, and wins it back by a quicker voice', async ({ page }) => {
    const figure = await open(page, 5)
    const yellow = figure.locator('svg.stage:not(.stage-old) .live')
    await expectRace(figure, verdict.spare(time('4.6')), '0.4', 'pass', 'first')
    await expect(yellow).toHaveCount(0)
    await expect(figure.locator('.hatch')).toHaveCount(0)

    await show(figure, 'connect-first').check()
    await expectRace(figure, verdict.late(time('0.5')), '5.5', 'fault', 'last-voice')
    await expect(figure.locator('.hatch')).toHaveCount(1)
    await expect(figure.locator('.figure-stage .stage-mark.fault')).toHaveCount(1)
    await expect(yellow).toHaveCount(0)
    await expect(spokenBy(figure)).toHaveText(
      `${verdict.late('0.5 seconds')}. ${shows} ${showsAfter('5.5 seconds')}.`,
    )

    // While the grip is still held.
    await pull(page, figure, 'voice', -1.5)
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(captionOf(figure)).toHaveText(caption['last-fits'])
    await expect(figure.locator('.hatch')).toHaveCount(0)
    await expect(yellow).toHaveCount(1)
    await page.mouse.up()
  })

  test('is raced with the keyboard, to the tenth of a second', async ({ page }) => {
    const figure = await open(page, 5)
    await show(figure, 'show-first').focus()
    await page.keyboard.press('ArrowRight')
    await expect(show(figure, 'connect-first')).toBeFocused()
    await expectRace(figure, verdict.late(time('0.5')), '5.5', 'fault', 'last-voice')
    const voice = grip(figure, 'voice')
    await voice.focus()
    await expect(voice).toHaveAttribute('aria-valuetext', '4.2 seconds')
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft')
    await expect(voice).toHaveAttribute('aria-valuetext', '3.7 seconds')
    await expectRace(figure, verdict.exact(), '5.0', 'pass', 'last-fits')
    await page.keyboard.press('ArrowRight')
    await expectRace(figure, verdict.late(time('0.1')), '5.1', 'fault', 'last-show')

    // Shown first again, only that step is timed, and the voice costs nothing however long it is.
    await show(figure, 'show-first').check()
    await grip(figure, 'show').press('Shift+ArrowRight')
    await expectRace(figure, verdict.spare(time('3.6')), '1.4', 'pass', 'show')
    await grip(figure, 'show').press('Shift+ArrowLeft')
    await voice.focus()
    await page.keyboard.press('End')
    await expect(voice).toHaveAttribute('aria-valuetext', '6 seconds')
    await expectRace(figure, verdict.spare(time('4.6')), '0.4', 'pass', 'free')
    await grip(figure, 'wake').focus()
    await page.keyboard.press('Shift+ArrowRight')
    await expect(grip(figure, 'wake')).toHaveAttribute('aria-valuetext', '1.7 seconds')
    await expectRace(figure, verdict.spare(time('4.6')), '0.4', 'pass', 'wake')
    // The voice, the ringtone and waking leave 3.4 s of the scale. With a quicker voice the call can take too long.
    await grip(figure, 'show').focus()
    await page.keyboard.press('End')
    await expect(grip(figure, 'show')).toHaveAttribute('aria-valuetext', '3.4 seconds')
    await voice.focus()
    await page.keyboard.press('Home')
    await grip(figure, 'show').focus()
    await page.keyboard.press('End')
    await expectRace(figure, verdict.late(time('1.0')), '6.0', 'fault', 'first-late')
    // Past ten seconds the time keeps its tenth, so that it still adds up with the verdict.
    await show(figure, 'connect-first').check()
    await voice.press('End')
    await expectRace(figure, verdict.late(time('5.3')), '10.3', 'fault', 'last-show')
  })

  test('Reset puts everything back and moves the focus to the first grip', async ({ page }) => {
    const figure = await open(page, 5)
    const before = await drawn(figure)
    // A press that stretches nothing changes nothing.
    await grip(figure, 'voice').click()
    await expect.poll(() => drawn(figure)).toBe(before)
    await show(figure, 'connect-first').check()
    await grip(figure, 'voice').press('Shift+ArrowLeft')
    expect(await drawn(figure)).not.toBe(before)
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(grip(figure, 'wake')).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('no state moves the page under it or makes it scroll sideways', async ({ page }) => {
    const figure = await open(page, 5)
    for (const width of [340, 360, 412, 430, 480, 645, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      const heights = new Set<number>()
      const measure = async (why: keyof typeof caption) => {
        await expect(captionOf(figure)).toHaveText(caption[why])
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      }
      await figure.getByRole('button', { name: 'Reset' }).click()
      await measure('first')
      await grip(figure, 'wake').press('ArrowRight')
      await measure('wake')
      await grip(figure, 'voice').press('Home')
      await measure('free')
      await grip(figure, 'show').press('End')
      await measure('first-late')
      await show(figure, 'connect-first').check()
      await measure('last-show')
      await grip(figure, 'show').press('Home')
      await measure('last-fits')
      await grip(figure, 'voice').press('End')
      await measure('last-voice')
      await grip(figure, 'voice').press('Home')
      await grip(figure, 'ringtone').press('End')
      await measure('last-ringtone')
      // The longest time there is to print: "12.0 s after waking", and "7.0 s" over.
      await grip(figure, 'wake').press('Home')
      await grip(figure, 'show').press('End')
      await expect(readout(figure, shows)).toHaveText(showsAfter(time('12.0')))
      await measure('last-ringtone')
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the race at rest with its words, and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-5')
      await expect(figure.locator('.stage-layout:visible svg.stage:not(.stage-old)')).toBeVisible()
      await expectRace(figure, verdict.spare(time('4.6')), '0.4', 'pass', 'first')
      for (const control of await figure.locator('button, input, .handle').all()) await expect(control).toBeHidden()
    })
  })
})
// phone-ring figure 5: end
// phone-ring figure 6: begin
import { phoneRingFigure6 } from '@/strings/en'

test.describe('figure 6, Miss the call', () => {
  const words = phoneRingFigure6
  const { verdict, readouts, gets, when, caption } = words
  const LABEL = 'You haven’t heard this yet'
  const AFTER = when.after('4\u00a0min 20\u00a0s')
  /** An option of the choice with this label. First ring and the second one have the same five. */
  const option = (figure: Locator, label: string, name: string) =>
    figure.getByRole('group', { name: label, exact: true }).getByRole('radio', { name, exact: true })
  const reply = (figure: Locator, which: 'first' | 'second', to: keyof typeof words.replies) => option(figure, words[which], words.replies[to])
  const partOf = (figure: Locator, part: keyof typeof words.parts) => option(figure, words.part, words.parts[part])
  const slider = (figure: Locator, name: string) => figure.getByRole('slider', { name, exact: true })
  const flip = (figure: Locator, name: string) => figure.getByRole('switch', { name, exact: true })
  const yellow = (figure: Locator) => figure.locator('.stage-layout:visible').locator('.stage:not(.stage-old) .live, .stage-over .live')

  /** What tests/ring/essay.test.ts and playout.test.ts pin: the verdict, the rings, what you get and when. */
  async function expectEnd(figure: Locator, [says, rings, get, at]: readonly [keyof typeof verdict, number | 'unknown', keyof typeof gets, string]) {
    await expect(verdictOf(figure)).toHaveText(verdict[says])
    await expect(readout(figure, readouts.rings)).toHaveText(String(rings))
    await expect(readout(figure, readouts.gets)).toHaveText(gets[get])
    await expect(readout(figure, readouts.when)).toHaveText(at)
  }

  const REST = ['missedTwice', 2, 'message', AFTER] as const

  test('rings twice for a missed call, once for a declined one, and unheard on Do Not Disturb', async ({ page }) => {
    const figure = await open(page, 6)
    await expectEnd(figure, REST)
    await expect(captionOf(figure)).toHaveText(caption['second.ignore']({ label: LABEL }))
    await expect(yellow(figure)).toHaveCount(0)

    await reply(figure, 'first', 'decline').check()
    await expectEnd(figure, ['declined', 1, 'message', when.now()])
    await expect(captionOf(figure)).toHaveText(caption['first.decline']())
    // The ring that was cut short, and the message that comes of it.
    await expect(yellow(figure)).toHaveCount(2)
    await expect(spokenBy(figure)).toHaveText(`${verdict.declined}. ${readouts.rings} 1. ${readouts.when} ${when.now()}. ${caption['first.decline']()}`)

    await partOf(figure, 'phone').check()
    await option(figure, words.phoneState, words.phoneStates.dnd).check()
    await expectEnd(figure, ['unnoticed', 0, 'message', AFTER])
    await expect(captionOf(figure)).toHaveText(caption.dnd())
    // Both rings and the handover to the screen.
    await expect(figure.locator('.stage-layout:visible .mark.fault')).toHaveCount(3)
  })

  test('gets to every ending from the keyboard alone', async ({ page }) => {
    const figure = await open(page, 6)
    await reply(figure, 'first', 'ignore').focus()
    await page.keyboard.press('Tab')
    await expect(reply(figure, 'second', 'ignore')).toBeFocused()
    for (const [key, to, ends] of [
      ['ArrowRight', 'decline', ['declined', 2, 'message', when.after('3\u00a0min 48\u00a0s')]],
      ['ArrowRight', 'hang-up-early', ['hungUp', 2, 'message', when.after('3\u00a0min 48\u00a0s')]],
      ['ArrowRight', 'hear-it', ['handledSecond', 2, 'handled', when.after('3\u00a0min 48\u00a0s')]],
      ['ArrowRight', 'snooze', ['snoozed', 2, 'snoozed', when.in('30\u00a0min')]],
      ['ArrowLeft', 'hear-it', ['handledSecond', 2, 'handled', when.after('3\u00a0min 48\u00a0s')]],
    ] as const) {
      await page.keyboard.press(key)
      await expect(reply(figure, 'second', to)).toBeFocused()
      await expectEnd(figure, ends)
      await expect(captionOf(figure)).toHaveText(caption[`second.${to}`]())
    }
  })

  test('loses the call where the break is put, with the keys and with a drag', async ({ page }) => {
    const figure = await open(page, 6)
    const handle = slider(figure, words.break)
    await handle.focus()
    for (const [key, cut, says, at] of [
      ['ArrowRight', 'send', 'neverRang', when.now()],
      ['ArrowRight', 'deliver', 'neverRang', when.after('7\u00a0min 40\u00a0s')],
      ['ArrowRight', 'start', 'neverRang', when.after('3\u00a0min')],
      ['ArrowRight', 'show', 'unnoticed', AFTER],
    ] as const) {
      await page.keyboard.press(key)
      await expect(handle).toHaveAttribute('aria-valuetext', words.breakAt(words.gaps[cut]))
      await expectEnd(figure, [says, 0, 'message', at])
    }
    // Nobody answers, so there is nothing to lose between the screen and the voice.
    await page.keyboard.press('End')
    await expectEnd(figure, REST)
    await reply(figure, 'first', 'hear-it').check()
    await expect(captionOf(figure)).toHaveText(caption['cannot-join']())
    await reply(figure, 'second', 'hear-it').check()
    await expectEnd(figure, ['failed', 2, 'message', when.after('3\u00a0min 16\u00a0s')])
    await handle.press('Home')
    await expect(handle).toHaveAttribute('aria-valuetext', words.breakAt(null))

    await handle.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
    // The key sent it home, and it takes a moment to get there.
    let last = NaN
    await expect
      .poll(async () => {
        const before = last
        last = (await handle.boundingBox())!.x
        return last === before
      })
      .toBe(true)
    const { x, y, width, height } = (await handle.boundingBox())!
    const stage = (await figure.locator('.stage-layout:visible').boundingBox())!
    await page.mouse.move(x + width / 2, y + height / 2)
    await page.mouse.down()
    // As far as the second handover, in either drawing.
    await page.mouse.move(x + width / 2 + stage.width * 0.32, y + height / 2, { steps: 8 })
    await expect(captionOf(figure)).toHaveText(caption['phone-offline']())
    await page.mouse.up()
    await expect(handle).toHaveAttribute('aria-valuetext', words.breakAt(words.gaps.deliver))
  })

  test('has every control of the figures before it, and each part keeps what was set in it', async ({ page }) => {
    const figure = await open(page, 6)
    await partOf(figure, 'day').check()
    await slider(figure, words.time).fill('658')
    await expect(slider(figure, words.time)).toHaveAttribute('aria-valuetext', '22:58')
    await expect(captionOf(figure)).toHaveText(caption.night({ night: '23:01' }))
    await expectEnd(figure, REST)
    await slider(figure, words.time).press('ArrowRight')
    await expectEnd(figure, ['refused', 0, 'message', when.at('08:00')])
    await slider(figure, words.time).fill('1350')
    await expectEnd(figure, REST)

    // A thread that rang is a call that was made, and without a call no thread rang.
    await slider(figure, words.calls).fill('0')
    await flip(figure, words.thread).check()
    await expect(slider(figure, words.calls)).toHaveValue('1')
    await expect(captionOf(figure)).toHaveText(caption.refused({ because: words.because['thread-rang'], until: null }))
    await slider(figure, words.calls).fill('0')
    await expect(flip(figure, words.thread)).not.toBeChecked()

    await partOf(figure, 'email').check()
    await option(figure, words.sender, words.senders.never).check()
    await expectEnd(figure, ['digest', 0, 'digest', when.at('18:00')])
    await option(figure, words.sender, words.senders.none).check()
    await slider(figure, words.age).fill('60')
    await expectEnd(figure, ['refused', 0, 'message', when.now()])
    await slider(figure, words.age).fill('30')

    await partOf(figure, 'startup').check()
    await option(figure, words.order, words.orders['connect-first']).check()
    await expectEnd(figure, ['neverRang', 0, 'message', when.after('7\u00a0min 40\u00a0s')])
    await expect(captionOf(figure)).toHaveText(caption['window-missed']())
    // 0.4, 0.9 and 3.7 seconds are the five that Android allows.
    await slider(figure, words.steps.voice).fill('3700')
    await expectEnd(figure, REST)

    await partOf(figure, 'phone').check()
    await option(figure, words.phoneState, words.phoneStates.dozing).check()
    await expectEnd(figure, REST)
    await flip(figure, words.lower).check()
    await expectEnd(figure, ['unknown', 'unknown', 'unknown', when.unknown()])
    await expect(figure.locator('.stage-layout:visible .stage-label').filter({ hasText: words.notDocumented })).toHaveCount(1)
    await partOf(figure, 'startup').check()
    await expect(slider(figure, words.steps.voice)).toHaveValue('3700')
  })

  test('Reset puts everything back and moves the focus to the break', async ({ page }) => {
    const figure = await open(page, 6)
    const before = await drawn(figure)
    await reply(figure, 'first', 'snooze').check()
    await partOf(figure, 'phone').check()
    await flip(figure, words.lower).check()
    await slider(figure, words.break).press('End')
    expect(await drawn(figure)).not.toBe(before)
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(slider(figure, words.break)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  // What each part can cause. Going to another part changes the controls, and so their height.
  const setsOf = (figure: Locator): Record<keyof typeof words.parts, (() => Promise<unknown>)[]> => ({
    you: [
      ...(['decline', 'hang-up-early', 'hear-it', 'snooze', 'ignore'] as const).map((to) => () => reply(figure, 'first', to).check()),
      ...(['decline', 'hang-up-early', 'hear-it', 'snooze'] as const).map((to) => () => reply(figure, 'second', to).check()),
      ...Array.from({ length: 5 }, () => () => slider(figure, words.break).press('ArrowRight')),
    ],
    email: [() => option(figure, words.sender, words.senders.never).check(), () => option(figure, words.sender, words.senders.none).check(), () => slider(figure, words.age).fill('60')],
    day: [() => slider(figure, words.time).fill('658'), () => slider(figure, words.time).fill('900'), () => slider(figure, words.time).fill('1350'), () => flip(figure, words.thread).check(), () => flip(figure, words.thread).uncheck(), () => slider(figure, words.calls).fill('5')],
    phone: [...(['in-use', 'dnd', 'saver', 'dozing'] as const).map((to) => () => option(figure, words.phoneState, words.phoneStates[to]).check()), () => flip(figure, words.lower).check()],
    startup: [() => option(figure, words.order, words.orders['connect-first']).check(), () => slider(figure, words.steps.voice).fill('6000')],
  })

  for (const part of ['you', 'email', 'day', 'phone', 'startup'] as const)
    test(`nothing the reader sets under “${words.parts[part]}” moves the page under it, or makes it scroll sideways`, async ({ page }) => {
      const figure = await open(page, 6)
      for (const width of [340, 360, 412, 430, 457, 480, 645, 760, 1280]) {
        await page.setViewportSize({ width, height: 740 })
        await figure.getByRole('button', { name: 'Reset' }).click()
        await partOf(figure, part).check()
        const heights = new Set<number>()
        for (const change of [async () => {}, ...setsOf(figure)[part]]) {
          await change()
          heights.add(Math.round((await figure.boundingBox())!.height))
          expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
        }
        expect([...heights], `${width} px`).toHaveLength(1)
      }
    })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows both rings, the message and the caption, and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-6')
      await expect(figure.locator('.stage-layout:visible svg.stage:not(.stage-old)')).toBeVisible()
      await expectEnd(figure, REST)
      await expect(captionOf(figure)).toHaveText(caption['second.ignore']({ label: LABEL }))
      for (const control of await figure.locator('button, input, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})
// phone-ring figure 6: end
