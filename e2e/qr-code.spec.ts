import type { Locator, Page } from '@playwright/test'
import { contentsRows } from '@/content'
import { codeAt } from '@/content/qr-code/figures/address'
import { PARTS, type Level, type Part } from '@/lib/qr'
import {
  kit,
  qrCodeFigure0,
  qrCodeFigure1,
  qrCodeFigure2,
  qrCodeFigure3,
  qrCodeFigure4,
  qrCodeFigure5,
  qrCodeFigure6,
  qrCodeFigure7,
} from '@/strings/en'
import { expect, test } from './test'

const ESSAY = '/qr-code'

/** Opens the page a reader gets, scrolls to a figure and waits until React runs it. The contents page has figure 0. */
async function open(page: Page, n: number) {
  await page.goto(n ? ESSAY : '/')
  const figure = page.locator(n ? `#figure-${n}` : '#opening')
  await figure.scrollIntoViewIfNeeded()
  await expect(page.locator(`[data-figure="qr-code/${n}"]`)).toHaveAttribute('data-live', 'true')
  return figure
}

type Fraction = readonly [x: number, y: number]

/** Presses at the first place, given in fractions of the sticker, and goes straight through the others. */
async function drag(page: Page, figure: Locator, [first, ...rest]: readonly Fraction[], { release = true } = {}) {
  const plate = figure.locator('.stage-layout:visible .stage .print > rect').first()
  // The mouse only reaches what is on the screen.
  await plate.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const { x, y, width, height } = (await plate.boundingBox())!
  const on = ([across, down]: Fraction) => [x + across * width, y + down * height] as const
  if (first) {
    await page.mouse.move(...on(first))
    await page.mouse.down()
  }
  for (const place of rest) await page.mouse.move(...on(place), { steps: 10 })
  if (release) await page.mouse.up()
}

/** Where the coin rests, and the two places that tests/qr/essay.test.ts drags it to. */
const COIN = [0.71, 0.48] as const
const FIRST = [0.4, 0.85] as const
const SECOND = [0.8, 0.65] as const

const coinOf = (figure: Locator) => figure.getByRole('slider', { name: qrCodeFigure1.coin.name, exact: true })
const verdictOf = (figure: Locator) => figure.locator('.verdict')
const readout = (figure: Locator, label: string) => figure.locator('.readout').filter({ hasText: label }).locator('output')
const spokenBy = (figure: Locator) => figure.locator('[role=status]')
const captionOf = (figure: Locator) => figure.locator('p.figure-caption')

/** The two numbers of a readout such as "188 of 1,369". */
const numbers = async (output: Locator) => (await output.innerText()).split(' of ').map((number) => Number(number.replace(',', '')))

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

const isWithin = (value: number | undefined, [least, most]: readonly [number, number]) => {
  expect(value).toBeGreaterThanOrEqual(least)
  expect(value).toBeLessThanOrEqual(most)
}

test.describe('figure 1, Scratch the code', () => {
  const { verdict, readouts, caption, levels } = qrCodeFigure1
  const squares = (figure: Locator) => readout(figure, readouts.squares)
  const repairs = (figure: Locator) => readout(figure, readouts.repairs)
  const levelOf = (figure: Locator, level: Level) => figure.getByRole('radio', { name: levels[level], exact: true })

  test('goes on scanning under a long scratch, and dies of the next one before the coin is lifted', async ({ page }) => {
    const figure = await open(page, 1)
    await expect(verdictOf(figure)).toHaveText(verdict.scans)
    await expect(squares(figure)).toHaveText('145 of 1,369')
    await expect(repairs(figure)).toHaveText('7 of 11')
    await expect(captionOf(figure)).toHaveText(caption.scans(28, 134))

    // Half a pixel changes the count, so these are the ranges that tests/qr/essay.test.ts pins for a pointer.
    await drag(page, figure, [COIN, FIRST], { release: false })
    await expect(verdictOf(figure)).toHaveText(verdict.scans)
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    isWithin((await numbers(squares(figure)))[0], [188, 191])
    await expect(repairs(figure)).toHaveText('9 of 11')

    const plate = (await figure.locator('.stage-layout:visible .stage .print > rect').first().boundingBox())!
    await page.mouse.move(plate.x + SECOND[0] * plate.width, plate.y + SECOND[1] * plate.height, { steps: 10 })
    await expect(verdictOf(figure)).toHaveText(verdict['beyond-repair'])
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'fault')
    isWithin((await numbers(squares(figure)))[0], [229, 240])
    const [lost, limit] = await numbers(repairs(figure))
    isWithin(lost, [12, 13])
    expect(limit).toBe(11)
    await expect(captionOf(figure)).toHaveText(caption.beyond(4, lost!, 11))
    // The block that is lost has a cross behind its strip, beside the one in the verdict.
    await expect(figure.locator('.stage-layout .fault')).not.toHaveCount(0)

    await page.mouse.up()
    await expect(spokenBy(figure)).toContainText(`${verdict['beyond-repair']}. ${readouts.squares}`)
  })

  test('is scratched with the arrow keys, ten squares at a time with Shift', async ({ page }) => {
    const figure = await open(page, 1)
    const coin = coinOf(figure)
    await expect(coin).toHaveAttribute('aria-valuetext', 'Column 28, row 18')
    await coin.focus()
    await page.keyboard.press('ArrowDown')
    await expect(coin).toHaveAttribute('aria-valuetext', 'Column 28, row 19')
    await page.keyboard.press('ArrowUp')
    await expect(coin).toHaveAttribute('aria-valuetext', 'Column 28, row 18')
    await figure.getByRole('button', { name: 'Reset' }).click()

    for (const [key, at, painted, used, now] of [
      ['Shift+ArrowDown', 'Column 28, row 28', '165 of 1,369', '8 of 11', verdict.scans],
      ['Shift+ArrowLeft', 'Column 18, row 28', '195 of 1,369', '11 of 11', verdict.scans],
      ['Shift+ArrowLeft', 'Column 8, row 28', '211 of 1,369', '12 of 11', verdict['beyond-repair']],
    ] as const) {
      await page.keyboard.press(key)
      await expect(coin).toHaveAttribute('aria-valuetext', at)
      await expect(squares(figure)).toHaveText(painted)
      await expect(repairs(figure)).toHaveText(used)
      await expect(verdictOf(figure)).toHaveText(now)
      if (used === '11 of 11') await expect(captionOf(figure)).toHaveText(caption.lastRepair)
    }
    await page.keyboard.press('Shift+ArrowLeft')
    await expect(coin).toHaveAttribute('aria-valuetext', qrCodeFigure1.coin.inMargin)
  })

  test('a scratch across a corner marker loses the code, and the marker is crossed out', async ({ page }) => {
    const figure = await open(page, 1)
    await drag(page, figure, [[0.05, 0.17], [0.3, 0.17]])
    await expect(verdictOf(figure)).toHaveText(verdict['not-found'])
    await expect(captionOf(figure)).toHaveText(caption.notFound)
    await expect(figure.locator('.stage pattern')).toHaveCount(1)
    await expect(figure.locator('.stage .print path.fault')).toHaveCount(1)
  })

  test('scratches through both copies of the format strip leave a code that is found and makes no sense', async ({ page }) => {
    const figure = await open(page, 1)
    const row = 12.5 / 45
    await drag(page, figure, [[0.07, row], [0.93, row]])
    await drag(page, figure, [[row, 0.07], [row, 0.93]])
    await expect(verdictOf(figure)).toHaveText(verdict['format-unreadable'])
    await expect(captionOf(figure)).toHaveText(caption.format)
    await expect(figure.locator('.stage .print path.fault')).toHaveCount(1)
  })

  test('another protection level prints another code under the same scratches', async ({ page }) => {
    const figure = await open(page, 1)
    for (const [level, size, painted, used, now] of [
      ['M', 29, '102 of 841', '20 of 13', 'beyond-repair'],
      ['L', 29, '102 of 841', '20 of 7', 'beyond-repair'],
      ['Q', 33, '121 of 1,089', '12 of 13', 'scans'],
      ['H', 37, '145 of 1,369', '7 of 11', 'scans'],
    ] as const) {
      await levelOf(figure, level).check()
      await expect(squares(figure)).toHaveText(painted)
      await expect(repairs(figure)).toHaveText(used)
      await expect(verdictOf(figure)).toHaveText(verdict[now])
      await expect(captionOf(figure)).toHaveText(caption.level(level, size, now === 'scans'))
      await expect(figure.locator('.stage-label', { hasText: qrCodeFigure1.width(size) })).toBeVisible()
    }
    // A scratch of the reader's own comes along too.
    await drag(page, figure, [COIN, FIRST])
    const before = await squares(figure).innerText()
    await levelOf(figure, 'Q').check()
    expect((await numbers(squares(figure)))[0]).toBeGreaterThan(121)
    await levelOf(figure, 'H').check()
    await expect(squares(figure)).toHaveText(before)
  })

  test('another level moves nothing under the figure on a phone', async ({ page }) => {
    const figure = await open(page, 1)
    // 340 and 480 px are where the key once took another line at one level only; a phone's own fonts can move that point.
    for (const width of [340, 360, 412, 430, 480]) {
      await page.setViewportSize({ width, height: 740 })
      const heights = new Set<number>()
      for (const level of ['H', 'Q', 'M', 'L'] as const) {
        await levelOf(figure, level).check()
        await expect(figure.locator('.stage-label', { hasText: qrCodeFigure1.width(codeAt(level).size) })).toBeVisible()
        heights.add(Math.round((await figure.boundingBox())!.height))
      }
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test('Reset puts everything back and moves the focus to the coin', async ({ page }) => {
    const figure = await open(page, 1)
    const before = await drawn(figure)
    await levelOf(figure, 'M').check()
    await drag(page, figure, [COIN, FIRST, SECOND])
    expect(await drawn(figure)).not.toBe(before)
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(coinOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })
})

test.describe('figure 2, Find the parts', () => {
  const { parts, readouts, caption } = qrCodeFigure2
  const switchOf = (figure: Locator, part: Part) => figure.getByRole('switch', { name: parts[part] })
  const squares = (figure: Locator) => readout(figure, readouts.on)
  const share = (figure: Locator) => readout(figure, readouts.share)

  test('prints a part when its switch goes on, and says what it is for', async ({ page }) => {
    const figure = await open(page, 2)
    await expect(squares(figure)).toHaveText('352 of 841')
    await expect(share(figure)).toHaveText('42%')
    await expect(captionOf(figure)).toHaveText(caption.start(352, 841))
    await expect(figure.locator('.stage .live')).toHaveCount(0)

    await switchOf(figure, 'corners').click()
    await expect(squares(figure)).toHaveText('544 of 841')
    await expect(share(figure)).toHaveText('65%')
    await expect(captionOf(figure)).toHaveText(caption.on.corners(192))
    // The part that has just come is yellow between its dark squares.
    await expect(figure.locator('.stage .live')).toHaveCount(1)
    await expect(spokenBy(figure)).toHaveText(
      `${readouts.on} 544 of 841. ${readouts.share} 65%. ${caption.on.corners(192)}`,
    )

    // Only the check bytes are hatched.
    await expect(figure.locator('.stage pattern')).toHaveCount(0)
    await switchOf(figure, 'check').click()
    await expect(figure.locator('.stage pattern')).toHaveCount(1)
    for (const part of ['timing', 'alignment', 'format'] as const) await switchOf(figure, part).click()
    await expect(squares(figure)).toHaveText('834 of 841')
    await expect(share(figure)).toHaveText('99%')
    await expect(captionOf(figure)).toHaveText(caption.all)
  })

  test('takes a part away again, down to the seven spare squares', async ({ page }) => {
    const figure = await open(page, 2)
    await switchOf(figure, 'corners').click()
    await switchOf(figure, 'message').click()
    await expect(captionOf(figure)).toHaveText(caption.off('message', 352))
    await expect(figure.locator('.stage .live')).toHaveCount(0)
    await switchOf(figure, 'corners').click()
    await expect(squares(figure)).toHaveText('0 of 841')
    await expect(captionOf(figure)).toHaveText(caption.none)
    // The spare squares are still printed, and nothing else is.
    const printed = figure.locator('.stage-layout:visible .stage .dark')
    await expect(printed).toHaveCount(1)
    await expect(printed).not.toHaveAttribute('d', '')
  })

  test('works from the keyboard: Tab to a switch, and Space', async ({ page }) => {
    const figure = await open(page, 2)
    await figure.getByRole('button', { name: 'Reset' }).focus()
    await page.keyboard.press('Tab')
    await expect(switchOf(figure, 'corners')).toBeFocused()
    await page.keyboard.press('Space')
    await expect(squares(figure)).toHaveText('544 of 841')
    await page.keyboard.press('Tab')
    await expect(switchOf(figure, 'timing')).toBeFocused()
    await page.keyboard.press('Space')
    await expect(captionOf(figure)).toHaveText(caption.on.timing(26))
    await expect(squares(figure)).toHaveText('570 of 841')
  })

  test('keeps its height whatever is on', async ({ page }) => {
    const figure = await open(page, 2)
    for (const width of [360, 412, 430, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      // The other drawing comes a frame after the window has crossed 700 px.
      await expect(figure.locator(width < 700 ? '.stage-narrow' : '.stage-wide')).toBeVisible()
      const heights = new Set([Math.round((await figure.boundingBox())!.height)])
      for (const part of [...PARTS, ...PARTS]) {
        const wasOn = await switchOf(figure, part).isChecked()
        await switchOf(figure, part).click()
        await expect(switchOf(figure, part)).toBeChecked({ checked: !wasOn })
        heights.add(Math.round((await figure.boundingBox())!.height))
      }
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test('Reset switches on the message alone and moves the focus to the first switch', async ({ page }) => {
    const figure = await open(page, 2)
    const before = await drawn(figure)
    for (const part of ['message', 'check', 'format'] as const) await switchOf(figure, part).click()
    expect(await drawn(figure)).not.toBe(before)
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(switchOf(figure, 'corners')).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })
})

test.describe('figure 3, Spell it in squares', () => {
  const { start, field, readouts, verdict, caption, key } = qrCodeFigure3
  const fieldOf = (figure: Locator) => figure.getByRole('textbox', { name: field.label })
  const button = (figure: Locator, name: string) => figure.getByRole('button', { name, exact: true })
  const stepIs = (figure: Locator, step: number) => expect(figure.locator('.stepper-count')).toHaveText(kit.step(step, 5))
  const characters = (figure: Locator) => readout(figure, readouts.characters)
  const laid = (figure: Locator) => readout(figure, readouts.laid)

  test('spells what is typed, letter by letter, and reads the finished code back', async ({ page }) => {
    const figure = await open(page, 3)
    await stepIs(figure, 1)
    await expect(fieldOf(figure)).toHaveValue(start)
    await expect(characters(figure)).toHaveText('12 of 17')
    await expect(laid(figure)).toHaveText('20 of 208')
    await expect(captionOf(figure)).toHaveText(caption.first('C', 67))
    await expect(verdictOf(figure)).toHaveText(verdict.unfinished)
    await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(figure.locator('.stage .live[d^=M]')).toHaveCount(0)

    await fieldOf(figure).fill('Hi')
    await stepIs(figure, 2)
    await expect(characters(figure)).toHaveText('2 of 17')
    await expect(laid(figure)).toHaveText('28 of 208')
    await expect(captionOf(figure)).toHaveText(caption.letters(2, 16))
    // The letters are yellow in their row, on the grid and in the large drawing of the first.
    await expect(figure.locator('.stage .live[d^=M]')).toHaveCount(3)
    await expect(spokenBy(figure)).toHaveText(
      `${kit.step(2, 5)}. ${verdict.unfinished}. ${readouts.characters} 2 of 17. ${readouts.laid} 28 of 208. ${caption.letters(2, 16)}`,
    )

    const path = figure.locator('.figure-key li', { hasText: key.path })
    for (const [step, squares, words] of [
      [3, '152 of 208', caption.padding(15)],
      [4, '208 of 208', caption.check],
      [5, '208 of 208', caption.mask],
    ] as const) {
      await expect(verdictOf(figure)).toHaveText(verdict.unfinished)
      await button(figure, kit.next).click()
      await stepIs(figure, step)
      await expect(laid(figure)).toHaveText(squares)
      await expect(captionOf(figure)).toHaveText(words)
      // The check bytes are the hatched ones. With them the path is full, and its line in the key goes.
      await expect(figure.locator('.stage pattern')).toHaveCount(step === 4 ? 1 : 0)
      await expect(path).toHaveCSS('visibility', step < 4 ? 'visible' : 'hidden')
    }
    await expect(verdictOf(figure)).toHaveText(verdict.reads('Hi'))
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
  })

  test('works from the keyboard: type, then Tab to the steps', async ({ page }) => {
    const figure = await open(page, 3)
    await figure.getByRole('button', { name: 'Reset' }).focus()
    await page.keyboard.press('Tab')
    await expect(fieldOf(figure)).toBeFocused()
    await page.keyboard.press('End')
    await page.keyboard.type('!')
    await stepIs(figure, 2)
    await expect(characters(figure)).toHaveText('13 of 17')
    await expect(laid(figure)).toHaveText('116 of 208')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await expect(button(figure, kit.next)).toBeFocused()
    for (const step of [3, 4, 5]) {
      await page.keyboard.press('Enter')
      await stepIs(figure, step)
    }
    await expect(verdictOf(figure)).toHaveText(verdict.reads(`${start}!`))
  })

  test('leaves out what takes more than one byte and says so, and copes with no text at all', async ({ page }) => {
    const figure = await open(page, 3)
    await expect(figure.locator('.control-help')).toHaveText(field.hint)
    await fieldOf(figure).fill('नमस्ते')
    await expect(fieldOf(figure)).toHaveValue('')
    await expect(figure.locator('.control-help')).toHaveText(field.dropped)
    await expect(characters(figure)).toHaveText('0 of 17')
    await expect(laid(figure)).toHaveText('12 of 208')
    await expect(captionOf(figure)).toHaveText(caption.none)
    await expect(spokenBy(figure)).toContainText(field.dropped)
    await button(figure, kit.back).click()
    await expect(captionOf(figure)).toHaveText(caption.empty)
    for (let i = 0; i < 4; i++) await button(figure, kit.next).click()
    await expect(verdictOf(figure)).toHaveText(verdict.reads(''))

    await fieldOf(figure).fill('a')
    await expect(figure.locator('.control-help')).toHaveText(field.hint)
    await expect(captionOf(figure)).toHaveText(caption.one)
    // What is too long is cut, and that is no reason for the other hint.
    await fieldOf(figure).fill('abcdefghijklmnopqrstuvwxyz')
    await expect(fieldOf(figure)).toHaveValue('abcdefghijklmnopq')
    await expect(figure.locator('.control-help')).toHaveText(field.hint)
    await button(figure, kit.next).click()
    await expect(captionOf(figure)).toHaveText(caption.full)
  })

  test('takes no letter in the middle of a full text, and shows two spaces as two', async ({ page }) => {
    const figure = await open(page, 3)
    await fieldOf(figure).fill('abcdefghijklmnopq')
    await fieldOf(figure).evaluate((field: HTMLInputElement) => field.setSelectionRange(3, 3))
    await page.keyboard.type('XY')
    // A letter let in here would push the last one out, and the next would land at the end.
    await expect(fieldOf(figure)).toHaveValue('abcdefghijklmnopq')
    await page.keyboard.press('Backspace')
    await page.keyboard.type('X')
    await expect(fieldOf(figure)).toHaveValue('abXdefghijklmnopq')

    await fieldOf(figure).fill('a  b')
    for (let i = 0; i < 3; i++) await button(figure, kit.next).click()
    expect(await verdictOf(figure).innerText()).toBe(verdict.reads('a  b'))
  })

  test('says again that a character was left out when it happens again', async ({ page }) => {
    const figure = await open(page, 3)
    await fieldOf(figure).focus()
    await page.keyboard.insertText('é')
    await expect(spokenBy(figure)).toContainText(field.dropped)
    const heard = await spokenBy(figure).textContent()
    await page.keyboard.insertText('é')
    await expect.poll(() => spokenBy(figure).textContent()).not.toBe(heard)
    await expect(spokenBy(figure)).toContainText(field.dropped)
  })

  test('typing stops Play', async ({ page }) => {
    const figure = await open(page, 3)
    await button(figure, kit.next).click()
    await button(figure, kit.play).click()
    await expect(button(figure, kit.pause)).toBeVisible()
    await fieldOf(figure).fill('Hi')
    await expect(button(figure, kit.play)).toBeVisible()
    // Longer than Play would have stayed on the step.
    await page.waitForTimeout(1800)
    await stepIs(figure, 2)
  })

  test('keeps its height at every step, whatever the text', async ({ page }) => {
    const figure = await open(page, 3)
    for (const width of [360, 412, 430, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      // The other drawing comes a frame after the window has crossed 700 px.
      await expect(figure.locator(width < 700 ? '.stage-narrow' : '.stage-wide')).toBeVisible()
      const heights = new Set<number>()
      const measure = async () => heights.add(Math.round((await figure.boundingBox())!.height))
      // The longest text there is, at each step, and then other hints and captions.
      await fieldOf(figure).fill('W'.repeat(17))
      for (const step of [2, 3, 4, 5]) {
        await stepIs(figure, step)
        await measure()
        if (step < 5) await button(figure, kit.next).click()
      }
      for (const text of [start, '', 'नमस्ते']) {
        await fieldOf(figure).fill(text)
        await stepIs(figure, 2)
        await measure()
      }
      await button(figure, kit.back).click()
      await stepIs(figure, 1)
      await measure()
      expect([...heights], `${width} px`).toHaveLength(1)
    }
    // Seventeen wide letters stay in the column of the readouts too.
    await fieldOf(figure).fill('W'.repeat(17))
    for (let i = 0; i < 3; i++) await button(figure, kit.next).click()
    const [words, column] = [await verdictOf(figure).locator('output > span').boundingBox(), await figure.boundingBox()]
    expect(words!.x + words!.width).toBeLessThanOrEqual(column!.x + column!.width + 0.5)
  })

  test('Reset spells the first text again and moves the focus to the field', async ({ page }) => {
    const figure = await open(page, 3)
    const before = await drawn(figure)
    await fieldOf(figure).fill('नमस्ते Asha')
    await button(figure, kit.next).click()
    expect(await drawn(figure)).not.toBe(before)
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(fieldOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })
})

test.describe('the opening of the contents page', () => {
  const { readouts, line, reset, say } = qrCodeFigure0
  const scans = (figure: Locator) => readout(figure, readouts.scans)
  const damage = (figure: Locator) => readout(figure, readouts.damage)

  test('says that it still scans until it does not', async ({ page }) => {
    const figure = await open(page, 0)
    const before = await drawn(figure)
    expect(line.scans).toBe('Scratch it. It still scans.')
    await expect(captionOf(figure)).toHaveText(line.scans)
    await expect(scans(figure)).toHaveText(readouts.yes)
    await expect(damage(figure)).toHaveText('11%')

    await drag(page, figure, [COIN, FIRST])
    await expect(damage(figure)).toHaveText('14%')
    await expect(scans(figure)).toHaveText(readouts.yes)
    await expect(captionOf(figure)).toHaveText(line.scans)
    await expect(spokenBy(figure)).toHaveText(`${say(readouts.yes, '14%')}.`)

    await drag(page, figure, [FIRST, SECOND])
    // 229 to 240 squares, which is 17% or 18%.
    await expect(damage(figure)).toHaveText(/^1[78]%$/)
    await expect(scans(figure)).toHaveText(readouts.no)
    await expect(captionOf(figure)).toHaveText(line.dead)
    await expect(spokenBy(figure)).toHaveText(new RegExp(`^${say(readouts.no, '1[78]%')}\\. ${line.dead}$`))

    await figure.getByRole('button', { name: reset }).click()
    await expect(coinOf(figure)).toBeFocused()
    await expect(captionOf(figure)).toHaveText(line.scans)
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('is scratched with the arrow keys as well', async ({ page }) => {
    const figure = await open(page, 0)
    await coinOf(figure).focus()
    for (const [key, share, answer] of [
      ['Shift+ArrowDown', '12%', readouts.yes],
      ['Shift+ArrowLeft', '14%', readouts.yes],
      ['Shift+ArrowLeft', '15%', readouts.no],
    ] as const) {
      await page.keyboard.press(key)
      await expect(damage(figure)).toHaveText(share)
      await expect(scans(figure)).toHaveText(answer)
    }
    await expect(captionOf(figure)).toHaveText(line.dead)
  })

  test('stands alone, with its line straight under the drawing', async ({ page }) => {
    const figure = await open(page, 0)
    await expect(figure).toHaveAccessibleName(qrCodeFigure0.name)
    await expect(figure.getByRole('heading')).toHaveCount(0)
    const box = async (selector: string) => (await figure.locator(selector).first().boundingBox())!
    const [stage, words, answer] = [await box('.figure-stage'), await box('.figure-caption'), await box('.figure-readouts')]
    expect(words.y - (stage.y + stage.height)).toBeLessThan(24)
    if (page.viewportSize()!.width < 1100) expect(answer.y).toBeGreaterThan(words.y + words.height)
    else {
      expect(answer.x).toBeCloseTo(stage.x + 640, 0)
      const [first, second] = await figure.locator('.readout').all()
      expect((await second!.boundingBox())!.y).toBeGreaterThan((await first!.boundingBox())!.y)
      expect((await second!.boundingBox())!.x).toBeCloseTo(answer.x, 0)
    }
  })
})

test('the row of the essay has its promise and a still that nobody can grab, and the others have none', async ({ page }) => {
  await page.goto('/')
  const [essay] = contentsRows()
  if (!essay || essay.coming) throw new Error('Essay 1 should be published')
  const row = page.locator('.contents-row').first()
  await expect(row.locator('.contents-promise')).toHaveText(essay.promise)
  const still = row.locator('.contents-still')
  await expect(still).toBeVisible()
  await expect(still).toHaveAttribute('aria-hidden', 'true')
  await expect(still.locator('.dark')).toHaveCount(1)
  await expect(still.locator('.live, text')).toHaveCount(0)
  await expect(page.locator('.contents-still')).toHaveCount(contentsRows().filter(({ coming }) => !coming).length)
})

test('every source takes a finger 44 px wide and tall, and its focus ring goes round the words and not over them', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto(ESSAY, { waitUntil: 'networkidle' })
  const links = page.locator('.sources a')
  await expect(links).not.toHaveCount(0)
  await page.keyboard.press('Tab')
  for (const link of await links.all()) {
    await link.focus()
    const { missed, ring, shadow } = await link.evaluate((element) => {
      const entry = element.closest('li')!
      entry.scrollIntoView({ block: 'center', behavior: 'instant' })
      const { x, y, width, height } = entry.getBoundingClientRect()
      const around = getComputedStyle(element, '::before')
      return {
        // The corners of the smallest target, a pixel inside.
        missed: [1, 43].flatMap((dx) => [1, 43].filter((dy) => document.elementFromPoint(x + dx, y + dy) !== element)).length,
        ring: { style: around.outlineStyle, wider: parseFloat(around.width) - width, taller: parseFloat(around.height) - height },
        // A shadow of the link's own is drawn round each of its lines, over the line before.
        shadow: getComputedStyle(element).boxShadow,
      }
    })
    const title = await link.innerText()
    expect(missed, title).toBe(0)
    expect(ring.style, title).toBe('solid')
    expect(ring.wider, title).toBeCloseTo(0, 0)
    expect(ring.taller, title).toBeCloseTo(0, 0)
    expect(shadow, title).toBe('none')
  }
})

/** What a reader does first to each figure. */
const gestures: Record<number, (page: Page, figure: Locator) => Promise<void>> = {
  0: (page, figure) => drag(page, figure, [COIN, FIRST, SECOND]),
  1: (page, figure) => drag(page, figure, [COIN, FIRST, SECOND]),
  2: (_, figure) => figure.getByRole('switch', { name: qrCodeFigure2.parts.corners }).click(),
  3: (_, figure) => figure.getByRole('textbox').fill('Hi'),
}

for (const [figure, gesture] of Object.entries(gestures)) {
  const n = Number(figure)
  const path = n ? ESSAY : '/'

  test(`figure ${n} does not scroll the page sideways at 360 px, before its gesture or after`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    const figure = await open(page, n)
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(await overflow()).toBeLessThanOrEqual(0)
    const { height } = (await figure.boundingBox())!
    await gesture(page, figure)
    expect(await overflow()).toBeLessThanOrEqual(0)
    // And nothing under the figure has moved.
    expect((await figure.boundingBox())!.height).toBe(height)
  })

  test(`figure ${n} wakes up in the drawing the server sent, and shifts nothing`, async ({ page }) => {
    let release = () => {}
    const released = new Promise<void>((resolve) => (release = resolve))
    await page.route('**/*.js', async (route) => {
      await released
      await route.continue()
    })
    await page.goto(path)
    await page.locator(n ? `#figure-${n}` : '#opening').scrollIntoViewIfNeeded()
    await page.evaluate(async (slot) => {
      await document.fonts.ready
      for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame)
      const state = window as unknown as { shift: number; kept: Element[] }
      state.shift = 0
      const layout = [...document.querySelectorAll(`${slot} .stage-layout`)].find((one) => one.checkVisibility())!
      state.kept = [...layout.querySelectorAll('svg.stage, .dark, .live, .handle, .line-past, .balloon')]
      if (PerformanceObserver.supportedEntryTypes.includes('layout-shift'))
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) state.shift += (entry as unknown as { value: number }).value
        }).observe({ type: 'layout-shift' })
    }, `[data-figure="qr-code/${n}"]`)
    release()
    await expect(page.locator(`[data-figure="qr-code/${n}"]`)).toHaveAttribute('data-live', 'true')
    await page.waitForTimeout(500)
    const { shift, kept } = await page.evaluate(() => {
      const state = window as unknown as { shift: number; kept: Element[] }
      return { shift: state.shift, kept: state.kept.map((element) => element.isConnected) }
    })
    expect(shift).toBe(0)
    expect(kept.length).toBeGreaterThan(4)
    expect(kept).not.toContain(false)
  })
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  for (const [n, words, drawing] of [
    [0, qrCodeFigure0.line.scans, '.handle-look'],
    [1, qrCodeFigure1.caption.scans(28, 134), '.handle-look'],
    [2, qrCodeFigure2.caption.start(352, 841), '.stage .line-past'],
    [3, qrCodeFigure3.caption.first('C', 67), '.stage .line-route'],
  ] as const)
    test(`figure ${n} shows its code, its words and no control that would do nothing`, async ({ page }) => {
      await page.goto(n ? ESSAY : '/')
      const figure = page.locator(n ? `#figure-${n}` : '#opening')
      const layout = figure.locator('.stage-layout:visible')
      await expect(layout.locator('.stage .dark').first()).toBeVisible()
      await expect(layout.locator(drawing)).toBeVisible()
      await expect(captionOf(figure)).toHaveText(words)
      await expect(figure.locator('.figure-readouts')).toBeVisible()
      for (const control of await figure.locator('button, input, [role=slider], .handle-catch').all()) await expect(control).toBeHidden()
    })
})

// Imported here, beside the only tests that use it, because each figure's tests are written on a branch of their own.

test.describe('figure 4, Corrupt a byte', () => {
  const { verdict, readouts, caption, rows, slider } = qrCodeFigure4
  const wrongBytes = (figure: Locator) => readout(figure, readouts.wrong)
  const canRepair = (figure: Locator) => readout(figure, readouts.limit)
  const checkBytes = (figure: Locator) => figure.getByRole('slider', { name: slider, exact: true })
  /** Counted from 1, as its name does. */
  const byte = (figure: Locator, n: number) => figure.getByRole('button', { name: new RegExp(`^Byte ${n} of `) })
  const names = (figure: Locator) => figure.locator('.stage-spot button').evaluateAll((buttons) => buttons.map((button) => button.ariaLabel))
  /** The characters of the repaired message, which come first, and of the message as it arrived. Spaces are drawn. */
  const characters = (figure: Locator) => figure.locator('.stage-layout:visible .label-large')
  /** The yellow parts of the drawing. A path with nothing in it is not one. */
  const yellow = (figure: Locator) => figure.locator('.stage-layout .live[d^="M"]')
  const signs = (figure: Locator, tone: 'pass' | 'fault') => figure.locator(`.stage-layout .mark.${tone}`)
  /** Each hatching learns the size of the stage a moment after the figure wakes up, and then corrects its pitch. */
  const hatched = (figure: Locator) =>
    expect
      .poll(() =>
        figure.locator('.stage-layout:visible .stage').evaluate((stage) => {
          const scale = Math.round(10_000 / (stage as SVGSVGElement).getScreenCTM()!.a) / 10_000
          return [...stage.querySelectorAll('pattern')].filter((one) => !one.getAttribute('patternTransform')!.startsWith(`scale(${scale})`)).length
        }),
      )
      .toBe(0)

  test('a third wrong byte is one too many for 4 check bytes, and 2 more put it right', async ({ page }) => {
    const figure = await open(page, 4)
    await hatched(figure)
    const before = await drawn(figure)
    await expect(verdictOf(figure)).toHaveText(verdict.repaired)
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(wrongBytes(figure)).toHaveText('2 of 12')
    await expect(canRepair(figure)).toHaveText('2')
    await expect(captionOf(figure)).toHaveText(caption.exact('Two bytes are wrong', 4, false))
    await expect(characters(figure)).toHaveText([...'Seat14B', ...'SeatI4W'])
    await expect(signs(figure, 'fault')).toHaveCount(2)
    await expect(signs(figure, 'pass')).toHaveCount(2)
    await expect(yellow(figure)).toHaveCount(0)

    await expect(byte(figure, 2)).toHaveAccessibleName('Byte 2 of 12, character e, 101')
    await byte(figure, 2).click()
    await expect(byte(figure, 2)).toHaveAccessibleName('Byte 2 of 12, character I, 73, wrong')
    await expect(byte(figure, 2)).toHaveAttribute('aria-pressed', 'true')
    await expect(wrongBytes(figure)).toHaveText('3 of 12')
    await expect(verdictOf(figure)).toHaveText(verdict['beyond-repair'])
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'fault')
    await expect(captionOf(figure)).toHaveText(caption.beyond('Three bytes are wrong', 4, 2))
    // Nothing is put right: three crosses where the bytes came in, three where they come out, one at each spent repair.
    await expect(signs(figure, 'fault')).toHaveCount(3 + 3 + 2)
    await expect(signs(figure, 'pass')).toHaveCount(0)
    await expect(yellow(figure)).toHaveCount(1)
    await expect(spokenBy(figure)).toHaveText(
      `${verdict['beyond-repair']}. ${readouts.wrong} 3 of 12. ${caption.beyond('Three bytes are wrong', 4, 2)}`,
    )

    await checkBytes(figure).fill('6')
    await expect(wrongBytes(figure)).toHaveText('3 of 14')
    await expect(canRepair(figure)).toHaveText('3')
    await expect(verdictOf(figure)).toHaveText(verdict.repaired)
    await expect(captionOf(figure)).toHaveText(caption.exact('Three bytes are wrong', 6, false))
    await expect(characters(figure)).toHaveText([...'Seat14B', ...'SIatI4W'])
    await expect(signs(figure, 'pass')).toHaveCount(3)

    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(byte(figure, 1)).toBeFocused()
    await expect(wrongBytes(figure)).toHaveText('2 of 12')
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('does the same from the keyboard', async ({ page }) => {
    const figure = await open(page, 4)
    await figure.getByRole('button', { name: 'Reset' }).focus()
    await page.keyboard.press('Tab')
    await expect(byte(figure, 1)).toBeFocused()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Space')
    await expect(byte(figure, 2)).toBeFocused()
    await expect(wrongBytes(figure)).toHaveText('3 of 12')
    await expect(verdictOf(figure)).toHaveText(verdict['beyond-repair'])

    for (let n = 3; n <= 12; n++) {
      await page.keyboard.press('Tab')
      await expect(byte(figure, n)).toBeFocused()
    }
    await page.keyboard.press('Tab')
    await expect(checkBytes(figure)).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(wrongBytes(figure)).toHaveText('3 of 13')
    await expect(verdictOf(figure)).toHaveText(verdict['beyond-repair'])
    await page.keyboard.press('ArrowRight')
    await expect(wrongBytes(figure)).toHaveText('3 of 14')
    await expect(verdictOf(figure)).toHaveText(verdict.repaired)

    await byte(figure, 2).focus()
    await page.keyboard.press('Enter')
    await expect(byte(figure, 2)).toHaveAttribute('aria-pressed', 'false')
    await expect(captionOf(figure)).toHaveText(caption.spare('Two bytes are wrong', 6, 3))
    await figure.getByRole('button', { name: 'Reset' }).press('Enter')
    await expect(byte(figure, 1)).toBeFocused()
    await expect(wrongBytes(figure)).toHaveText('2 of 12')
  })

  test('says what each number of check bytes makes of the same two wrong bytes', async ({ page }) => {
    const figure = await open(page, 4)
    const two = 'Two bytes are wrong'
    for (const [checks, now, repairs, total, words] of [
      [0, 'unnoticed', 0, 8, caption.unnoticed],
      [1, 'beyond-repair', 0, 9, caption.oneCheck],
      [2, 'beyond-repair', 1, 10, caption.beyond(two, 2, 1)],
      [3, 'beyond-repair', 1, 11, caption.beyond(two, 3, 1)],
      [4, 'repaired', 2, 12, caption.exact(two, 4, false)],
      [5, 'repaired', 2, 13, caption.odd(two, 5, false)],
      [6, 'repaired', 3, 14, caption.spare(two, 6, 3)],
      [8, 'repaired', 4, 16, caption.spare(two, 8, 4)],
    ] as const) {
      await checkBytes(figure).fill(String(checks))
      await expect(verdictOf(figure)).toHaveText(verdict[now])
      await expect(canRepair(figure)).toHaveText(String(repairs))
      await expect(wrongBytes(figure)).toHaveText(`2 of ${total}`)
      await expect(captionOf(figure)).toHaveText(words)
      await expect(figure.locator('.stage-spot button')).toHaveCount(total)
      await expect(figure.locator('.stage-label', { hasText: rows.none })).toHaveCount(checks === 0 ? 1 : 0)
    }
  })

  test('can be led to a wrong message, to damage that cancels out, and back to a message that is whole', async ({ page }) => {
    const figure = await open(page, 4)
    for (const n of [6, 8]) await byte(figure, n).click()
    await expect(verdictOf(figure)).toHaveText(verdict.intact)
    await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(captionOf(figure)).toHaveText(caption.intact)

    await checkBytes(figure).fill('2')
    for (const n of [2, 4]) await byte(figure, n).click()
    await expect(verdictOf(figure)).toHaveText(verdict['wrong-message'])
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'fault')
    await expect(captionOf(figure)).toHaveText(caption.wrong)
    // Two bytes came in wrong, and three come out wrong.
    await expect(signs(figure, 'fault')).toHaveCount(2 + 3)

    await checkBytes(figure).fill('1')
    await byte(figure, 4).click()
    for (const n of [3, 5, 6, 7, 9]) await byte(figure, n).click()
    await expect(verdictOf(figure)).toHaveText(verdict.unnoticed)
    await expect(captionOf(figure)).toHaveText(caption.cancelled)
  })

  test('keeps the damage to a check byte that the slider takes away and brings back', async ({ page }) => {
    const figure = await open(page, 4)
    await byte(figure, 12).click()
    await expect(wrongBytes(figure)).toHaveText('3 of 12')
    await checkBytes(figure).fill('3')
    await expect(wrongBytes(figure)).toHaveText('2 of 11')
    await checkBytes(figure).fill('4')
    await expect(wrongBytes(figure)).toHaveText('3 of 12')
    expect((await names(figure)).filter((name) => name?.endsWith(', wrong'))).toHaveLength(3)
  })

  // One test for each width, because all of them in one take longer than a test has on a busy machine.
  for (const width of [360, 412, 430, 700, 1100])
    test(`scrolls nowhere sideways and keeps its height in every state at ${width} px`, async ({ page }) => {
      const figure = await open(page, 4)
      await page.setViewportSize({ width, height: 740 })
      const heights = new Set<number>()
      const measure = async () => {
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
      }
      await measure()
      for (let checks = 0; checks <= 8; checks++) {
        await checkBytes(figure).fill(String(checks))
        await measure()
      }
      for (const n of [1, 2, 3]) {
        await byte(figure, n).click()
        await measure()
      }
      expect([...heights], `${width} px`).toHaveLength(1)
    })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows both rows of bytes, the repaired message and its caption, and no button that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-4')
      const drawing = figure.locator('.stage-layout:visible')
      for (const words of [rows.received, rows.checks, rows.after]) await expect(drawing.getByText(words, { exact: true })).toBeVisible()
      await expect(characters(figure)).toHaveText([...'Seat14B', ...'SeatI4W'])
      await expect(drawing.getByText('184', { exact: true })).toHaveCount(2)
      await expect(verdictOf(figure)).toHaveText(verdict.repaired)
      await expect(captionOf(figure)).toHaveText(caption.exact('Two bytes are wrong', 4, false))
      for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
    })
  })
})


test.describe('figure 5, Spread the damage', () => {
  const { verdict, readouts, caption, scratch, shuffle, key, swatches, note } = qrCodeFigure5
  const scratchOf = (figure: Locator) => figure.getByRole('slider', { name: scratch.name, exact: true })
  const shuffleOf = (figure: Locator) => figure.getByRole('switch', { name: shuffle, exact: true })
  const repairs = (figure: Locator) => readout(figure, readouts.repairs)
  const bytes = (figure: Locator) => readout(figure, readouts.bytes)
  /** From squares on the code to a fraction of the sticker, whose light margin is four squares wide. */
  const on = (x: number, y: number): Fraction => [(x + 4) / 45, (y + 4) / 45]
  const HOME = on(16.5, 18.5)

  /** Everything the figure says about a state, with the numbers that tests/qr/essay.test.ts pins. */
  async function says(figure: Locator, result: 'scans' | 'beyond-repair', worst: string, broken: string, words: string) {
    await expect(verdictOf(figure)).toHaveText(verdict[result])
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', result === 'scans' ? 'pass' : 'fault')
    await expect(repairs(figure)).toHaveText(worst)
    await expect(bytes(figure)).toHaveText(broken)
    await expect(captionOf(figure)).toHaveText(words)
    // A cross stands behind the strip of the one block that is lost.
    await expect(figure.locator('.stage-layout .stage-mark.fault')).toHaveCount(result === 'scans' ? 0 : 1)
  }

  test('one scratch is spread over four blocks, and kills the code when the shuffle is off', async ({ page }) => {
    const figure = await open(page, 5)
    await says(figure, 'scans', '5 of 11', '18 of 134', caption.on(18, 5, 11))
    await expect(figure.locator('.stage .leader')).toHaveCount(0)

    await shuffleOf(figure).setChecked(false)
    await says(figure, 'beyond-repair', '17 of 11', '17 of 134', caption.offFails(17, 11))
    // Each block has a band of its own now, with a balloon under it.
    await expect(figure.locator('.stage .leader')).toHaveCount(1)
    await expect(figure.locator('.stage-layout .balloon')).toHaveCount(8)
    await expect(spokenBy(figure)).toHaveText(
      `${verdict['beyond-repair']}. ${readouts.repairs} 17 of 11. ${readouts.bytes} 17 of 134. ${caption.offFails(17, 11)}`,
    )

    // The scratch keeps to whole squares, so a pointer that is half a pixel off gives the same numbers.
    await drag(page, figure, [HOME, on(11.5, 18.5)], { release: false })
    await expect(scratchOf(figure)).toHaveAttribute('aria-valuetext', scratch.at(12, 19))
    await says(figure, 'scans', '10 of 11', '16 of 134', caption.offScans(10, 11))
    await page.mouse.up()
    await expect(figure.locator('.stage .print .line-past')).toHaveCount(1)

    await shuffleOf(figure).setChecked(true)
    await says(figure, 'scans', '5 of 11', '17 of 134', caption.on(17, 5, 11))
    await expect(figure.locator('.stage-layout .balloon')).toHaveCount(4)
  })

  test('is moved and switched with the keyboard alone, and stops short of the corner markers', async ({ page }) => {
    const figure = await open(page, 5)
    await scratchOf(figure).focus()
    await expect(scratchOf(figure)).toHaveAttribute('aria-valuetext', scratch.at(17, 19))
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft')
    await expect(scratchOf(figure)).toHaveAttribute('aria-valuetext', scratch.at(12, 19))
    await says(figure, 'scans', '5 of 11', '17 of 134', caption.on(17, 5, 11))
    await shuffleOf(figure).focus()
    await page.keyboard.press('Space')
    await says(figure, 'scans', '10 of 11', '16 of 134', caption.offScans(10, 11))
    await scratchOf(figure).focus()
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight')
    await says(figure, 'beyond-repair', '17 of 11', '17 of 134', caption.offFails(17, 11))

    for (const [press, at] of [
      ['Shift+ArrowLeft', scratch.at(10, 19)],
      ['Shift+ArrowUp', scratch.at(10, 11)],
      ['Shift+ArrowRight', scratch.at(20, 11)],
      ['Shift+ArrowRight', scratch.at(28, 11)],
      ['Shift+ArrowDown', scratch.at(28, 21)],
      ['Shift+ArrowDown', scratch.at(28, 27)],
    ] as const) {
      await page.keyboard.press(press)
      await expect(scratchOf(figure)).toHaveAttribute('aria-valuetext', at)
    }
  })

  test('marks in yellow only what the last action added to a strip', async ({ page }) => {
    const figure = await open(page, 5)
    // The repair boxes are the last group of the drawing, and each box in a path begins with an M.
    const added = () =>
      figure
        .locator('.stage-layout .stage:not(.stage-old) > .key-plate > g:last-child .live')
        .evaluateAll((paths) => paths.reduce((sum, path) => sum + path.getAttribute('d')!.split('M').length - 1, 0))
    expect(await added()).toBe(0)
    await shuffleOf(figure).setChecked(false)
    expect(await added()).toBe(0)
    // From 0, 0, 17 and 0 bytes back to 5, 4, 5 and 4.
    await shuffleOf(figure).setChecked(true)
    expect(await added()).toBe(13)
    await figure.getByRole('button', { name: 'Reset' }).click()
    expect(await added()).toBe(0)
  })

  test('moves nothing under itself on a phone, whatever it says, and nothing scrolls sideways', async ({ page }) => {
    const figure = await open(page, 5)
    for (const width of [360, 412, 430]) {
      await page.setViewportSize({ width, height: 740 })
      await figure.getByRole('button', { name: 'Reset' }).click()
      const heights = new Set<number>()
      const measure = async () => {
        heights.add(Math.round((await figure.boundingBox())!.height))
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
      }
      await measure()
      await shuffleOf(figure).setChecked(false)
      await expect(captionOf(figure)).toHaveText(caption.offFails(17, 11))
      await measure()
      await scratchOf(figure).focus()
      for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft')
      await expect(captionOf(figure)).toHaveText(caption.offScans(10, 11))
      await measure()
      expect([...heights], `${width} px`).toHaveLength(1)
    }
  })

  test('has its switch level with the verdict when the two stand side by side', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    const figure = await open(page, 5)
    const top = async (part: Locator) => (await part.boundingBox())!.y
    expect(Math.abs((await top(figure.locator('.switch'))) - (await top(verdictOf(figure))))).toBeLessThanOrEqual(1)
  })

  test('Reset puts everything back and moves the focus to the scratch', async ({ page }) => {
    const figure = await open(page, 5)
    const before = await drawn(figure)
    await shuffleOf(figure).setChecked(false)
    await drag(page, figure, [HOME, on(23.5, 25.5)])
    expect(await drawn(figure)).not.toBe(before)
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(scratchOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the shuffled code under its scratch, with its words and nothing to operate', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-5')
      const layout = figure.locator('.stage-layout:visible')
      // One path for each block and one for the squares that belong to none.
      await expect(layout.locator('svg.stage .dark')).toHaveCount(5)
      await expect(layout.locator('svg.stage pattern')).toHaveCount(3)
      await expect(layout.locator('.handle-look')).toBeVisible()
      await expect(captionOf(figure)).toHaveText(caption.on(18, 5, 11))
      await expect(verdictOf(figure)).toHaveText(verdict.scans)
      await expect(figure.locator('.figure-key li')).toHaveText([key(4), swatches(4)].map((line) => new RegExp(`${line}$`)))
      // The same four squares as in front of the strips.
      await expect(figure.locator('.figure-key .print')).toHaveCount(4)
      await expect(figure.locator('.figure-note')).toHaveText(note)
      for (const control of await figure.locator('button, input, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})

// Here and not at the top, so that figures written at the same time never touch the same line.

test.describe('figure 6, Pick a mask', () => {
  const { tile, mark, readouts: names, verdict, caption } = qrCodeFigure6
  /** By rule and in all, as tests/qr/essay.test.ts pins them. */
  const SCORES = {
    2: { total: 533, runs: 256, patches: 237, lookalikes: 40, balance: 0 },
    3: { total: 632, runs: 303, patches: 249, lookalikes: 80, balance: 0 },
    4: { total: 655, runs: 297, patches: 228, lookalikes: 120, balance: 10 },
    5: { total: 557, runs: 272, patches: 285, lookalikes: 0, balance: 0 },
    7: { total: 755, runs: 297, patches: 258, lookalikes: 200, balance: 0 },
  } as const
  type Known = keyof typeof SCORES
  const RULES = ['runs', 'patches', 'lookalikes', 'balance'] as const

  const tileOf = (figure: Locator, mask: Known) =>
    figure.getByRole('radio', { name: tile(mask, SCORES[mask].total, mask === 2), exact: true })
  const ruleOf = (figure: Locator, rule: 'none' | 'runs' | 'patches' | 'lookalikes') =>
    figure.getByRole('radio', { name: mark[rule], exact: true })
  /** The yellow bars, dots or frames on the code: one move of the pen for each. */
  const marksOn = async (figure: Locator) =>
    ((await figure.locator('.stage-layout:visible .stage:not(.stage-old) .line-live').getAttribute('d')) ?? '').split('M').length - 1

  async function expectMask(figure: Locator, mask: Known) {
    const { total, ...parts } = SCORES[mask]
    await expect(tileOf(figure, mask)).toBeChecked()
    await expect(verdictOf(figure)).toHaveText(verdict.same)
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(readout(figure, names.score)).toHaveText(`${total}\u00a0${names.points}`)
    for (const rule of RULES) await expect(readout(figure, names[rule])).toHaveText(String(parts[rule]))
  }

  test('draws the same message another way, and marks what it is marked down for', async ({ page }) => {
    const figure = await open(page, 6)
    const code = figure.locator('.stage-layout:visible .stage .dark').first()
    await expectMask(figure, 2)
    await expect(captionOf(figure)).toHaveText(caption.chosen(2))
    expect(await marksOn(figure)).toBe(0)
    // Nothing on the drawing can be dragged, so nothing on it is yellow before the reader has done something.
    await expect(figure.locator('.stage .live')).toHaveCount(0)
    const before = await code.getAttribute('d')

    await tileOf(figure, 7).check()
    await expectMask(figure, 7)
    await expect(captionOf(figure)).toHaveText(caption.other(7, 755, 222, 2))
    await expect(figure.locator('.stage .live')).toHaveCount(1)
    expect(await code.getAttribute('d')).not.toBe(before)
    // The verdict, what has changed and the new sentence. The balance is the same as before.
    const heard = [verdict.same, `${names.score} 755 ${names.points}`, `${names.runs} 297`, `${names.patches} 258`, `${names.lookalikes} 200`]
    await expect(spokenBy(figure)).toHaveText(`${heard.join('. ')}. ${caption.other(7, 755, 222, 2)}`)

    await ruleOf(figure, 'lookalikes').check()
    expect(await marksOn(figure)).toBe(5)
    await expect(captionOf(figure)).toHaveText(caption.lookalikes(5, 200))
    await ruleOf(figure, 'runs').check()
    expect(await marksOn(figure)).toBe(66)
    await expect(captionOf(figure)).toHaveText(caption.runs(66, 297))
    await ruleOf(figure, 'patches').check()
    expect(await marksOn(figure)).toBe(86)
    await expect(captionOf(figure)).toHaveText(caption.patches(86, 258))

    // The marks stay on for the next mask, and the words go back to the mask.
    await tileOf(figure, 4).check()
    await expectMask(figure, 4)
    expect(await marksOn(figure)).toBe(76)
    await expect(captionOf(figure)).toHaveText(caption.other(4, 655, 122, 2))
    await ruleOf(figure, 'none').check()
    expect(await marksOn(figure)).toBe(0)
    await expect(captionOf(figure)).toHaveText(caption.other(4, 655, 122, 2))
  })

  test('says so when a mask has no stripe at all, and when it has one', async ({ page }) => {
    const figure = await open(page, 6)
    await ruleOf(figure, 'lookalikes').check()
    expect(await marksOn(figure)).toBe(1)
    await expect(captionOf(figure)).toHaveText(caption.lookalikes(1, 40))
    await tileOf(figure, 5).check()
    await expectMask(figure, 5)
    expect(await marksOn(figure)).toBe(0)
    await ruleOf(figure, 'runs').check()
    await ruleOf(figure, 'lookalikes').check()
    await expect(captionOf(figure)).toHaveText(caption.noLookalikes)
  })

  test('is worked with Tab and the arrow keys alone', async ({ page }) => {
    const figure = await open(page, 6)
    await figure.getByRole('button', { name: 'Reset' }).focus()
    await page.keyboard.press('Tab')
    await expect(tileOf(figure, 2)).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expectMask(figure, 3)
    for (let press = 0; press < 4; press++) await page.keyboard.press('ArrowRight')
    await expect(tileOf(figure, 7)).toBeFocused()
    await expectMask(figure, 7)
    await page.keyboard.press('Tab')
    await expect(ruleOf(figure, 'none')).toBeFocused()
    for (let press = 0; press < 3; press++) await page.keyboard.press('ArrowRight')
    await expect(ruleOf(figure, 'lookalikes')).toBeChecked()
    expect(await marksOn(figure)).toBe(5)
    await expect(captionOf(figure)).toHaveText(caption.lookalikes(5, 200))
  })

  test('Reset puts everything back and moves the focus to the tile of the encoder’s own mask', async ({ page }) => {
    const figure = await open(page, 6)
    const before = await drawn(figure)
    await tileOf(figure, 7).check()
    await ruleOf(figure, 'lookalikes').check()
    expect(await drawn(figure)).not.toBe(before)
    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(tileOf(figure, 2)).toBeFocused()
    await expect(tileOf(figure, 2)).toBeChecked()
    await expect(ruleOf(figure, 'none')).toBeChecked()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('keeps its height and never scrolls sideways on a phone, whatever is picked', async ({ page }) => {
    const figure = await open(page, 6)
    for (const width of [360, 390, 412, 430]) {
      await page.setViewportSize({ width, height: 740 })
      await expect(figure.locator('.stage-narrow')).toBeVisible()
      const heights = new Set<number>()
      const measure = async () => heights.add(Math.round((await figure.boundingBox())!.height))
      for (const mask of [2, 5, 7] as const) {
        await tileOf(figure, mask).check()
        await measure()
        for (const rule of ['lookalikes', 'runs', 'none'] as const) {
          await ruleOf(figure, rule).check()
          await measure()
        }
      }
      expect([...heights], `${width} px`).toHaveLength(1)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow, `${width} px`).toBeLessThanOrEqual(0)
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the code, the eight tiles with their scores and the caption', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-6')
      // The code, eight patterns and the bar under the chosen one.
      await expect(figure.locator('.stage-layout:visible .stage .dark')).toHaveCount(10)
      await expect(figure.locator('.stage-layout:visible .stage-label', { hasText: '533' })).toBeVisible()
      await expect(captionOf(figure)).toHaveText(caption.chosen(2))
      await expect(figure.locator('.figure-readouts')).toBeVisible()
      for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
      // Each drawing has a group of its own. As one group of sixteen, the browser would clear one of the two.
      await expect(figure.locator('.stage-layout input:checked')).toHaveCount(2)
    })
  })
})


test.describe('figure 7, Cover it with a logo', () => {
  const { title, logo, width: widthName, levels, verdict, readouts, caption, answer } = qrCodeFigure7
  const logoOf = (figure: Locator) => figure.getByRole('slider', { name: logo.name, exact: true })
  const widthOf = (figure: Locator) => figure.getByRole('slider', { name: widthName, exact: true })
  const levelOf = (figure: Locator, level: Level) => figure.getByRole('radio', { name: levels[level], exact: true })
  /** Not the verdict, whose "Cannot be read" would pass for the readout called "Read". */
  const valueOf = (figure: Locator, label: string) => figure.locator('.readout:not(.verdict)').filter({ hasText: label }).locator('output')
  /** Everything the readouts say, in the order they stand in. */
  const says = async (figure: Locator, now: string, found: 'yes' | 'no', read: 'yes' | 'no', repairs: string) => {
    await expect(verdictOf(figure)).toHaveText(now)
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', now === verdict.scans ? 'pass' : 'fault')
    await expect(valueOf(figure, readouts.found)).toHaveText(readouts[found])
    await expect(valueOf(figure, readouts.read)).toHaveText(readouts[read])
    await expect(valueOf(figure, readouts.repairs)).toHaveText(repairs)
  }
  const MIDDLE = [0.5, 0.5] as const
  const CORNER = [0.02, 0.02] as const

  test('grows over the middle until the message is lost, and loses the code in a corner with the message whole', async ({ page }) => {
    const figure = await open(page, 7)
    await expect(figure.getByRole('heading')).toContainText(title)
    const before = await drawn(figure)
    await says(figure, verdict.scans, 'yes', 'yes', '8 of 13')
    await expect(captionOf(figure)).toHaveText(caption.scans(1, 49, '8 bytes', 8, 13))
    /** What is yellow besides the logo itself. */
    const fresh = figure.locator('.stage-layout:visible .stage:not(.stage-old) > .key-plate > g > path.live')
    await expect(fresh).toHaveCount(0)

    await widthOf(figure).fill('34')
    await says(figure, verdict.scans, 'yes', 'yes', '11 of 13')
    // The three boxes that growing it has used up.
    expect((await fresh.getAttribute('d'))!.match(/M/g)).toHaveLength(3)

    await widthOf(figure).fill('40')
    await says(figure, verdict['beyond-repair'], 'yes', 'no', '18 of 13')
    await expect(captionOf(figure)).toHaveText(caption.beyond(1, 18, 13))
    await expect(spokenBy(figure)).toContainText(`${verdict['beyond-repair']}. ${readouts.read} ${readouts.no}`)

    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(logoOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)

    await drag(page, figure, [MIDDLE, CORNER], { release: false })
    await says(figure, verdict['not-found'], 'no', 'yes', '0 of 13')
    await expect(captionOf(figure)).toHaveText(caption.lostSpared)
    await page.mouse.up()
    await expect(spokenBy(figure)).toContainText(`${verdict['not-found']}. ${readouts.found} ${readouts.no}`)

    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(logoOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('is moved, grown and printed at another level with the keyboard alone', async ({ page }) => {
    const figure = await open(page, 7)
    await expect(logoOf(figure)).toHaveAttribute('aria-valuetext', logo.at(15, 15))
    await logoOf(figure).focus()
    await page.keyboard.press('Shift+ArrowUp')
    await expect(logoOf(figure)).toHaveAttribute('aria-valuetext', logo.at(15, 5))
    await says(figure, verdict.scans, 'yes', 'yes', '8 of 13')
    await page.keyboard.press('Shift+ArrowLeft')
    await expect(logoOf(figure)).toHaveAttribute('aria-valuetext', logo.at(5, 5))
    await says(figure, verdict['not-found'], 'no', 'yes', '0 of 13')

    await figure.getByRole('button', { name: 'Reset' }).press('Enter')
    await expect(logoOf(figure)).toBeFocused()
    await widthOf(figure).focus()
    for (let percent = 25; percent <= 34; percent++) await page.keyboard.press('ArrowRight')
    await expect(widthOf(figure)).toHaveValue('34')
    await says(figure, verdict.scans, 'yes', 'yes', '11 of 13')
    await page.keyboard.press('ArrowRight')
    await says(figure, verdict['beyond-repair'], 'yes', 'no', '18 of 13')
  })

  test('means something else at another protection level', async ({ page }) => {
    const figure = await open(page, 7)
    for (const [level, size, repairs, now] of [
      ['L', 29, '9 of 7', 'beyond-repair'],
      ['Q', 33, '5 of 13', 'scans'],
      ['H', 37, '4 of 11', 'scans'],
    ] as const) {
      await levelOf(figure, level).check()
      await says(figure, verdict[now], 'yes', now === 'scans' ? 'yes' : 'no', repairs)
      await expect(captionOf(figure)).toHaveText(caption.level(level, size, answer[now]))
    }
    // The repairs of several blocks get a caption of their own once the logo changes.
    await widthOf(figure).fill('43')
    await expect(captionOf(figure)).toHaveText(caption.scans(4, 225, '', 10, 11))
  })

  test('has a tick beside each corner marker, and a cross beside one it covers, which is hatched where it still shows', async ({ page }) => {
    const figure = await open(page, 7)
    const beside = (kind: 'pass' | 'fault') => figure.locator(`.stage-layout:visible .stage-mark.print.${kind}`)
    const crossedOut = figure.locator('.stage-layout:visible .stage .print path.fault')
    await expect(beside('pass')).toHaveCount(3)
    await drag(page, figure, [MIDDLE, [0.24, 0.3]])
    await expect(verdictOf(figure)).toHaveText(verdict['not-found'])
    await expect(beside('pass')).toHaveCount(2)
    await expect(beside('fault')).toHaveCount(1)
    await expect(crossedOut).toHaveCount(1)
    await expect(figure.locator('.stage-layout:visible .stage pattern')).toHaveCount(1)
    await drag(page, figure, [[0.24, 0.3], CORNER])
    await expect(beside('fault')).toHaveCount(1)
    await expect(crossedOut).toHaveCount(0)
  })

  test('moves nothing under the figure on a phone, and nothing scrolls sideways', async ({ page }) => {
    const figure = await open(page, 7)
    for (const width of [360, 412, 430, 480]) {
      await page.setViewportSize({ width, height: 740 })
      const heights = new Set<number>()
      const measure = async () => heights.add(Math.round((await figure.boundingBox())!.height))
      for (const level of ['L', 'Q', 'H', 'M'] as const) {
        await levelOf(figure, level).check()
        await expect(captionOf(figure)).toContainText(`level ${level}`)
        await measure()
      }
      await widthOf(figure).fill('60')
      await expect(verdictOf(figure)).toHaveText(verdict['beyond-repair'])
      await measure()
      await drag(page, figure, [MIDDLE, CORNER])
      await expect(verdictOf(figure)).toHaveText(verdict.neither)
      await measure()
      // Shrunk where it is, and then half over the marker, which has the longest caption.
      await widthOf(figure).fill('24')
      await drag(page, figure, [[0.343, 0.343], [0.24, 0.3]])
      await expect(captionOf(figure)).toHaveText(caption.lost)
      await measure()
      expect([...heights], `${width} px`).toHaveLength(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
      await figure.getByRole('button', { name: 'Reset' }).click()
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the covered code, its words and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-7')
      await expect(figure.locator('.stage-layout:visible svg.stage .print path.live')).toHaveCount(1)
      await says(figure, verdict.scans, 'yes', 'yes', '8 of 13')
      await expect(captionOf(figure)).toHaveText(caption.scans(1, 49, '8 bytes', 8, 13))
      for (const control of await figure.locator('button, input, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})
