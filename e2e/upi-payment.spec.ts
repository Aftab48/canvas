import type { Locator, Page } from '@playwright/test'
import { contentsRows } from '@/content'
import { meta } from '@/content/upi-payment/meta'
import { rupees } from '@/kit/format'
import { followVerdict, messagesBy, officialName, run, SAMPLE_PAYMENT, sayingOf } from '@/lib/upi'
import { kit, site, upiPaymentFigure1 } from '@/strings/en'
import { expect, test } from './test'

const ESSAY = '/upi-payment'

/** Opens the page a reader gets, scrolls to a figure and waits until React runs it. */
async function open(page: Page, n: number) {
  await page.goto(ESSAY)
  const figure = page.locator(`#figure-${n}`)
  await figure.scrollIntoViewIfNeeded()
  await expect(page.locator(`[data-figure="upi-payment/${n}"]`)).toHaveAttribute('data-live', 'true')
  return figure
}

const button = (figure: Locator, name: string) => figure.getByRole('button', { name, exact: true })
const verdictOf = (figure: Locator) => figure.locator('.verdict')
const readout = (figure: Locator, label: string) => figure.locator('.readout').filter({ hasText: label }).locator('output')
const spokenBy = (figure: Locator) => figure.locator('[role=status]')
const captionOf = (figure: Locator) => figure.locator('p.figure-caption')
const stepOf = (figure: Locator) => figure.locator('.stepper-count')
/** The words on the drawing that shows, and among them the strips under your bank and their bank. */
const labels = (figure: Locator) => figure.locator('.stage-layout:visible .stage-label')
const strips = (figure: Locator) => labels(figure).filter({ hasText: /^(\?|[+\u2212]?₹[\d,]+)$/ })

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

const payment = run(SAMPLE_PAYMENT)
const amount = rupees(SAMPLE_PAYMENT.amountPaise)

test.describe('figure 1, Follow one payment', () => {
  const { title, send, steps, map, readouts, verdict } = upiPaymentFigure1
  const caption = upiPaymentFigure1.caption({
    amount,
    messages: 14,
    address: SAMPLE_PAYMENT.shopAddress,
    shop: SAMPLE_PAYMENT.shopName,
  })
  const messages = (figure: Locator) => readout(figure, readouts.messages)
  const name = (figure: Locator) => readout(figure, readouts.name)

  test('sends a payment that goes by in five seconds, and steps back to the money being out and not yet in', async ({ page }) => {
    const figure = await open(page, 1)
    await expect(verdictOf(figure)).toHaveText(verdict.ready)
    await expect(captionOf(figure)).toHaveText(caption.start)
    await expect(strips(figure)).toHaveText(['₹0', '₹0'])

    await button(figure, send).click()
    await expect(captionOf(figure)).toHaveText(caption.replaying)
    await expect(figure.locator('.stage-layout .live')).not.toHaveCount(0)
    // It takes 4.9 seconds, which is as long as an assertion waits by itself.
    await expect(verdictOf(figure)).toHaveText(verdict.paid, { timeout: 15_000 })
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(stepOf(figure)).toHaveText('Step 17 of 17')
    await expect(messages(figure)).toHaveText('14 of 14')
    await expect(captionOf(figure)).toHaveText(caption.replayed)
    await expect(strips(figure)).toHaveText([`\u2212${amount}`, `+${amount}`])
    // Not a word was read out on the way.
    await expect(spokenBy(figure)).toHaveText(new RegExp(`^Step 17 of 17\\. ${verdict.paid}\\. .*${caption.replayed}$`))

    for (let i = 0; i < 6; i++) await button(figure, kit.back).click()
    await expect(stepOf(figure)).toHaveText('Step 11 of 17')
    await expect(verdictOf(figure)).toHaveText(verdict.taken)
    await expect(strips(figure)).toHaveText(['\u2212₹180', '₹0'])
    await expect(messages(figure)).toHaveText('9 of 14')
    await expect(name(figure)).toHaveText('RespPay, type DEBIT')
    await expect(captionOf(figure)).toHaveText(caption.debitReply)
  })

  test('goes hop by hop with the keyboard, and says at each what the library says', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 1)
    await button(figure, kit.next).focus()
    for (const [i, step] of payment.steps.entries()) {
      await page.keyboard.press(i % 2 ? 'Space' : 'Enter')
      await expect(stepOf(figure)).toHaveText(`Step ${i + 1} of 17`)
      await expect(verdictOf(figure)).toHaveText(verdict[followVerdict(step)])
      await expect(messages(figure)).toHaveText(`${messagesBy(payment, i)} of 14`)
      await expect(name(figure)).toHaveText(readouts.names[officialName(step)](step.message ?? '', step.type ?? ''))
      await expect(labels(figure).last()).toContainText(map.says[sayingOf(step)])
      // An envelope for each of the 14 messages, and none for a scan, a PIN or a screen.
      await expect(figure.locator('.stage-layout .stage-mark:not(.mark) > .mark')).toHaveCount(step.message ? 1 : 0)
    }
    await expect(verdictOf(figure)).toHaveText(verdict.paid)
    await expect(button(figure, kit.next)).toBeFocused()

    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    await expect(stepOf(figure)).toHaveText('Step 16 of 17')
    await expect(verdictOf(figure)).toHaveText(verdict.shops)
  })

  test('takes the money only when the message has arrived', async ({ page }) => {
    const figure = await open(page, 1)
    for (let i = 0; i < 10; i++) await button(figure, kit.next).click()
    const onTheWay = await figure.evaluate(async (element, next) => {
      const press = [...element.querySelectorAll('button')].find(({ textContent }) => textContent === next)!
      press.click()
      for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame)
      return [element.querySelector('.stepper-count')!, ...element.querySelectorAll('.stage-label')].map(({ textContent }) => textContent)
    }, kit.next)
    expect(onTheWay).toContain('Step 11 of 17')
    expect(onTheWay.filter((words) => words === '₹0')).toHaveLength(2)
    await expect(strips(figure)).toHaveText(['\u2212₹180', '₹0'])
    // What the reader's last press changed: the message, and the account it told of.
    await expect(figure.locator('.stage-layout .live')).toHaveCount(2)
  })

  test('with reduced motion goes straight to the end, and leaves the whole way drawn', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 1)
    await button(figure, send).focus()
    await page.keyboard.press('Enter')
    await expect(verdictOf(figure)).toHaveText(verdict.paid)
    await expect(captionOf(figure)).toHaveText(caption.replayed)
    await expect(figure.locator('.stage-layout .line-route')).toHaveCount(5)
    await button(figure, kit.back).click()
    await expect(figure.locator('.stage-layout .line-route')).toHaveCount(1)
  })

  test('hands a payment on its way over to Play, which goes on from the same step', async ({ page }) => {
    const figure = await open(page, 1)
    await button(figure, send).click()
    // The PIN takes a second and a half, the longest step there is.
    await expect(verdictOf(figure)).toHaveText(verdict.payeeName)
    await button(figure, kit.play).click()
    await expect(captionOf(figure)).toHaveText(caption.pin)
    await expect(button(figure, kit.pause)).toBeVisible()
    await expect(captionOf(figure)).toHaveText(caption.payRequest)
    await expect(stepOf(figure)).toHaveText('Step 7 of 17')
  })

  test('Reset stops a payment on its way, puts everything back and moves the focus to the first control', async ({ page }) => {
    const figure = await open(page, 1)
    const before = await drawn(figure)
    await button(figure, send).click()
    await expect(verdictOf(figure)).toHaveText(verdict.payeeName)
    expect(await drawn(figure)).not.toBe(before)
    await button(figure, kit.reset).click()
    await expect(button(figure, send)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
    await expect(stepOf(figure)).toHaveText(steps(17))
    await page.waitForTimeout(700)
    expect(await drawn(figure)).toBe(before)
  })

  test('moves nothing under the figure from step to step', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 1)
    for (const width of [360, 412, 430, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await button(figure, kit.reset).click()
      const heights = await figure.evaluate(async (element, [send, next]) => {
        const press = async (name: string) => {
          const found = [...element.querySelectorAll('button')].find(({ textContent }) => textContent === name)!
          found.click()
          for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame)
          return Math.round(element.getBoundingClientRect().height)
        }
        const all = [Math.round(element.getBoundingClientRect().height)]
        for (let step = 0; step < 17; step++) all.push(await press(next!))
        return [...all, await press(send!)]
      }, [send, kit.next])
      expect(heights).toHaveLength(19)
      expect([...new Set(heights)], `${width} px`).toHaveLength(1)
      await expect(captionOf(figure)).toHaveText(caption.replayed)
    }
  })

  test('scrolls nothing sideways at 360 px, at rest or at the end', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 1)
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(await overflow()).toBeLessThanOrEqual(0)
    await button(figure, send).click()
    await expect(verdictOf(figure)).toHaveText(verdict.paid)
    expect(await overflow()).toBeLessThanOrEqual(0)
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the map at rest with its caption, and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-1')
      await expect(figure.getByRole('heading', { name: title })).toBeVisible()
      await expect(figure.locator('.stage-layout:visible svg.stage')).toHaveCount(1)
      await expect(strips(figure)).toHaveText(['₹0', '₹0'])
      await expect(labels(figure).filter({ hasText: /^Scan$/ })).toBeVisible()
      await expect(figure.locator('.live')).toHaveCount(0)
      await expect(captionOf(figure)).toHaveText(caption.start)
      await expect(verdictOf(figure)).toBeVisible()
      for (const control of await figure.locator('button').all()) await expect(control).toBeHidden()
    })
  })
})

test('the essay has a page with its title and its figure under it', async ({ page }) => {
  await page.goto(ESSAY)
  await expect(page).toHaveTitle(site.pageTitle(meta.title))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(meta.title)
  await expect(page.locator('#figure-1')).toBeVisible()
})

test('its contents row leads there, and shows a still that nobody can grab', async ({ page }) => {
  await page.goto('/')
  const entry = contentsRows().find(({ slug }) => slug === 'upi-payment')
  if (!entry || entry.coming) throw new Error('Essay 2 should be published')
  const row = page.locator('.contents-row').filter({ hasText: entry.title })
  await expect(row.locator('.contents-promise')).toHaveText(entry.promise)
  await expect(row.locator('.contents-time')).toHaveText(site.readingTime(entry.readingMinutes))
  const still = row.locator('.contents-still')
  await expect(still).toBeVisible()
  await expect(still).toHaveAttribute('aria-hidden', 'true')
  await expect(still.locator('.live, text')).toHaveCount(0)
  await row.getByRole('link', { name: entry.title }).click()
  await expect(page).toHaveURL(new RegExp(`${ESSAY}$`))
})

// upi-payment figure 2: begin
// upi-payment figure 2: end
// upi-payment figure 3: begin
// upi-payment figure 3: end
// upi-payment figure 4: begin
// upi-payment figure 4: end
// upi-payment figure 5: begin
// upi-payment figure 5: end
// upi-payment figure 6: begin
import { upiPaymentFigure6 } from '@/strings/en'

test.describe('figure 6, Settle up', () => {
  const { banks, caption, due, payments, readouts, received, sent, settle, send, time, title, verdict } = upiPaymentFigure6
  const all = `200 ${payments[1]}`
  const captionAtRest = caption.day('₹1,06,433', all, '63%')
  const captionSettled = caption.settled('₹27,521 from Monsoon Bank and ₹11,923 from Lantern Bank', 2, all)

  const handle = (figure: Locator) => figure.getByRole('slider', { name: time.name, exact: true })
  /** What stands in the row of each bank after its name. */
  const rows = async (figure: Locator) => {
    const words = await labels(figure).allTextContents()
    const names = Object.values(banks)
    return names.map((name) => {
      const row = words.slice(words.indexOf(name) + 1)
      const next = row.findIndex((word) => names.includes(word))
      return next < 0 ? row : row.slice(0, next)
    })
  }
  const PAID = [['pays ₹27,521'], ['pays ₹11,923'], ['gets ₹8,193'], ['gets ₹31,251']]
  const UNPAID = [
    ['₹43,164', '₹15,643'],
    ['₹26,270', '₹14,347'],
    ['₹22,672', '₹30,865'],
    ['₹14,327', '₹45,578'],
  ]
  /** The length of the bars of the first bank from the top, both together, in drawing units. */
  const length = (figure: Locator) =>
    figure
      .locator('.stage-layout:visible svg.stage g:not([transform]) > path:is(.solid, .live)')
      .first()
      .evaluate((path) => (path as SVGPathElement).getBBox().width)

  test('settles 200 payments with one press, and leaves each bank one amount', async ({ page }) => {
    const figure = await open(page, 6)
    await expect(verdictOf(figure)).toHaveText(verdict.owed('₹1,06,433'))
    await expect(captionOf(figure)).toHaveText(captionAtRest)
    await expect(readout(figure, readouts.payments)).toHaveText('200')
    await expect(readout(figure, readouts.sent)).toHaveText('₹1,06,433')
    await expect(readout(figure, readouts.moved)).toHaveText(readouts.notYet)
    expect(await rows(figure)).toEqual(UNPAID)
    // The one yellow thing at rest is the handle.
    await expect(figure.locator('.stage-layout:visible .live')).toHaveCount(1)
    const before = await length(figure)

    await button(figure, settle).click()
    await expect(verdictOf(figure)).toHaveText(verdict.settled('', '₹39,444'))
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(captionOf(figure)).toHaveText(captionSettled)
    await expect(readout(figure, readouts.moved)).toHaveText('₹39,444')
    expect(await rows(figure)).toEqual(PAID)
    await expect(figure.locator('.stage-layout:visible .live')).toHaveCount(5)
    await expect(figure.locator('.stage-layout:visible .line-past')).toHaveCount(4)
    // Monsoon Bank's bar is now as long as the 27,521 rupees it pays, where the two were 43,164 and 15,643.
    await expect.poll(async () => (await length(figure)) / before).toBeCloseTo(27_521 / (43_164 + 15_643), 2)
    await expect(spokenBy(figure)).toContainText('39,444 rupees settles it all. Monsoon Bank pays 27,521 rupees, Lantern Bank pays 11,923 rupees')
  })

  test('goes through the day and settles part of it with the keyboard', async ({ page }) => {
    const figure = await open(page, 6)
    await handle(figure).focus()
    await expect(handle(figure)).toHaveAttribute('aria-valuetext', time.at.end('', all))
    for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowLeft')
    await expect(handle(figure)).toHaveAttribute('aria-valuetext', '18:30, 169 payments sent')
    await expect(captionOf(figure)).toHaveText(caption.soFar('18:30', '169 payments'))
    await expect(verdictOf(figure)).toHaveText(verdict.owed('₹89,169'))

    await page.keyboard.press('Tab')
    await expect(button(figure, settle)).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(verdictOf(figure)).toHaveText(verdict.settled('', '₹29,628'))
    await expect(captionOf(figure)).toContainText('cover all 169 payments so far.')

    // To go on after settling brings the whole of every bar back.
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('End')
    await expect(verdictOf(figure)).toHaveText(verdict.owed('₹1,06,433'))
    expect(await rows(figure)).toEqual(UNPAID)

    await page.keyboard.press('Home')
    await expect(handle(figure)).toHaveAttribute('aria-valuetext', time.at.start())
    await expect(verdictOf(figure)).toHaveText(verdict.empty())
    await expect(captionOf(figure)).toHaveText(caption.empty('21:00'))
    await expect(button(figure, settle)).toBeDisabled()

    // The first ten minutes, before Monsoon Bank has sent or received a rupee.
    await page.keyboard.press('ArrowRight')
    await button(figure, settle).click()
    expect((await rows(figure))[0]).toEqual([due.even()])
  })

  test('follows the finger through the day, and a tap on the scale', async ({ page }) => {
    const figure = await open(page, 6)
    const drawing = figure.locator('.stage-layout:visible')
    // The figure is taller than a phone, and the mouse can only reach what is on the screen.
    await drawing.scrollIntoViewIfNeeded()
    const [box, stage] = [(await handle(figure).boundingBox())!, (await drawing.boundingBox())!]
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(stage.x + stage.width / 2, y, { steps: 6 })
    // Before it is let go. The middle of the day is 09:00.
    await expect(handle(figure)).toHaveAttribute('aria-valuetext', /^(08:[45]0|09:[01]0), \d\d payments sent$/)
    await expect(labels(figure).filter({ hasText: sent })).toBeVisible()
    await expect(verdictOf(figure)).toHaveText(/^₹[\d,]+ to sort out$/)
    await page.mouse.up()

    // A browser reports the release a moment later, and until then the handle takes no other press.
    await expect(figure.locator('[data-held]')).toHaveCount(0)
    // Among the payments above the handle, in the hours after 02:32 when nothing is sent.
    await page.mouse.click(stage.x + stage.width * 0.27, y - 28)
    await expect(handle(figure)).toHaveAttribute('aria-valuetext', /^0[23]:\d0, 30 payments sent$/)
  })

  test('sends the day again without a word on the way, and settles what has gone out when the reader stops it', async ({ page }) => {
    const figure = await open(page, 6)
    await handle(figure).press('Home')
    await expect(spokenBy(figure)).toContainText(verdict.empty())
    /** Presses the button, waits until the handle has come some way, and says what the figure shows and has read out. */
    const halfway = (then: string | null) =>
      figure.evaluate(
        async (element, [send, then]) => {
          const press = (name: string) => [...element.querySelectorAll('button')].find(({ textContent }) => textContent === name)!.click()
          const frame = () => new Promise(requestAnimationFrame)
          const place = () => element.querySelector('[role=slider]')!.getAttribute('aria-valuetext')
          const start = place()
          press(send!)
          while (element.querySelector('.verdict')!.textContent!.includes('Nothing') || place() === start) await frame()
          if (then) press(then)
          await frame()
          const shown = {
            caption: element.querySelector('p.figure-caption')!.textContent,
            yellow: element.querySelectorAll('.stage-layout .live').length,
            spoken: element.querySelector('[role=status]')!.textContent,
            place: place(),
          }
          for (let i = 0; i < 10; i++) await frame()
          return { ...shown, later: place() }
        },
        [send, then] as const,
      )

    const going = await halfway(null)
    expect(going.caption).toBe(caption.sending)
    expect(going.yellow).toBe(1)
    expect(going.spoken).toContain(verdict.empty())
    await expect(captionOf(figure)).toHaveText(captionAtRest)
    await expect(verdictOf(figure)).toHaveText(verdict.owed('₹1,06,433'))
    expect(await rows(figure)).toEqual(UNPAID)
    await expect(spokenBy(figure)).toContainText('106,433 rupees to sort out. Payments 200.')

    const stopped = await halfway(settle)
    expect(stopped.later).toBe(stopped.place)
    expect(stopped.caption).toContain('so far.')
    await expect(verdictOf(figure)).toHaveText(/^₹[\d,]+ settles it all$/)
  })

  test('with reduced motion sends the whole day at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 6)
    await handle(figure).press('Home')
    await button(figure, send).click()
    await expect(verdictOf(figure)).toHaveText(verdict.owed('₹1,06,433'))
    await expect(handle(figure)).toHaveAttribute('aria-valuetext', time.at.end('', all))
    await expect(captionOf(figure)).toHaveText(captionAtRest)
  })

  test('reads out what a button came to, also when it came to the same as before', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 6)
    await expect(spokenBy(figure)).toBeEmpty()
    // The whole day has been sent already, so a second one ends where it began.
    await button(figure, send).click()
    await expect(spokenBy(figure)).toHaveText('106,433 rupees to sort out.')

    await button(figure, settle).click()
    await expect(spokenBy(figure)).toHaveText(/ settles it all\. .* Moves between banks 39,444 rupees\.$/)
    await button(figure, settle).click()
    await expect(spokenBy(figure)).toHaveText(/ settles it all\. .* Jackfruit Bank gets 31,251 rupees\.$/)
  })

  test('Reset puts everything back, also while the day goes by, and moves the focus to the time of day', async ({ page }) => {
    const figure = await open(page, 6)
    const before = await drawn(figure)
    await handle(figure).press('Shift+ArrowLeft')
    await button(figure, settle).click()
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    expect(await drawn(figure)).not.toBe(before)
    await button(figure, kit.reset).click()
    await expect(handle(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)

    await figure.evaluate(async (element, names) => {
      for (const name of names) {
        ;[...element.querySelectorAll('button')].find(({ textContent }) => textContent === name)!.click()
        for (let frame = 0; frame < 6; frame++) await new Promise(requestAnimationFrame)
      }
    }, [send, kit.reset])
    await expect.poll(() => drawn(figure)).toBe(before)
    await page.waitForTimeout(300)
    expect(await drawn(figure)).toBe(before)
  })

  test('keeps one height at every time of the day, settled or not, on every width of phone', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 6)
    // Every forty minutes, which has one, two and three banks to pay.
    for (const width of [340, 360, 412, 430, 480, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await button(figure, kit.reset).click()
      const heights = await figure.evaluate(
        async (element, [settle, stops]) => {
          const grip = element.querySelector('[role=slider]')!
          const button = [...element.querySelectorAll('button')].find(({ textContent }) => textContent === settle)!
          // Nothing moves, so there is no frame to wait for, and with 73 heights at each width the frames would add up.
          const measure = async () => {
            await new Promise((done) => setTimeout(done))
            return Math.round(element.getBoundingClientRect().height)
          }
          const all = [await measure()]
          for (let stop = 0; stop < stops; stop += 4) {
            button.click()
            all.push(await measure())
            for (let i = 0; i < 4; i++) grip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
            all.push(await measure())
          }
          return all
        },
        [settle, 144] as const,
      )
      expect(heights).toHaveLength(73)
      expect([...new Set(heights)], `${width} px`).toHaveLength(1)
      await expect(verdictOf(figure)).toHaveText(verdict.empty())
    }
  })

  test('scrolls nothing sideways at 360 px, at either end of the day', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    const figure = await open(page, 6)
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(await overflow()).toBeLessThanOrEqual(0)
    await button(figure, settle).click()
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    expect(await overflow()).toBeLessThanOrEqual(0)
    await handle(figure).press('Home')
    expect(await overflow()).toBeLessThanOrEqual(0)
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the day at rest with its caption, and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-6')
      await expect(figure.getByRole('heading', { name: title })).toBeVisible()
      await expect(figure.locator('.stage-layout:visible svg.stage')).toHaveCount(1)
      expect(await rows(figure)).toEqual(UNPAID)
      await expect(labels(figure).filter({ hasText: received })).toBeVisible()
      await expect(captionOf(figure)).toHaveText(captionAtRest)
      await expect(verdictOf(figure)).toBeVisible()
      for (const control of await figure.locator('button, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})
// upi-payment figure 6: end
