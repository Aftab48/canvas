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
// upi-payment figure 4: end
// upi-payment figure 5: begin
// upi-payment figure 5: end
// upi-payment figure 6: begin
// upi-payment figure 6: end
