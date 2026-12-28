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
import { phoneRingFigure4 } from '@/strings/en'

test.describe('figure 4, Wake a sleeping phone', () => {
  const { handles, lower, verdict, caption, readouts, noWait, never, dropped, sentAt, tracks } = phoneRingFigure4
  const handleOf = (figure: Locator, which: keyof typeof handles) => figure.getByRole('slider', { name: handles[which], exact: true })
  const lowerIn = (figure: Locator) => figure.getByRole('switch', { name: lower })
  const yellow = (figure: Locator) => figure.locator('.stage .live')
  /** Not the shared `readout`, because the verdict starts with the words of a label: “The call rings”. */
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
    await expect(valueOf(figure, readouts.rings)).toHaveText(says.rings)
    await expect(captionOf(figure)).toHaveText(says.caption)
  }
  const REST = { call: 'rings', waits: '1 h 35 min', arrives: 'at 03:05', rings: 'at 01:30', caption: caption.start() } as const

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
    await drag('call', 0.35, () => expect(valueOf(figure, readouts.rings)).toHaveText(/^at 0[45]:\d\d$/))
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
    await expectNight(figure, { ...REST, rings: 'at 03:06', caption: caption.call('03:06') })

    // The same minute for the ordinary alert, which needs no wait there either.
    await handleOf(figure, 'ordinary').focus()
    for (const key of ['Shift+ArrowRight', 'Shift+ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft']) await page.keyboard.press(key)
    await expectNight(figure, { ...REST, waits: noWait, arrives: 'at 03:06', rings: 'at 03:06', caption: caption.open('03:06') })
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
      await expect(figure.locator('.stage-layout:visible svg.stage').first()).toBeVisible()
      await expect(yellow(figure)).toHaveCount(0)
      await expectNight(figure, REST)
      for (const control of await figure.locator('button, input, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})
// phone-ring figure 4: end
// phone-ring figure 5: begin
// phone-ring figure 5: end
// phone-ring figure 6: begin
// phone-ring figure 6: end
