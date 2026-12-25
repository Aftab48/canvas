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
// upi-payment figure 5: end
// upi-payment figure 6: begin
// upi-payment figure 6: end
