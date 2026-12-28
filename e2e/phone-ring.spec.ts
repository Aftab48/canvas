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
    const yellow = figure.locator('.stage .live')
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
        return { yellow: element.querySelectorAll('.stage .live').length, travelling: element.querySelectorAll('.stage-mark .live').length }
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
    await expect(figure.locator('.stage .live')).toHaveCount(2)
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
    await expect(figure.locator('.stage .live')).toHaveCount(2)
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
    await expect(figure.locator('.stage .live')).toHaveCount(2)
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
    await expect(figure.locator('.stage-layout:visible svg.stage')).toBeVisible()
    await expect(figure.locator('.live')).toHaveCount(0)
    await expect(captionOf(figure)).toHaveText(phoneRingFigure1.caption.locked)
    await expect(verdictOf(figure)).toHaveText(phoneRingFigure1.verdict['full-screen'])
    for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
  })
})

// phone-ring figure 2: begin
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
    await expect(figure.locator('.stage .live')).toHaveCount(0)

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
    await expect(figure.locator('.stage .live')).toHaveCount(2)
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
        figure.locator('.stage-layout:visible svg.stage').evaluate((svg: SVGSVGElement) => {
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
// phone-ring figure 4: end
// phone-ring figure 5: begin
// phone-ring figure 5: end
// phone-ring figure 6: begin
// phone-ring figure 6: end
