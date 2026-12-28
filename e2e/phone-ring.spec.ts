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
    await expect(spokenBy(figure)).toHaveText(`${verdict.declined}. ${readouts.rings} 1. ${readouts.when} ${when.now()}.`)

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
      ['ArrowRight', 'send', 'noPush', when.now()],
      ['ArrowRight', 'deliver', 'unnoticed', when.after('7\u00a0min 40\u00a0s')],
      ['ArrowRight', 'start', 'failed', when.after('3\u00a0min')],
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
    await expectEnd(figure, ['unnoticed', 0, 'message', when.after('7\u00a0min 40\u00a0s')])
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

  test('nothing the reader sets in a part moves the page under it, or makes it scroll sideways', async ({ page }) => {
    const figure = await open(page, 6)
    // What each part can cause. Going to another part changes the controls, and so their height.
    const sets: Record<keyof typeof words.parts, (() => Promise<unknown>)[]> = {
      you: [
        ...(['decline', 'hang-up-early', 'hear-it', 'snooze', 'ignore'] as const).map((to) => () => reply(figure, 'first', to).check()),
        ...(['decline', 'hang-up-early', 'hear-it', 'snooze'] as const).map((to) => () => reply(figure, 'second', to).check()),
        ...Array.from({ length: 5 }, () => () => slider(figure, words.break).press('ArrowRight')),
      ],
      email: [() => option(figure, words.sender, words.senders.never).check(), () => option(figure, words.sender, words.senders.none).check(), () => slider(figure, words.age).fill('60')],
      day: [() => slider(figure, words.time).fill('658'), () => slider(figure, words.time).fill('900'), () => slider(figure, words.time).fill('1350'), () => flip(figure, words.thread).check(), () => flip(figure, words.thread).uncheck(), () => slider(figure, words.calls).fill('5')],
      phone: [...(['in-use', 'dnd', 'saver', 'dozing'] as const).map((to) => () => option(figure, words.phoneState, words.phoneStates[to]).check()), () => flip(figure, words.lower).check()],
      startup: [() => option(figure, words.order, words.orders['connect-first']).check(), () => slider(figure, words.steps.voice).fill('6000')],
    }
    for (const width of [340, 360, 412, 430, 457, 480, 645, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      for (const [part, changes] of Object.entries(sets) as [keyof typeof sets, (typeof sets)['you']][]) {
        await figure.getByRole('button', { name: 'Reset' }).click()
        await partOf(figure, part).check()
        const heights = new Set<number>()
        for (const change of [async () => {}, ...changes]) {
          await change()
          heights.add(Math.round((await figure.boundingBox())!.height))
          expect(await overflow(page), `${part} at ${width} px`).toBeLessThanOrEqual(0)
        }
        expect([...heights], `${part} at ${width} px`).toHaveLength(1)
      }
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
