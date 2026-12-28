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
import { darkPath } from '@/kit/objects/Sticker'
import { encode } from '@/lib/qr'
import { CODE_LIMITS, SAMPLE_LINK, SHOP_CODE, type CodeField } from '@/lib/upi'
import { upiPaymentFigure2 } from '@/strings/en'

test.describe('figure 2, Read the shop’s code', () => {
  const { title, fields, hint, verdict, error, readouts, warning, noAmount, caption, note, say, pieces } = upiPaymentFigure2
  const START = 'upi://pay?pa=meenastores@examplepay&pn=Meena%20Stores'
  const fieldOf = (figure: Locator, field: CodeField) => figure.getByRole('textbox', { name: fields[field], exact: true })
  /** The line under a field, which is what a screen reader hears with it. */
  const helpOf = (figure: Locator, field: CodeField) =>
    figure.locator('.field').filter({ hasText: fields[field] }).locator('.control-help')
  /** Not the verdict, which has the word in it too. */
  const link = (figure: Locator) => figure.locator('.readout:not(.verdict)').filter({ hasText: readouts.link }).locator('output')
  const payer = (figure: Locator) => readout(figure, readouts.payer)
  /** The pieces of the link, which are the only large words on the drawing. */
  const written = (figure: Locator) => figure.locator('.stage-layout:visible .label-large')
  const fresh = (figure: Locator) => figure.locator('.stage-layout:visible .label-live')
  /** Checks the squares, the pieces beside them and the two readouts against one link. */
  async function holds(figure: Locator, text: string, squares: number) {
    const code = encode(text, SHOP_CODE)
    if (!code.ok) throw new Error(`${text} should fit`)
    expect(code.size).toBe(squares)
    await expect(figure.locator('.stage-layout:visible .stage .dark')).toHaveAttribute('d', darkPath(code.modules, code.size))
    await expect(labels(figure).filter({ hasText: `${squares} squares` })).toBeVisible()
    expect((await written(figure).allTextContents()).join('')).toBe(text)
    await expect(link(figure)).toHaveText(`${text.length}\u00a0${readouts.characters}`)
    await expect(payer(figure)).toHaveText(text.includes('&am=') ? readouts.fixed : readouts.open)
  }

  test('takes an amount into the link and grows the code, and keeps the drawing when the amount is wrong', async ({ page }) => {
    const figure = await open(page, 2)
    await holds(figure, START, 29)
    await expect(verdictOf(figure)).toHaveText(verdict.good)
    await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(captionOf(figure)).toHaveText(caption.start)
    await expect(labels(figure).filter({ hasText: noAmount })).toBeVisible()
    await expect(fresh(figure)).toHaveCount(0)

    await fieldOf(figure, 'am').fill('180')
    await holds(figure, `${START}&am=180.00&cu=INR`, 33)
    await expect(fresh(figure)).toHaveText('am=180.00&cu=INR')
    await expect(verdictOf(figure)).toHaveText(verdict.good)
    await expect(captionOf(figure)).toHaveText(caption.amount('₹180'))
    await expect(figure.locator('#figure-2-description')).toContainText('an amount of 180 rupees')
    await expect(spokenBy(figure)).toHaveText(
      `${say('33 squares', '180 rupees')}. ${verdict.good}. ${readouts.link} 70\u00a0${readouts.characters}. ${readouts.payer} ${readouts.fixed}. ${caption.amount('₹180')}`,
    )

    // As long a link in as large a code, so nothing but the amount tells the two apart.
    await fieldOf(figure, 'am').fill('250')
    await expect(spokenBy(figure)).toHaveText(`${say('33 squares', '250 rupees')}. ${verdict.good}.`)
    await fieldOf(figure, 'am').fill('180')

    // In one go. Typed letter by letter, it passes through a good 1.
    await fieldOf(figure, 'am').fill('1,000')
    await expect(verdictOf(figure)).toHaveText(verdict.notANumber)
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'fault')
    await expect(fieldOf(figure, 'am')).toHaveAttribute('aria-invalid', 'true')
    await expect(helpOf(figure, 'am')).toContainText(error.notANumber)
    await expect(captionOf(figure)).toHaveText(caption.problem)
    await holds(figure, `${START}&am=180.00&cu=INR`, 33)
    await expect(fresh(figure)).toHaveText('am=180.00&cu=INR')

    await fieldOf(figure, 'am').fill('')
    await holds(figure, START, 29)
    await expect(captionOf(figure)).toHaveText(caption.noAmount)
    await expect(fresh(figure)).toHaveText(noAmount)
    await expect(helpOf(figure, 'am')).toHaveText(hint.am)
  })

  test('takes the amount, the name and the address from the keyboard, in that order', async ({ page }) => {
    const figure = await open(page, 2)
    await button(figure, kit.reset).focus()
    await page.keyboard.press('Tab')
    await expect(fieldOf(figure, 'am')).toBeFocused()
    await page.keyboard.type('180')
    await holds(figure, `${START}&am=180.00&cu=INR`, 33)

    await page.keyboard.press('Tab')
    await expect(fieldOf(figure, 'pn')).toBeFocused()
    await page.keyboard.press('End')
    await page.keyboard.type(' 2')
    await holds(figure, 'upi://pay?pa=meenastores@examplepay&pn=Meena%20Stores%202&am=180.00&cu=INR', 33)
    await expect(fresh(figure)).toHaveText('pn=Meena%20Stores%202&')
    await expect(captionOf(figure)).toHaveText(caption.pn)
    // On the sticker too, whose shop has the same address and so still does not exist.
    await expect(labels(figure).filter({ hasText: /^Meena Stores 2$/ })).toBeVisible()
    await expect(labels(figure).filter({ hasText: warning.invented })).toBeVisible()

    await page.keyboard.press('Tab')
    await expect(fieldOf(figure, 'pa')).toBeFocused()
    await page.keyboard.press('Home')
    await page.keyboard.type('the ')
    // A space can't stand in an address, so it is not even in the field.
    await expect(fieldOf(figure, 'pa')).toHaveValue('themeenastores@examplepay')
    await expect(fresh(figure)).toHaveText('pa=themeenastores@examplepay&')
    await expect(captionOf(figure)).toHaveText(caption.pa)
    await expect(labels(figure).filter({ hasText: warning.typed })).toBeVisible()
    await expect(labels(figure).filter({ hasText: warning.invented })).toHaveCount(0)
  })

  test('says what is wrong with each field, and lets the first of the link be the verdict', async ({ page }) => {
    const figure = await open(page, 2)
    await fieldOf(figure, 'pn').fill('मीना स्टोर्स')
    await expect(verdictOf(figure)).toHaveText(verdict.tooBig)
    await expect(helpOf(figure, 'pn')).toContainText(error.tooBig)
    await holds(figure, START, 29)
    await expect(fresh(figure)).toHaveCount(0)

    await fieldOf(figure, 'pn').fill('')
    await fieldOf(figure, 'am').fill('0')
    await expect(verdictOf(figure)).toHaveText(verdict.noName)
    await expect(helpOf(figure, 'am')).toContainText(error.notPositive)
    await fieldOf(figure, 'pa').fill('meenastores')
    await expect(verdictOf(figure)).toHaveText(verdict.badAddress)
    await expect(helpOf(figure, 'pa')).toContainText(error.badAddress)
    await expect(helpOf(figure, 'pn')).toContainText(error.noName)
    await holds(figure, START, 29)

    // The field being typed in is read out, also while the verdict goes on being about another.
    await expect(spokenBy(figure)).toContainText(error.badAddress)
    await fieldOf(figure, 'am').fill('1.005')
    await expect(spokenBy(figure)).toHaveText(`${error.tooManyDecimals}. ${verdict.badAddress}.`)
    await fieldOf(figure, 'am').fill('1')
    await expect(spokenBy(figure)).toHaveText(`${verdict.badAddress}.`)
  })

  test('Reset puts the invented shop back and moves the focus to the amount', async ({ page }) => {
    const figure = await open(page, 2)
    const before = await drawn(figure)
    await fieldOf(figure, 'pa').fill('asha@examplepay')
    await fieldOf(figure, 'am').fill('12.5')
    await fieldOf(figure, 'pn').fill('')
    await expect(verdictOf(figure)).toHaveText(verdict.noName)
    await button(figure, kit.reset).click()
    await expect(fieldOf(figure, 'am')).toBeFocused()
    for (const [field, value] of [['am', ''], ['pn', SAMPLE_LINK.pn], ['pa', SAMPLE_LINK.pa]] as const)
      await expect(fieldOf(figure, field)).toHaveValue(value)
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('keeps its height and its words on the drawing, whatever is typed', async ({ page }) => {
    const figure = await open(page, 2)
    /** As wide, as long or as wrong as each field can be. */
    const texts: [CodeField, string][] = [
      ['am', '9'.repeat(CODE_LIMITS.am)],
      ['pn', 'W'.repeat(CODE_LIMITS.pn)],
      ['pa', `${'m'.repeat(CODE_LIMITS.pa - 7)}@WWWWWW`],
      ['pn', '&&&&&&&& Meena Stores'],
      ['pn', 'मीना स्टो'],
      ['pn', 'मीना स्टोर्स'],
      ['pa', 'मीना'],
      ['am', '1,000'],
      ['am', '1.005'],
      ['pa', ''],
    ]
    for (const width of [340, 360, 412, 430, 480, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await expect(figure.locator(width < 700 ? '.stage-narrow' : '.stage-wide')).toBeVisible()
      await button(figure, kit.reset).click()
      const heights = new Set([Math.round((await figure.boundingBox())!.height)])
      for (const [field, text] of texts) {
        await fieldOf(figure, field).fill(text)
        heights.add(Math.round((await figure.boundingBox())!.height))
        const outside = await figure.locator('.stage-layout:visible').evaluate((stage) => {
          const within = (inner: DOMRect, outer: DOMRect) => inner.left >= outer.left && inner.right <= outer.right
          const words = [...stage.querySelectorAll('.stage-label')]
          const plate = stage.querySelector('.stage .print > rect')!.getBoundingClientRect()
          return words
            .filter((label) => !within(label.getBoundingClientRect(), label.matches('.print') ? plate : stage.getBoundingClientRect()))
            .map(({ textContent }) => textContent)
        })
        expect(outside, `${text} at ${width} px`).toEqual([])
      }
      expect([...heights], `${width} px`).toHaveLength(1)
      // On a phone the longest verdict takes one line, so no other leaves a blank one under it.
      if (width === 360) expect((await verdictOf(figure).boundingBox())!.height).toBeLessThan(30)
    }
  })

  test('scrolls nothing sideways at 360 px, at rest or with the longest texts', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    const figure = await open(page, 2)
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(await overflow()).toBeLessThanOrEqual(0)
    await fieldOf(figure, 'pn').fill('W'.repeat(CODE_LIMITS.pn))
    await fieldOf(figure, 'pa').fill(`${'m'.repeat(CODE_LIMITS.pa - 7)}@WWWWWW`)
    await expect(verdictOf(figure)).toHaveText(verdict.good)
    expect(await overflow()).toBeLessThanOrEqual(0)
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the sticker and the link in it with the caption, and no field that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-2')
      await expect(figure.getByRole('heading', { name: title })).toBeVisible()
      await holds(figure, START, 29)
      await expect(labels(figure).filter({ hasText: warning.invented })).toBeVisible()
      await expect(figure.locator('.stage-layout:visible').getByText(pieces.am)).toHaveCount((await figure.locator('.stage-wide').isVisible()) ? 1 : 0)
      await expect(captionOf(figure)).toHaveText(caption.start)
      await expect(figure.locator('.figure-note')).toHaveText(note)
      for (const control of await figure.locator('input, button').all()) await expect(control).toBeHidden()
    })
  })
})
// upi-payment figure 2: end
// upi-payment figure 3: begin
import { LENS_MAP } from '@/content/upi-payment/figures/lens-places'
import { ACTORS, lookUp, type Actor } from '@/lib/upi'
import { upiPaymentFigure3 } from '@/strings/en'

test.describe('figure 3, Look up the address', () => {
  const { title, map, card, verdict, key } = upiPaymentFigure3
  const caption = upiPaymentFigure3.caption(amount)
  const ACCOUNT = SAMPLE_PAYMENT.shopAccount

  const lensOf = (figure: Locator) => figure.getByRole('slider', { name: map.lens.name, exact: true })
  const lensAt = (actor: Actor) => map.lens.at(ACTORS.indexOf(actor) + 1, map.parties[actor])
  /** The verdict, with the number of the party it is about in front. */
  const verdictFor = (actor: Actor) => `${ACTORS.indexOf(actor) + 1}${verdict[actor]}`
  /** The party on the card and its three rows, which are the last words on the drawing. */
  const cardOf = async (figure: Locator) => (await labels(figure).allTextContents()).slice(-7)
  const cardFor = (actor: Actor) => [
    `${ACTORS.indexOf(actor) + 1} ${map.parties[actor]}`,
    ...lookUp(SAMPLE_PAYMENT, actor).rows.flatMap(({ field, access, text }) => [card.fields[field], card.says[access](text)]),
  ]

  /** The drawing on show, and where a point of it is in the window. */
  async function stageOf(figure: Locator) {
    const stage = figure.locator('.stage-layout:visible')
    await stage.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const { x, y, width } = (await stage.boundingBox())!
    const isWide = await stage.evaluate((element) => element.matches('.stage-wide'))
    const places = LENS_MAP[isWide ? 'wide' : 'narrow']
    const scale = width / (isWide ? 880 : 360)
    return { places, on: (point: { x: number; y: number }) => [x + point.x * scale, y + point.y * scale] as const }
  }

  test('shows what the party under the lens can read while the lens is dragged there, by its knob or by its rings', async ({ page }) => {
    const figure = await open(page, 3)
    await expect(captionOf(figure)).toHaveText(caption.start)
    await expect(verdictOf(figure)).toHaveText(verdictFor('app'))
    expect(await cardOf(figure)).toEqual(cardFor('app'))
    await expect(figure).not.toContainText(ACCOUNT)
    // The knob stands on the point that its focus ring goes round.
    const above = await figure.locator('.handle-place').evaluate((place) => {
      const knob = place.querySelector('.live')!.getBoundingClientRect()
      return place.getBoundingClientRect().y - knob.y - knob.height / 2
    })
    expect(Math.abs(above)).toBeLessThan(0.5)

    const { places, on } = await stageOf(figure)
    const { knob, inner } = places.lens
    const over = ({ x, y }: { x: number; y: number }, across: number) => on({ x: x + across, y })
    await page.mouse.move(...over(places.lensOn.app!, knob))
    await page.mouse.down()
    // Near the switch and not on it, with the finger still down.
    await page.mouse.move(...over(places.parties.switch, knob + 8), { steps: 8 })
    await expect(verdictOf(figure)).toHaveText(verdictFor('switch'))
    expect(await cardOf(figure)).toEqual(cardFor('switch'))
    await expect(captionOf(figure)).toHaveText(caption.switch)
    await expect(spokenBy(figure)).toHaveText('')
    await page.mouse.up()
    await expect(lensOf(figure)).toHaveAttribute('aria-valuetext', lensAt('switch'))
    await expect(spokenBy(figure)).toHaveText(
      `The switch. Address, meenastores at examplepay. Name, Meena Stores. Account, 0 0 0 0 0 0 0 0 4 2 7 1. ${verdict.switch}.`,
    )

    await expect.poll(() => figure.locator('.handle-place').evaluate((lens) => lens.getAnimations().length)).toBe(0)
    await page.mouse.move(...over(places.parties.switch, -inner))
    await page.mouse.down()
    await page.mouse.move(...over(places.parties.theirBank, -inner), { steps: 8 })
    await page.mouse.up()
    await expect(lensOf(figure)).toHaveAttribute('aria-valuetext', lensAt('theirBank'))
    expect(await cardOf(figure)).toEqual(cardFor('theirBank'))
  })

  test('goes to a party that is tapped, and stays where it is after a tap beside them', async ({ page }) => {
    const figure = await open(page, 3)
    const { places, on } = await stageOf(figure)
    for (const actor of ['shopApp', 'yourBank'] as const) {
      await page.mouse.click(...on(places.parties[actor]))
      await expect(verdictOf(figure)).toHaveText(verdictFor(actor))
      expect(await cardOf(figure)).toEqual(cardFor(actor))
    }
    // Its number, with its name when there is room for one, is as good as its picture.
    for (const [i, actor] of ACTORS.entries()) {
      await page.mouse.click(...on(places.names[i]!.at))
      await expect(lensOf(figure)).toHaveAttribute('aria-valuetext', lensAt(actor))
    }
    const { app } = places.parties
    await page.mouse.click(...on({ x: app.x, y: app.y + 50 * places.scale }))
    await expect(lensOf(figure)).toHaveAttribute('aria-valuetext', lensAt('app'))
    await page.mouse.click(...on(places.parties.yourBank))
    // The shop, which isn't a party, and every line of the card.
    await page.mouse.click(...on(places.speaker))
    for (const line of (await labels(figure).all()).slice(-7)) await line.click({ force: true })
    await expect(lensOf(figure)).toHaveAttribute('aria-valuetext', lensAt('yourBank'))
  })

  test('goes from party to party with the keyboard, and gives you no account number', async ({ page }) => {
    const figure = await open(page, 3)
    await lensOf(figure).focus()
    await page.keyboard.press('End')
    await expect(verdictOf(figure)).toHaveText(verdictFor('shopApp'))
    expect(await cardOf(figure)).toEqual(cardFor('shopApp'))
    expect((await cardOf(figure)).at(-1)).toBe('000000004271')

    await page.keyboard.press('Home')
    await expect(labels(figure).last()).toHaveText('Not shown in full')
    await expect(figure).not.toContainText(ACCOUNT)

    for (const [i, actor] of ACTORS.entries()) {
      if (i) await page.keyboard.press(i % 2 ? 'ArrowRight' : 'ArrowDown')
      await expect(lensOf(figure)).toHaveAttribute('aria-valuetext', lensAt(actor))
      await expect(verdictOf(figure)).toHaveText(verdictFor(actor))
      await expect(captionOf(figure)).toHaveText(caption[actor])
      expect(await cardOf(figure)).toEqual(cardFor(actor))
      // The way it was told, if somebody told it.
      const arrows = lookUp(SAMPLE_PAYMENT, actor).toldBy ? 1 : 0
      await expect(figure.locator('.stage-layout .line-route')).toHaveCount(arrows)
      await expect(figure.locator('.figure-key').getByText(key)).toBeVisible({ visible: arrows > 0 })
      // The knob, which is the only thing that a hand has changed.
      await expect(figure.locator('.stage-layout .live')).toHaveCount(1)
    }
  })

  test('Reset puts the lens back on your app and moves the focus to it', async ({ page }) => {
    const figure = await open(page, 3)
    const before = await drawn(figure)
    await lensOf(figure).press('ArrowRight')
    await lensOf(figure).press('ArrowLeft')
    // Back on the same party, but the caption is about that party now and not about the whole figure.
    await expect(captionOf(figure)).toHaveText(caption.app)
    await lensOf(figure).press('End')
    await expect(verdictOf(figure)).toHaveText(verdictFor('shopApp'))
    await button(figure, kit.reset).click()
    await expect(lensOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('moves nothing under the figure from party to party, and nothing scrolls sideways', async ({ page }) => {
    const figure = await open(page, 3)
    for (const width of [340, 360, 412, 430, 480, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await button(figure, kit.reset).click()
      const heights = new Set<number>()
      const measure = async () => heights.add(Math.round((await figure.boundingBox())!.height))
      await measure()
      for (const actor of [...ACTORS].reverse()) {
        await lensOf(figure).press(actor === 'shopApp' ? 'End' : 'ArrowLeft')
        await expect(captionOf(figure)).toHaveText(caption[actor])
        await measure()
      }
      expect([...heights], `${width} px`).toHaveLength(1)
      // The balloon in front of the verdict stays round when the words want its room.
      const { width: across, height: down } = (await verdictOf(figure).locator('.balloon').boundingBox())!
      expect(across, `${width} px`).toBeCloseTo(down, 1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the lens over your app with its card and its caption', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-3')
      await expect(figure.getByRole('heading', { name: title })).toBeVisible()
      await expect(figure.locator('.stage-layout:visible svg.stage')).toHaveCount(1)
      expect(await cardOf(figure)).toEqual(cardFor('app'))
      await expect(figure.locator('.stage-layout:visible .handle-look')).toBeVisible()
      await expect(lensOf(figure)).toHaveCount(0)
      await expect(captionOf(figure)).toHaveText(caption.start)
      await expect(verdictOf(figure)).toHaveText(verdictFor('app'))
      await expect(button(figure, kit.reset)).toBeHidden()
    })
  })
})
// upi-payment figure 3: end
// upi-payment figure 4: begin
import { upiPaymentFigure4 } from '@/strings/en'

test.describe('figure 4, Carry the PIN', () => {
  const { title, map, field, dots, card, verdict, caption } = upiPaymentFigure4
  const lensOf = (figure: Locator) => figure.getByRole('slider', { name: map.lens.name, exact: true })
  /** The verdict without the balloon in front of it, which has the number of the party under the lens. */
  const says = (figure: Locator) => verdictOf(figure).locator('output')
  const fieldOf = (figure: Locator) => figure.getByRole('textbox', { name: field.label })
  /** The digits in the boxes of the card, which are the only large words on this drawing. */
  const digits = (figure: Locator) => figure.locator('.stage-layout:visible .label-large')
  const boxesOf = (figure: Locator) => figure.locator('.stage-layout:visible svg.stage > path').last()
  const lockedBoxes = (count: number) => new RegExp(`^(M[^M]+z){${count}}$`)
  const screenOf = (figure: Locator) => labels(figure).filter({ hasText: '•' })
  /** Everything yellow on the drawing. The knob of the lens is always among it. */
  const yellow = (figure: Locator) => figure.locator('.stage-layout:visible .live')
  /** The sentence on the card. A balloon in it leaves its number behind. */
  const sentence = (figure: Locator, words: string) => labels(figure).filter({ hasText: words })
  /** What each party finds under the lens, in the order of their numbers. */
  const PARTIES = [
    ['you', 'typedIt', '', '4926'],
    ['app', 'sealed', '3', ''],
    ['switch', 'opensAndRelocks', '4', '4926'],
    ['yourBank', 'opensAndChecks', '', '4926'],
    ['theirBank', 'no', '', ''],
    ['shopApp', 'no', '', ''],
  ] as const
  const middleOf = (element: Locator) =>
    element.evaluate((one) => {
      const { x, y, width, height } = one.getBoundingClientRect()
      return [x + width / 2, y + height / 2] as const
    })

  test('shows the PIN when the lens is dragged from your app to the switch, before it is let go', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 4)
    const knob = figure.locator('.handle-place')
    await figure.locator('.stage-layout:visible').evaluate((stage) => stage.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await lensOf(figure).press('ArrowRight')
    const there = await middleOf(knob)
    await lensOf(figure).press('ArrowLeft')
    const here = await middleOf(knob)
    await expect(says(figure)).toHaveText(verdict.sealed)
    await expect(digits(figure)).toHaveCount(0)

    await page.mouse.move(...here)
    await page.mouse.down()
    // A little short of the switch, which is the nearest party all the same.
    await page.mouse.move(there[0] - 6, there[1] - 8, { steps: 10 })
    await expect(says(figure)).toHaveText(verdict.opensAndRelocks)
    await expect(digits(figure)).toHaveText(['4', '9', '2', '6'])
    await expect(captionOf(figure)).toHaveText(caption.switch)
    await page.mouse.up()
    await expect.poll(() => middleOf(knob)).toEqual(there)
    await expect(lensOf(figure)).toHaveAttribute('aria-valuetext', '3, the switch')
  })

  test('reads the PIN at three of the six parties, by the arrow keys', async ({ page }) => {
    const figure = await open(page, 4)
    const lens = lensOf(figure)
    await expect(lens).toHaveAttribute('aria-valuetext', '2, your app and its bank')
    await lens.focus()
    await page.keyboard.press('Home')
    for (const [i, [party, key, holder, pin]] of PARTIES.entries()) {
      if (i) await page.keyboard.press(i % 2 ? 'ArrowRight' : 'ArrowDown')
      await expect(lens).toHaveAttribute('aria-valuenow', String(i + 1))
      await expect(verdictOf(figure)).toHaveText(`${i + 1}${verdict[key]}`)
      await expect(sentence(figure, card[key](holder))).toBeVisible()
      await expect(captionOf(figure)).toHaveText(caption[party])
      await expect(digits(figure)).toHaveText([...pin])
    }
    // It is read out only where the lens can read it.
    await expect(spokenBy(figure)).toHaveText(`${map.parties.shopApp}. ${card.no()} ${verdict.no}.`)
    await page.keyboard.press('Shift+ArrowLeft')
    await expect(spokenBy(figure)).toHaveText(`${map.parties.you}. The PIN is 4 9 2 6. ${card.typedIt()} ${verdict.typedIt}.`)
  })

  test('carries another PIN to your bank, locked at your app and open there', async ({ page }) => {
    const figure = await open(page, 4)
    await expect(screenOf(figure)).toHaveText(dots(4))
    await expect(boxesOf(figure)).toHaveClass(/line-past/)
    await expect(boxesOf(figure)).toHaveAttribute('d', lockedBoxes(4))
    await expect(yellow(figure)).toHaveCount(1)

    await fieldOf(figure).fill('135790')
    await expect(screenOf(figure)).toHaveText(dots(6))
    await expect(boxesOf(figure)).toHaveAttribute('d', lockedBoxes(6))
    await expect(digits(figure)).toHaveCount(0)
    // The phone, which has the new PIN. The boxes are still locked.
    await expect(yellow(figure)).toHaveCount(2)
    await expect(spokenBy(figure)).toHaveText(
      `${map.parties.app}. Six boxes stand empty. ${card.sealed('the switch')} ${verdict.sealed}.`,
    )

    await lensOf(figure).focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expect(digits(figure)).toHaveText([...'135790'])
    await expect(says(figure)).toHaveText(verdict.opensAndChecks)
    await expect(yellow(figure)).toHaveCount(1)
    await fieldOf(figure).fill('2580')
    await expect(digits(figure)).toHaveText([...'2580'])
    await expect(yellow(figure)).toHaveCount(3)
  })

  test('keeps the last whole PIN while the next one is not ready, and says what it needs', async ({ page }) => {
    const figure = await open(page, 4)
    const help = figure.locator('.control-help')
    await expect(help).toContainText(field.help.ready)
    await fieldOf(figure).focus()
    await page.keyboard.press('End')
    await page.keyboard.press('Backspace')
    await expect(help).toContainText(field.help.length)
    await expect(help.locator('.fault')).toHaveCount(0)
    await expect(screenOf(figure)).toHaveText(dots(4))
    // Without the verdict, which would seem to be about what was typed.
    await expect(spokenBy(figure)).toHaveText(field.help.length)
    // The lens has its say all the same, and finds the last whole PIN.
    await lensOf(figure).press('ArrowRight')
    await expect(spokenBy(figure)).toHaveText(
      `${map.parties.switch}. The PIN is 4 9 2 6. ${card.opensAndRelocks('your bank')} ${verdict.opensAndRelocks}.`,
    )
    await fieldOf(figure).focus()
    await page.keyboard.press('End')
    await page.keyboard.type('a')
    await expect(help).toContainText(field.help.notDigits)
    await expect(help.locator('.fault')).toHaveCount(1)
    await expect(fieldOf(figure)).toHaveAttribute('aria-invalid', 'true')
    // The digit that was there before changes nothing, so nothing goes yellow for it.
    await page.keyboard.press('Backspace')
    await page.keyboard.type('6')
    await expect(help).toContainText(field.help.ready)
    await expect(yellow(figure)).toHaveCount(1)
    await fieldOf(figure).fill('')
    await expect(help).toContainText(field.help.empty)
    await page.keyboard.type('1234567')
    await expect(fieldOf(figure)).toHaveValue('123456')
    await expect(help).toContainText(field.help.ready)
    await expect(screenOf(figure)).toHaveText(dots(6))
  })

  test('takes the lens to a party that is tapped, and nowhere for a tap on the card', async ({ page }) => {
    const figure = await open(page, 4)
    const stage = figure.locator('.stage-layout:visible')
    const { width, height } = (await stage.boundingBox())!
    const isWide = width > 480
    const tap = (x: number, y: number) => stage.click({ position: { x: (x * width) / (isWide ? 880 : 360), y: (y * width) / (isWide ? 880 : 360) } })
    await stage.click({ position: { x: width / 2, y: height - 12 } })
    await expect(captionOf(figure)).toHaveText(caption.start)
    await (isWide ? tap(690, 316) : tap(262, 276))
    await expect(lensOf(figure)).toHaveAttribute('aria-valuetext', '5, their bank')
    await expect(says(figure)).toHaveText(verdict.no)
    // The foot of the phone, and then the number of the switch: a party is all that is drawn of it.
    await (isWide ? tap(190, 222) : tap(98, 120))
    await expect(lensOf(figure)).toHaveAttribute('aria-valuetext', '2, your app and its bank')
    await (isWide ? tap(440, 128) : tap(131, 168))
    await expect(lensOf(figure)).toHaveAttribute('aria-valuetext', '3, the switch')
  })

  test('draws the knob of the lens in the middle of its focus ring', async ({ page }) => {
    const figure = await open(page, 4)
    const [x, y] = await middleOf(figure.locator('.handle-place'))
    const [discX, discY] = await middleOf(figure.locator('.handle-look circle.live'))
    expect(Math.abs(discX - x)).toBeLessThan(0.5)
    expect(Math.abs(discY - y)).toBeLessThan(0.5)
  })

  test('Reset puts the first PIN and the lens back and moves the focus to the lens', async ({ page }) => {
    const figure = await open(page, 4)
    const before = await drawn(figure)
    await fieldOf(figure).fill('135790')
    await lensOf(figure).press('End')
    await expect(says(figure)).toHaveText(verdict.no)
    expect(await drawn(figure)).not.toBe(before)
    await button(figure, kit.reset).click()
    await expect(lensOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
    await expect(fieldOf(figure)).toHaveValue('4926')
  })

  test('moves nothing under the figure, whoever is under the lens and whatever is typed', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const figure = await open(page, 4)
    for (const width of [340, 360, 412, 430, 480, 760, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      await button(figure, kit.reset).click()
      const heights = new Set<number>()
      const measure = async () => heights.add(await figure.evaluate((element) => Math.round(element.getBoundingClientRect().height)))
      await measure()
      await lensOf(figure).press('Home')
      for (const [party] of PARTIES) {
        await expect(captionOf(figure)).toHaveText(caption[party])
        await measure()
        await lensOf(figure).press('ArrowRight')
      }
      for (const typed of ['', '49a', '49261', '135790']) {
        await fieldOf(figure).fill(typed)
        await measure()
      }
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test('scrolls nothing sideways at 360 px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    const figure = await open(page, 4)
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(await overflow()).toBeLessThanOrEqual(0)
    // At the last party the knob stands nearest to the edge.
    await lensOf(figure).press('End')
    await expect(says(figure)).toHaveText(verdict.no)
    expect(await overflow()).toBeLessThanOrEqual(0)
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the lens over your app and both padlocks, with the caption', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-4')
      await expect(figure.getByRole('heading', { name: title })).toBeVisible()
      await expect(figure.locator('.stage-layout:visible svg.stage')).toHaveCount(1)
      await expect(screenOf(figure)).toHaveText(dots(4))
      await expect(boxesOf(figure)).toHaveClass(/line-past/)
      await expect(sentence(figure, card.sealed('3'))).toBeVisible()
      await expect(captionOf(figure)).toHaveText(caption.start)
      await expect(says(figure)).toHaveText(verdict.sealed)
      // Nothing to type into, and no lens that would not move.
      for (const control of await figure.locator('button, input, .handle').all()) await expect(control).toBeHidden()
    })
  })
})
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
