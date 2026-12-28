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
// phone-ring figure 3: end
// phone-ring figure 4: begin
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
    const yellow = figure.locator('svg.stage .live')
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
    await expectRace(figure, verdict.exact(), '5', 'pass', 'last-fits')
    await page.keyboard.press('ArrowRight')
    await expectRace(figure, verdict.late(time('0.1')), '5.1', 'fault', 'last-show')

    // Shown first again, the voice costs nothing however long it is.
    await show(figure, 'show-first').check()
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
    await expectRace(figure, verdict.late(time('1')), '6', 'fault', 'first-late')
  })

  test('Reset puts everything back and moves the focus to the first grip', async ({ page }) => {
    const figure = await open(page, 5)
    const before = await drawn(figure)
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
      // The longest time there is to print: "12 s after waking", and "7 s" over.
      await grip(figure, 'wake').press('Home')
      await grip(figure, 'show').press('End')
      await expect(readout(figure, shows)).toHaveText(showsAfter(time('12')))
      await measure('last-ringtone')
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the race at rest with its words, and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-5')
      await expect(figure.locator('.stage-layout:visible svg.stage')).toBeVisible()
      await expectRace(figure, verdict.spare(time('4.6')), '0.4', 'pass', 'first')
      for (const control of await figure.locator('button, input, .handle').all()) await expect(control).toBeHidden()
    })
  })
})
// phone-ring figure 5: end
// phone-ring figure 6: begin
// phone-ring figure 6: end
