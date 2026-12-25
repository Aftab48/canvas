import type { Locator, Page } from '@playwright/test'
import { contentsRows } from '@/content'
import { codeAt } from '@/content/qr-code/figures/address'
import type { Level } from '@/lib/qr'
import { qrCodeFigure0, qrCodeFigure1 } from '@/strings/en'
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
    for (const width of [360, 412, 430]) {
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

for (const [n, path] of [
  [0, '/'],
  [1, ESSAY],
] as const) {
  test(`nothing on ${path} scrolls sideways at 360 px, whatever happens to the code`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    const figure = await open(page, n)
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(await overflow()).toBeLessThanOrEqual(0)
    const { height } = (await figure.boundingBox())!
    await drag(page, figure, [COIN, FIRST, SECOND])
    expect(await overflow()).toBeLessThanOrEqual(0)
    // And nothing under the figure has moved.
    expect((await figure.boundingBox())!.height).toBe(height)
  })

  test(`the figure on ${path} wakes up in the drawing the server sent, and shifts nothing`, async ({ page }) => {
    let release = () => {}
    const released = new Promise<void>((resolve) => (release = resolve))
    await page.route('**/*.js', async (route) => {
      await released
      await route.continue()
    })
    await page.goto(path)
    await page.evaluate(async (slot) => {
      await document.fonts.ready
      for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame)
      const state = window as unknown as { shift: number; kept: Element[] }
      state.shift = 0
      const layout = [...document.querySelectorAll(`${slot} .stage-layout`)].find((one) => one.checkVisibility())!
      state.kept = [...layout.querySelectorAll('svg.stage, .dark, .live, .handle, .line-past')]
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

  for (const [path, root, words] of [
    ['/', '#opening', qrCodeFigure0.line.scans],
    [ESSAY, '#figure-1', qrCodeFigure1.caption.scans(28, 134)],
  ] as const)
    test(`${path} shows the scratched code, its words and no control that would do nothing`, async ({ page }) => {
      await page.goto(path)
      const figure = page.locator(root)
      await expect(figure.locator('.stage-layout:visible svg.stage .dark')).toHaveCount(1)
      await expect(figure.locator('.stage-layout:visible .handle-look')).toBeVisible()
      await expect(captionOf(figure)).toHaveText(words)
      await expect(figure.locator('.figure-readouts')).toBeVisible()
      for (const control of await figure.locator('button, input, [role=slider], .handle-catch').all()) await expect(control).toBeHidden()
    })
})

// Here and not at the top, so that figures written at the same time never touch the same line.
import { qrCodeFigure6 } from '@/strings/en'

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
    ((await figure.locator('.stage-layout:visible .stage .line-live').getAttribute('d')) ?? '').split('M').length - 1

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
    await expect(captionOf(figure)).toHaveText(caption.chosen(2, 533))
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
      await expect(captionOf(figure)).toHaveText(caption.chosen(2, 533))
      await expect(figure.locator('.figure-readouts')).toBeVisible()
      for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
      // Each drawing has a group of its own. As one group of sixteen, the browser would clear one of the two.
      await expect(figure.locator('.stage-layout input:checked')).toHaveCount(2)
    })
  })
})
