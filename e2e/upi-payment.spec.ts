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
  const { title, send, steps, map, readouts, verdict, description } = upiPaymentFigure1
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
    await expect(figure.locator('#figure-1-description')).toHaveText(description(`Paid ${amount}`, true, '180 rupees less', '180 rupees more'))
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

  test('sends a payment to its end when Play was waiting on the first step', async ({ page }) => {
    const figure = await open(page, 1)
    await button(figure, kit.play).click()
    await expect(stepOf(figure)).toHaveText('Step 1 of 17')
    // Play goes on a second and a half after that, and the payment has left step 1 after 600 ms.
    await page.waitForTimeout(1000)
    await button(figure, send).click()
    await expect(button(figure, kit.play)).toBeVisible()
    await expect(verdictOf(figure)).toHaveText(verdict.paid, { timeout: 15_000 })
    await expect(captionOf(figure)).toHaveText(caption.replayed)
  })

  test('keeps the envelope on the line in use all through a replay', async ({ page }) => {
    const figure = await open(page, 1)
    await button(figure, send).click()
    // How far, in drawing units, it ever stands from the line of the step on show.
    const { frames, off } = await figure.evaluate(async (element) => {
      const seen = { frames: 0, off: 0 }
      while (element.querySelector('.stepper-count')!.textContent !== 'Step 17 of 17') {
        await new Promise(requestAnimationFrame)
        const line = element.querySelector('.stage-over .line-route')?.getAttribute('d')
        const token = [...element.querySelectorAll<HTMLElement>('.stage-mark')].find((mark) => mark.querySelector(':scope > .mark'))
        if (!line || !token) continue
        const [ax, ay, bx, by] = line.match(/-?[\d.]+/g)!.map(Number) as [number, number, number, number]
        const [x, y] = ['--x', '--y'].map((name) => Number(token.style.getPropertyValue(name))) as [number, number]
        const along = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)
        const at = Math.min(1, Math.max(0, along))
        seen.frames += 1
        seen.off = Math.max(seen.off, Math.hypot(ax + at * (bx - ax) - x, ay + at * (by - ay) - y))
      }
      return seen
    })
    expect(frames).toBeGreaterThan(20)
    expect(off).toBeLessThan(0.1)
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
    // At 340 px, narrower than any phone it is built for, the kit's "Step 10 of 17" drops under the buttons where "Step 9"
    // stood beside them, so there the figure is measured without its controls.
    for (const width of [340, 360, 412, 430, 480, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await button(figure, kit.reset).click()
      const heights = await figure.evaluate(async (element, [send, next]) => {
        const controls = innerWidth < 360 ? element.querySelector('.figure-controls') : null
        const height = () => Math.round(element.getBoundingClientRect().height - (controls?.getBoundingClientRect().height ?? 0))
        const press = async (name: string) => {
          const found = [...element.querySelectorAll('button')].find(({ textContent }) => textContent === name)!
          found.click()
          for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame)
          return height()
        }
        const all = [height()]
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
// upi-payment figure 6: end
