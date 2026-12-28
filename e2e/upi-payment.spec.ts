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
import { after, breakAt, breakCaption, BREAKS, breakVerdict, brokenPayment, waitsBy, type BreakHop, type BreakKind, type LateEnding } from '@/lib/upi'
import { upiPaymentFigure5 } from '@/strings/en'

test.describe('figure 5, Break a hop', () => {
  const words = upiPaymentFigure5
  const verdict = words.verdict(amount)
  const caption = words.caption(amount)
  const marker = (figure: Locator) => figure.getByRole('slider', { name: words.handle, exact: true })
  const option = (figure: Locator, name: string) => figure.getByRole('radio', { name, exact: true })
  const left = (figure: Locator) => readout(figure, words.readouts.left)
  const envelopes = (figure: Locator) => figure.locator('.stage-layout .stage-mark:not(.mark) > .mark')
  /** What stands on the shop's speaker while the payment is pending, then the two strips. */
  const PENDING = ['?', `\u2212${amount}`, '?']
  const strip = (paise: number | null) => (paise === null ? '?' : `${paise > 0 ? '+' : ''}${rupees(paise)}`)

  /** The middle of the marker on the page. */
  async function middle(figure: Locator) {
    const { x, y, width, height } = (await marker(figure).boundingBox())!
    return { x: x + width / 2, y: y + height / 2 }
  }

  /** Every payment the figure can play, as the reader would set it up. */
  const plays: { hop: BreakHop; kind: BreakKind; later: LateEnding | null }[] = [
    ...BREAKS.flatMap((hop) =>
      (['fail', 'stall'] as const).filter((kind) => breakAt(hop, kind).kind === kind).map((kind) => ({ hop, kind, later: null })),
    ),
    { hop: 'creditReply', kind: 'stall', later: 'creditedLate' },
    { hop: 'creditReply', kind: 'stall', later: 'returnedLate' },
  ]

  test('a no before the debit costs nothing, and silence after it leaves the money nowhere', async ({ page }) => {
    const figure = await open(page, 5)
    await expect(verdictOf(figure)).toHaveText(verdict.pending)
    await expect(captionOf(figure)).toHaveText(caption.creditUnanswered)
    await expect(strips(figure)).toHaveText(PENDING)

    // Past the request to their bank, which can only fail, to your bank's answer.
    await marker(figure).focus()
    await page.keyboard.press('ArrowLeft')
    await expect(option(figure, words.kinds.stall)).toBeDisabled()
    await page.keyboard.press('ArrowLeft')
    await expect(marker(figure)).toHaveAttribute('aria-valuetext', words.stops.debitReply)
    // The hop in between has only the one, which was no choice of the reader's.
    await expect(option(figure, words.kinds.stall)).toBeChecked()
    await expect(captionOf(figure)).toHaveText(caption['before debitUnanswered'])
    await option(figure, words.kinds.fail).check()
    await expect(verdictOf(figure)).toHaveText(verdict.set)
    await expect(labels(figure).filter({ hasText: /^Meena\s?Stores$/ })).toBeVisible()
    await expect(captionOf(figure)).toHaveText(caption['before debitDeclined'])
    await expect(option(figure, words.later.creditedLate)).toBeDisabled()

    await button(figure, words.send).focus()
    await page.keyboard.press('Enter')
    await expect(verdictOf(figure)).toHaveText(verdict.failed, { timeout: 15_000 })
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'fault')
    await expect(strips(figure)).toHaveText(['₹0', '₹0'])
    await expect(left(figure)).toHaveText(words.readouts.nothing)
    await expect(spokenBy(figure)).toHaveText(new RegExp(`^${verdict.failed}\\. `))

    await button(figure, kit.reset).click()
    await expect(marker(figure)).toBeFocused()
    await expect(spokenBy(figure)).toHaveText(new RegExp(`^${verdict.pending}\\. .*${caption.creditUnanswered}$`))
    await button(figure, words.send).click()
    await expect(verdictOf(figure)).toHaveText(verdict.sending)
    await expect(captionOf(figure)).toHaveText(caption.sending)
    await expect(verdictOf(figure)).toHaveText(verdict.pending, { timeout: 15_000 })
    await expect(left(figure)).toHaveText(`${amount}, within 5 days`)
    await expect(strips(figure)).toHaveText(PENDING)
    // Nothing is read out on the way, and then the verdict, although it is the one from before the payment.
    await expect(spokenBy(figure)).toHaveText(`${verdict.pending}.`)

    await option(figure, words.later.returnedLate).check()
    await expect(verdictOf(figure)).toHaveText(verdict.returnedLate, { timeout: 15_000 })
    await expect(strips(figure)).toHaveText(['₹0', '₹0'])
    await expect(left(figure)).toHaveText(words.readouts.nothing)
    await expect(spokenBy(figure)).toHaveText(
      `${verdict.returnedLate}. ${words.readouts.left} ${words.readouts.nothing}. ${caption.returnedLate}`,
    )
  })

  test('says about each break what the library says, with the keyboard alone', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 5)
    for (const { hop, kind, later } of plays) {
      const { fault } = breakAt(hop, kind)
      const { result, last } = brokenPayment(SAMPLE_PAYMENT, fault, later)
      const now = after(result, last)
      await button(figure, kit.reset).press('Enter')
      await expect(marker(figure)).toBeFocused()
      await page.keyboard.press('Home')
      for (let i = 0; i < BREAKS.indexOf(hop); i++) await page.keyboard.press('ArrowRight')
      await expect(marker(figure)).toHaveAttribute('aria-valuetext', words.stops[hop])
      if (!(await option(figure, words.kinds[kind]).isChecked())) {
        await page.keyboard.press('Tab')
        await page.keyboard.press(kind === 'stall' ? 'ArrowRight' : 'ArrowLeft')
      }
      await expect(captionOf(figure)).toHaveText(caption[breakCaption('set', fault, null)])
      await button(figure, words.send).press('Space')
      if (later) await option(figure, words.later[later]).press('Space')
      await expect(verdictOf(figure)).toHaveText(verdict[breakVerdict('done', result, later)])
      await expect(captionOf(figure)).toHaveText(caption[breakCaption('done', fault, later)])
      const accounts = [strip(now.yourChangePaise), strip(now.shopChangePaise)]
      await expect(strips(figure)).toHaveText(now.shopShows === 'pending' ? PENDING : accounts)
      const { waits, none } = waitsBy(result, last)
      for (const { id } of waits) await expect(labels(figure).filter({ hasText: words.waits.names[id] })).toBeVisible()
      if (none) await expect(labels(figure).filter({ hasText: words.waits.none[none] })).toBeVisible()
      // A no is told by hatching and a cross, silence by hatching and two strokes, and never by the colour alone.
      await expect(figure.locator('.stage-layout .hatch-fault')).toHaveCount(1)
    }
  })

  test('takes the break where a finger drags it or taps, and not where it taps beside a line', async ({ page }) => {
    // So that the marker stands where a key has put it, and doesn't glide there while its place is read.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 5)
    await marker(figure).focus()
    // The mouse only reaches what is on the screen.
    await figure.locator('.stage-layout:visible').evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const from = await middle(figure)
    await page.keyboard.press('ArrowLeft')
    await expect(marker(figure)).toHaveAttribute('aria-valuetext', words.stops.creditRequest)
    const request = await middle(figure)
    await page.keyboard.press('Home')
    await expect(marker(figure)).toHaveAttribute('aria-valuetext', words.stops.accountReply)
    const first = await middle(figure)

    await page.mouse.move(first.x, first.y)
    await page.mouse.down()
    await page.mouse.move((first.x + from.x) / 2, (first.y + from.y) / 2, { steps: 4 })
    await page.mouse.move(from.x + 3, from.y - 2, { steps: 4 })
    // It follows the finger, and says where it would stand before it is let go.
    await expect(marker(figure)).toHaveAttribute('aria-valuetext', words.stops.creditReply)
    await expect(verdictOf(figure)).toHaveText(verdict.set)
    // Past the request to their bank, which can only fail, and back: that leaves the reader's choice alone.
    await page.mouse.move(request.x, request.y, { steps: 4 })
    await expect(marker(figure)).toHaveAttribute('aria-valuetext', words.stops.creditRequest)
    await expect(option(figure, words.kinds.fail)).toBeChecked()
    await page.mouse.move(from.x, from.y, { steps: 4 })
    await page.mouse.up()
    await expect(option(figure, words.kinds.stall)).toBeChecked()
    await expect.poll(async () => Math.round((await middle(figure)).x)).toBe(Math.round(from.x))

    await page.mouse.click(first.x, first.y)
    await expect(marker(figure)).toHaveAttribute('aria-valuetext', words.stops.accountReply)
    const stage = (await figure.locator('.stage-layout:visible').boundingBox())!
    await page.mouse.click(stage.x + stage.width / 2, stage.y + 10)
    await expect(marker(figure)).toHaveAttribute('aria-valuetext', words.stops.accountReply)
  })

  test('hatches the line and draws no envelope once the bank is silent, and stops a payment whose break is moved', async ({ page }) => {
    const figure = await open(page, 5)
    /** The number of envelopes on the drawing when the sender of a hop says this, and of hatched parts. */
    const drawnWith = (said: string) =>
      figure.evaluate(async (element, [send, said]) => {
        ;[...element.querySelectorAll('button')].find(({ textContent }) => textContent === send)!.click()
        for (let frame = 0; frame < 600; frame++) {
          await new Promise(requestAnimationFrame)
          const isSaid = [...element.querySelectorAll('.label-large')].some(({ textContent }) => textContent!.endsWith(said!))
          if (isSaid) return ['.stage-mark:not(.mark) > .mark', '.hatch-fault'].map((part) => element.querySelectorAll(part).length)
        }
        return null
      }, [words.send, said])
    // The request still gets through, so its line isn't hatched until the answer fails to come.
    expect(await drawnWith(words.map.says.creditRequest)).toEqual([1, 0])
    expect(await drawnWith(words.map.says.silent)).toEqual([0, 1])
    await option(figure, words.kinds.fail).check()
    await expect(verdictOf(figure)).toHaveText(verdict.set)
    await page.waitForTimeout(700)
    await expect(verdictOf(figure)).toHaveText(verdict.set)
    await expect(captionOf(figure)).toHaveText(caption['before creditDeclined'])
    await expect(envelopes(figure)).toHaveCount(0)
  })

  test('takes a payment straight to its end when the reader scrolls away from it', async ({ page }) => {
    const figure = await open(page, 5)
    const took = await figure.evaluate(async (element, [send, sending]) => {
      const verdict = () => element.querySelector('.verdict')!.textContent
      ;[...element.querySelectorAll('button')].find(({ textContent }) => textContent === send)!.click()
      const began = performance.now()
      do await new Promise(requestAnimationFrame)
      while (verdict() !== sending)
      scrollTo(0, 0)
      do await new Promise(requestAnimationFrame)
      while (verdict() === sending)
      return performance.now() - began
    }, [words.send, verdict.sending])
    // By itself it would take 3.3 seconds.
    expect(took).toBeLessThan(2500)
    await expect(verdictOf(figure)).toHaveText(verdict.pending)
  })

  test('Reset stops a payment on its way, puts everything back and moves the focus to the marker', async ({ page }) => {
    const figure = await open(page, 5)
    // The hatching is drawn once more when the stage has been measured, a frame or two after the figure wakes.
    let before = ''
    await expect.poll(async () => before === (before = await drawn(figure))).toBe(true)
    await marker(figure).focus()
    await page.keyboard.press('Home')
    await button(figure, words.send).click()
    await expect(verdictOf(figure)).toHaveText(verdict.sending)
    expect(await drawn(figure)).not.toBe(before)
    await button(figure, kit.reset).click()
    await expect(marker(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
    await page.waitForTimeout(700)
    expect(await drawn(figure)).toBe(before)
  })

  test('keeps one height whatever breaks, and scrolls nothing sideways', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 5)
    const moves = plays.map(({ hop, kind, later }) => ({ stop: BREAKS.indexOf(hop), kind, later }))
    const ends = plays.map(({ hop, kind, later }) => caption[breakCaption('done', breakAt(hop, kind).fault, later)])
    for (const width of [340, 360, 412, 430, 480, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await button(figure, kit.reset).click()
      const seen = await figure.evaluate(async (element, { moves, send }) => {
        // React has drawn a press by the time the next timer runs, and measuring lays the page out. A frame each would take
        // a slow machine half a minute.
        const drawn = () => new Promise((resolve) => setTimeout(resolve))
        const press = (key: string) => {
          element.querySelector('[role=slider]')!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
          return drawn()
        }
        const pick = (value: string) => {
          element.querySelector<HTMLInputElement>(`input[value=${value}]`)!.click()
          return drawn()
        }
        const heights: number[] = []
        const measure = () => heights.push(Math.round(element.getBoundingClientRect().height))
        const captions: (string | null)[] = []
        measure()
        await press('Home')
        let at = 0
        for (const { stop, kind, later } of moves) {
          for (; at < stop; at++) await press('ArrowRight')
          for (; at > stop; at--) await press('ArrowLeft')
          await pick(kind)
          measure()
          ;[...element.querySelectorAll('button')].find(({ textContent }) => textContent === send)!.click()
          await drawn()
          if (later) await pick(later)
          measure()
          captions.push(element.querySelector('p.figure-caption')!.textContent)
        }
        return { heights, captions, over: document.documentElement.scrollWidth - document.documentElement.clientWidth }
      }, { moves, send: words.send })
      expect(seen.captions).toEqual(ends)
      expect([...new Set(seen.heights)], `${width} px`).toHaveLength(1)
      expect(seen.over, `${width} px`).toBeLessThanOrEqual(0)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the pending payment with its caption, and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-5')
      await expect(figure.getByRole('heading', { name: words.title })).toBeVisible()
      await expect(figure.locator('.stage-layout:visible svg.stage')).toHaveCount(1)
      await expect(strips(figure)).toHaveText(PENDING)
      await expect(labels(figure).filter({ hasText: /^Pending$/ })).toBeVisible()
      await expect(labels(figure).filter({ hasText: /^1[05]\u00a0s$/ })).toHaveCount(3)
      await expect(captionOf(figure)).toHaveText(caption.creditUnanswered)
      await expect(verdictOf(figure)).toBeVisible()
      // The break is still drawn, and it is the only yellow.
      await expect(figure.locator('.stage-layout:visible .live')).toHaveCount(1)
      for (const control of await figure.locator('button, input, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})
// upi-payment figure 5: end
// upi-payment figure 6: begin
// upi-payment figure 6: end
