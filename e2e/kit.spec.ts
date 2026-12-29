import type { Locator, Page } from '@playwright/test'
import { builtEssays } from '@/content'
import { kit, kitPage } from '@/strings/en'
import { expect, test } from './test'

/** Every part of the kit, as small figures on one page. Each one is also alone at /lab/figure/kit/<n>. */
const KIT = '/lab/kit'
const FIGURES = [1, 2, 3, 4, 9, 5, 10, 6, 8, 7]
const THEMES = ['paper', 'blueprint'] as const

const isWide = (page: Page) => page.viewportSize()!.width >= 700

/** Opens one figure alone and waits until React runs it. */
async function open(page: Page, n: number) {
  await page.goto(`/lab/figure/kit/${n}`, { waitUntil: 'networkidle' })
  await expect(page.locator(`[data-figure="kit/${n}"]`)).toHaveAttribute('data-live', 'true')
  return page.locator('.figure')
}

/** Wakes every figure on the demo page by passing it, and goes back to the top. */
async function wakeAll(page: Page) {
  await page.goto(KIT, { waitUntil: 'networkidle' })
  for (const n of FIGURES) {
    const slot = page.locator(`[data-figure="kit/${n}"]`)
    await slot.scrollIntoViewIfNeeded()
    await expect(slot).toHaveAttribute('data-live', 'true')
  }
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
}

const handle = (page: Page, name: string) => page.getByRole('slider', { name, exact: true })

/** Where a handle stands, in drawing units. */
const placeOf = (grip: Locator) =>
  grip.evaluate((element) => {
    const { style } = element.parentElement!
    return { x: Number(style.getPropertyValue('--x')), y: Number(style.getPropertyValue('--y')) }
  })

/** The point that something on the stage stands at, in pixels of the window. */
const pointOf = (mark: Locator) =>
  mark.evaluate((element) => {
    const { left, top, width, height } = element.closest('.stage-layout')!.getBoundingClientRect()
    const style = getComputedStyle(element)
    const number = (name: string) => Number(style.getPropertyValue(name))
    const scale = width / number('--stage-width')
    return { x: left + number('--x') * scale, y: top + height / 2 + (number('--y') - number('--stage-height') / 2) * scale }
  })

const middleOf = async (target: Locator) => {
  const { x, y, width, height } = (await target.boundingBox())!
  return { x: x + width / 2, y: y + height / 2 }
}

/** Moves the mouse in small steps, as a hand does. */
async function drag(page: Page, from: { x: number; y: number }, by: { x: number; y: number }, { release = true } = {}) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 6 })
  if (release) await page.mouse.up()
}

const setTheme = (page: Page, theme: string) => page.evaluate((name) => (document.documentElement.dataset.theme = name), theme)

/** The bright marks along one row of a control's picture: how many there are, and how much of the row they take. */
async function brightAcross(control: Locator, height: number) {
  const picture = (await control.screenshot()).toString('base64')
  return control.evaluate(
    async (_, [data, share]) => {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))]))
      const drawing = new OffscreenCanvas(bitmap.width, 1).getContext('2d')!
      drawing.drawImage(bitmap, 0, -Math.floor(bitmap.height * share))
      const { data: bytes } = drawing.getImageData(0, 0, bitmap.width, 1)
      const row = Array.from({ length: bitmap.width }, (_, i) => bytes[i * 4]! > 127)
      return { marks: row.filter((isBright, i) => isBright && !row[i - 1]).length, share: row.filter(Boolean).length / row.length }
    },
    [picture, height] as const,
  )
}

/** The figure as it is drawn, without what it has read out. */
const drawn = (figure: Locator) =>
  figure.evaluate((element) => {
    const copy = element.cloneNode(true) as Element
    copy.querySelector('[role=status]')!.textContent = ''
    // A browser writes a style it has changed with spaces, and one it was given without them.
    return copy.innerHTML.replace(/style="[^"]*"/g, (style) => style.replace(/\s/g, '').replace(';"', '"'))
  })

test.describe('a handle that moves freely', () => {
  test('goes one unit on an arrow, ten on Shift, and stops at its bounds', async ({ page }) => {
    await open(page, 1)
    const unit = isWide(page) ? 24 : 16
    const pin = handle(page, 'Pin')
    const start = await placeOf(pin)
    await pin.focus()
    await page.keyboard.press('ArrowRight')
    expect(await placeOf(pin)).toEqual({ x: start.x + unit, y: start.y })
    await page.keyboard.press('ArrowDown')
    expect(await placeOf(pin)).toEqual({ x: start.x + unit, y: start.y + unit })
    await page.keyboard.press('Shift+ArrowRight')
    expect(await placeOf(pin)).toEqual({ x: start.x + 11 * unit, y: start.y + unit })
    await expect(pin).toHaveAttribute('aria-valuetext', 'column 15, row 4')
    await page.keyboard.press('Shift+ArrowRight')
    // Four squares are left to the edge of the sheet, not ten.
    expect(await placeOf(pin)).toEqual({ x: start.x + 15 * unit, y: start.y + unit })
    await page.keyboard.press('ArrowRight')
    expect(await placeOf(pin)).toEqual({ x: start.x + 15 * unit, y: start.y + unit })
  })

  test('follows a drag in the same frame, stays in its bounds, and leaves an outline at home', async ({ page }) => {
    const figure = await open(page, 1)
    const pin = handle(page, 'Pin')
    const outlines = figure.locator('.stage-mark .line-past')
    await expect(outlines).toHaveCount(0)
    // By the time an event reaches the window, the page has to show what it did.
    await page.evaluate(() => {
      const seen = ((window as unknown as { seen: string[] }).seen = [])
      addEventListener('pointermove', () => {
        const place = document.querySelector<HTMLElement>('.handle[aria-label=Pin]')!.parentElement!
        ;(seen as string[]).push(place.style.getPropertyValue('--x'))
      })
    })
    const from = await middleOf(pin)
    const scale = await figure.locator('.stage-layout').evaluate((box) => box.clientWidth / (box.clientWidth < 700 && innerWidth < 700 ? 360 : 880))
    const start = await placeOf(pin)
    await drag(page, from, { x: 60, y: 30 }, { release: false })
    const { x, y } = await placeOf(pin)
    expect(x).toBeCloseTo(start.x + 60 / scale, 0)
    expect(y).toBeCloseTo(start.y + 30 / scale, 0)
    const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
    expect(Number(seen.at(-1))).toBe(x)
    expect(new Set(seen).size).toBeGreaterThan(3)
    await expect(outlines).toHaveCount(1)
    // The pointer stays with the handle outside the stage.
    await page.mouse.move(from.x, 1, { steps: 4 })
    expect((await placeOf(pin)).y).toBe(isWide(page) ? 32 : 50)
    await page.mouse.up()
    await page.mouse.move(from.x, from.y)
    expect((await placeOf(pin)).y).toBe(isWide(page) ? 32 : 50)
  })

  test('a mouse that drags selects no words, and words that are selected already stay out of the next drag', async ({ page }) => {
    const figure = await open(page, 1)
    const pin = handle(page, 'Pin')
    const selected = () => page.evaluate(() => getSelection()!.toString())
    await drag(page, await middleOf(pin), { x: 60, y: 30 })
    expect(await selected()).toBe('')
    await expect(pin).toBeFocused()
    await page.evaluate(() => getSelection()!.selectAllChildren(document.body))
    // Safari would take hold of the selection here and never say that the button went up.
    const start = await placeOf(pin)
    await drag(page, await middleOf(pin), { x: -30, y: 10 })
    await expect(figure.locator('[data-held]')).toHaveCount(0)
    const there = await placeOf(pin)
    expect(there).not.toEqual(start)
    await page.mouse.move(5, 5, { steps: 3 })
    expect(await placeOf(pin)).toEqual(there)
  })

  test('lets go when the release of a drag got lost', async ({ page }) => {
    await open(page, 1)
    const pin = handle(page, 'Pin')
    await pin.evaluate((element) => element.addEventListener('pointerdown', (event) => (element.dataset.pointer = String((event as PointerEvent).pointerId))))
    await drag(page, await middleOf(pin), { x: 20, y: 10 }, { release: false })
    const there = await placeOf(pin)
    // The mouse comes back over it with no button down, and the page was never told.
    await pin.evaluate((element) => {
      const { x, y } = element.getBoundingClientRect()
      const move = { pointerId: Number(element.dataset.pointer), clientX: x + 90, clientY: y + 60, buttons: 0, bubbles: true }
      element.dispatchEvent(new PointerEvent('pointermove', move))
      element.dispatchEvent(new PointerEvent('pointermove', { ...move, buttons: 1 }))
    })
    expect(await placeOf(pin)).toEqual(there)
    await page.mouse.up()
  })

  test('can keep to a grid', async ({ page }) => {
    await open(page, 1)
    const tile = handle(page, 'Tile')
    const unit = isWide(page) ? 24 : 16
    const start = await placeOf(tile)
    await drag(page, await middleOf(tile), { x: unit * 1.7, y: -unit * 0.4 })
    const { x, y } = await placeOf(tile)
    expect((x - start.x) % unit).toBe(0)
    expect(x).toBeGreaterThan(start.x)
    expect(y).toBe(start.y)
    await tile.press('ArrowUp')
    expect(await placeOf(tile)).toEqual({ x, y: start.y - unit })
  })
})

test('a handle on a line keeps to its axis and knows Home and End', async ({ page }) => {
  await open(page, 2)
  const time = handle(page, 'Time of day')
  const start = await placeOf(time)
  await time.focus()
  await page.keyboard.press('ArrowRight')
  await expect(time).toHaveAttribute('aria-valuetext', '09:10')
  await page.keyboard.press('ArrowUp')
  await expect(time).toHaveAttribute('aria-valuetext', '09:20')
  await page.keyboard.press('Shift+ArrowLeft')
  await expect(time).toHaveAttribute('aria-valuetext', '07:40')
  await page.keyboard.press('End')
  await expect(time).toHaveAttribute('aria-valuetext', '00:00')
  expect(Number(await time.getAttribute('aria-valuenow'))).toBe(Number(await time.getAttribute('aria-valuemax')))
  await page.keyboard.press('Home')
  expect(Number(await time.getAttribute('aria-valuenow'))).toBe(Number(await time.getAttribute('aria-valuemin')))
  await drag(page, await middleOf(time), { x: 80, y: 60 })
  const end = await placeOf(time)
  expect(end.y).toBe(start.y)
  expect(end.x).toBeGreaterThan(Number(await time.getAttribute('aria-valuemin')) + 40)
})

test('a handle can hang beside its point, with a touch area and a key of its own', async ({ page }) => {
  const figure = await open(page, 7)
  const mark = handle(page, 'Mark')
  const { x: left, width } = (await figure.locator('.stage-layout').boundingBox())!
  const place = await placeOf(mark)
  const point = left + (place.x / (isWide(page) ? 620 : 360)) * width
  const box = (await mark.boundingBox())!
  expect([Math.round(box.width), Math.round(box.height)]).toEqual([60, 44])
  expect(box.x + box.width / 2).toBeCloseTo(point + 30, 0)
  // The ring goes round the disc, which is 36 px from the point, and not round the touch area.
  const ring = await mark.evaluate((element) => {
    const { inlineSize, insetInlineStart } = getComputedStyle(element, '::before')
    return { size: inlineSize, middle: parseFloat(insetInlineStart) }
  })
  expect(ring).toEqual({ size: '24px', middle: 36 })
  // So does the kit's own disc, which takes its place from the same prop.
  const disc = figure.locator('.handle-place').filter({ has: mark }).locator('circle').first()
  expect((await middleOf(disc)).x).toBeCloseTo(point + 36, 0)
  await drag(page, await middleOf(mark), { x: 20, y: 30 })
  await expect.poll(async () => (await placeOf(mark)).x).toBe(place.x)
  expect((await placeOf(mark)).y).toBeGreaterThan(place.y + 20)
  await mark.press('m')
  await expect(mark).toHaveAttribute('aria-valuetext', '50%')
  await mark.press('ArrowUp')
  await expect(mark).toHaveAttribute('aria-valuetext', '51%')
})

test('the number a screen reader gets goes up with the value on a line that climbs the page', async ({ page }) => {
  await open(page, 7)
  const mercury = handle(page, 'Mercury')
  const number = async (name: string) => Number(await mercury.getAttribute(name))
  const before = await number('aria-valuenow')
  await mercury.press('ArrowUp')
  expect(await number('aria-valuenow')).toBeGreaterThan(before)
  await mercury.press('Home')
  expect(await number('aria-valuenow')).toBe(await number('aria-valuemin'))
  await mercury.press('End')
  expect(await number('aria-valuenow')).toBe(await number('aria-valuemax'))
})

test.describe('a handle with stops', () => {
  test('goes through them with the keys', async ({ page }) => {
    await open(page, 2)
    const ladder = handle(page, 'Ladder')
    const at = (n: number) => expect(ladder).toHaveAttribute('aria-valuetext', `Lamp ${n} of 5`)
    await ladder.focus()
    for (const [key, lamp] of [
      ['ArrowRight', 3],
      ['ArrowDown', 4],
      ['ArrowLeft', 3],
      ['Home', 1],
      ['ArrowUp', 1],
      ['End', 5],
      ['Shift+ArrowLeft', 1],
      ['Shift+ArrowRight', 5],
    ] as const) {
      await page.keyboard.press(key)
      await at(lamp)
    }
  })

  test('follows the finger between them, reports the nearest at once, and settles when let go', async ({ page }) => {
    const figure = await open(page, 2)
    const ladder = handle(page, 'Ladder')
    const lamps = isWide(page) ? [100, 270, 440, 610, 780] : [40, 110, 180, 250, 320]
    const start = await placeOf(ladder)
    const width = (await figure.locator('.stage-layout').boundingBox())!.width
    const px = width / (isWide(page) ? 880 : 360)
    await drag(page, await middleOf(ladder), { x: (lamps[3]! - lamps[1]!) * px + 9, y: -20 }, { release: false })
    await expect(ladder).toHaveAttribute('aria-valuetext', 'Lamp 4 of 5')
    expect((await placeOf(ladder)).y).toBeLessThan(start.y - 10)
    await page.mouse.up()
    await expect.poll(() => placeOf(ladder)).toEqual({ x: lamps[3], y: start.y })
  })

  test('comes to a tap on the drawing, at the place in the drawing that was tapped', async ({ page }) => {
    const figure = await open(page, 2)
    const { x, y, width, height } = (await figure.locator('.stage-layout').boundingBox())!
    const lamp = isWide(page) ? 610 / 880 : 250 / 360
    await page.mouse.click(x + width * lamp + 6, y + height * 0.6)
    await expect(handle(page, 'Ladder')).toHaveAttribute('aria-valuetext', 'Lamp 4 of 5')
  })
})

test.describe('an area that catches a handle', () => {
  test('brings it to a press of the mouse and starts the drag', async ({ page }) => {
    const figure = await open(page, 3)
    const eraser = handle(page, 'Eraser')
    const box = (await figure.locator('.handle-catch').boundingBox())!
    const square = box.width / 17
    // Along the row that holds the key's shaft.
    await drag(page, { x: box.x + 7.5 * square, y: box.y + 7.5 * square }, { x: 5 * square, y: 0 })
    await expect(figure.locator('output')).not.toHaveText('24 of 24')
    await expect(eraser).toHaveAttribute('aria-valuetext', 'Column 9, row 4')
    await expect(eraser).toBeFocused()
  })
})

test.describe('by touch', () => {
  /** A finger, through the browser's own input. Only Chromium gives a test one that can move. */
  const swipe = async (page: Page, from: { x: number; y: number }, by: { x: number; y: number }) => {
    const client = await page.context().newCDPSession(page)
    const point = (share: number) => [{ x: from.x + by.x * share, y: from.y + by.y * share }]
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0) })
    for (let i = 1; i <= 8; i++) await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(i / 8) })
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await client.detach()
  }
  const scrolled = (page: Page) => page.evaluate(() => scrollY)

  test('only a handle keeps a finger from scrolling the page', async ({ page }) => {
    await wakeAll(page)
    const kept = await page.evaluate(() =>
      [...document.querySelectorAll('main *')].filter((element) => {
        const { touchAction } = getComputedStyle(element)
        return touchAction !== 'auto' && touchAction !== 'manipulation'
      }).map((element) => `${element.className}: ${getComputedStyle(element).touchAction}`),
    )
    expect(new Set(kept)).toEqual(new Set(['handle needs-js: none', 'stage-area handle-catch needs-js: pan-y pinch-zoom']))
  })

  test('a finger drags a handle, and an upward swipe that starts beside it scrolls', async ({ page }, { project }) => {
    test.skip(project.name !== 'pixel', 'needs a browser whose touches a test can move')
    await page.goto(KIT, { waitUntil: 'networkidle' })
    const slot = page.locator('[data-figure="kit/1"]')
    await expect(slot).toHaveAttribute('data-live', 'true')
    await slot.locator('.figure-stage').evaluate((stage) => stage.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const pin = handle(page, 'Pin')
    const before = { place: await placeOf(pin), y: await scrolled(page) }
    await swipe(page, await middleOf(pin), { x: 40, y: 70 })
    const { x, y } = await placeOf(pin)
    expect(Math.round(x - before.place.x)).toBe(40)
    expect(Math.round(y - before.place.y)).toBe(70)
    expect(await scrolled(page)).toBe(before.y)

    const stage = (await slot.locator('.figure-stage').boundingBox())!
    await swipe(page, { x: stage.x + 200, y: stage.y + stage.height - 30 }, { x: 0, y: -160 })
    await expect.poll(() => scrolled(page)).toBeGreaterThan(before.y + 60)
    expect(await placeOf(pin)).toEqual({ x, y })
  })

  test('a finger drags a handle while another one rests on the page', async ({ page }, { project }) => {
    test.skip(project.name !== 'pixel', 'needs a browser whose touches a test can move')
    await open(page, 1)
    const pin = handle(page, 'Pin')
    const start = await placeOf(pin)
    const { x, y } = await middleOf(pin)
    const client = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...touchPoints: { x: number; y: number; id: number }[]) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints })
    const thumb = { x: 340, y: 700, id: 0 }
    await touch('touchStart', thumb)
    await touch('touchStart', thumb, { x, y, id: 1 })
    for (let i = 1; i <= 5; i++) await touch('touchMove', thumb, { x: x + i * 8, y, id: 1 })
    await expect.poll(async () => (await placeOf(pin)).x).toBe(start.x + 40)
    await touch('touchEnd')
  })

  test('a swipe that starts on a slider scrolls and leaves its value alone', async ({ page }, { project }) => {
    test.skip(project.name !== 'pixel', 'needs a browser whose touches a test can move')
    await page.goto(KIT, { waitUntil: 'networkidle' })
    const slot = page.locator('[data-figure="kit/5"]')
    await slot.scrollIntoViewIfNeeded()
    await expect(slot).toHaveAttribute('data-live', 'true')
    const slider = page.getByRole('slider', { name: 'Time on the ring' })
    await slider.evaluate((input) => input.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const y = await scrolled(page)
    const box = (await slider.boundingBox())!
    await swipe(page, { x: box.x + box.width * 0.8, y: box.y + box.height / 2 }, { x: 0, y: -150 })
    await expect.poll(() => scrolled(page)).toBeGreaterThan(y + 60)
    await expect(slider).toHaveValue('4')
  })

  test('a sideways rub on the print moves the eraser, and an upward swipe there scrolls', async ({ page }, { project }) => {
    test.skip(project.name !== 'pixel', 'needs a browser whose touches a test can move')
    await page.goto(KIT, { waitUntil: 'networkidle' })
    const slot = page.locator('[data-figure="kit/3"]')
    await slot.scrollIntoViewIfNeeded()
    await expect(slot).toHaveAttribute('data-live', 'true')
    await slot.locator('.figure-stage').evaluate((stage) => stage.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const eraser = handle(page, 'Eraser')
    const start = await placeOf(eraser)
    const plate = (await slot.locator('.handle-catch').boundingBox())!
    const y = await scrolled(page)
    await swipe(page, { x: plate.x + 60, y: plate.y + 170 }, { x: 0, y: -120 })
    await expect.poll(() => scrolled(page)).toBeGreaterThan(y + 40)
    expect(await placeOf(eraser)).toEqual(start)
    await expect(slot.locator('output')).toHaveText('24 of 24')

    // The page may still be coasting.
    await page.waitForTimeout(800)
    await slot.locator('.figure-stage').evaluate((stage) => stage.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const again = (await slot.locator('.handle-catch').boundingBox())!
    const still = await scrolled(page)
    await swipe(page, { x: again.x + 70, y: again.y + again.height * 0.44 }, { x: 120, y: 4 })
    await expect(slot.locator('output')).not.toHaveText('24 of 24')
    expect(await placeOf(eraser)).not.toEqual(start)
    expect(await scrolled(page)).toBe(still)
  })
})

test.describe('the controls', () => {
  test('a slider takes the range keys, and a snap point holds a pointer but no key', async ({ page }) => {
    const figure = await open(page, 5)
    const time = page.getByRole('slider', { name: 'Time on the ring' })
    await time.focus()
    await page.keyboard.press('ArrowRight')
    await expect(time).toHaveValue('5')
    await expect(time).toHaveAttribute('aria-valuetext', '5 minutes')
    await expect(figure.locator('.slider-value').first()).toHaveText('5 min')
    await page.keyboard.press('End')
    await expect(time).toHaveValue('12')
    await page.keyboard.press('Home')
    await expect(time).toHaveValue('0')

    const start = page.getByRole('slider', { name: 'Put on at' })
    const { x, y, width, height } = (await start.boundingBox())!
    // 10:00 is in the middle of 08:00 to 12:00. Three px beside it is about two minutes off.
    await page.mouse.click(x + width / 2 + 3, y + height / 2)
    await expect(start).toHaveValue('600')
    await start.press('ArrowRight')
    await expect(start).toHaveValue('601')
  })

  test('a choice is one stop for Tab, and the arrows pass over what is not available', async ({ page }) => {
    await open(page, 5)
    const cups = page.getByRole('group', { name: 'Cups' })
    await cups.getByRole('radio', { name: 'Two' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(cups.getByRole('radio', { name: 'Three' })).toBeDisabled()
    await expect(cups.getByRole('radio', { name: 'A full pot' })).toBeChecked()
    await page.keyboard.press('ArrowDown')
    await expect(cups.getByRole('radio', { name: 'Five' })).toBeChecked()
    await page.keyboard.press('ArrowLeft')
    await expect(cups.getByRole('radio', { name: 'A full pot' })).toBeChecked()
    await page.keyboard.press('Tab')
    await expect(cups.locator(':focus')).toHaveCount(0)
  })

  test('a choice can start with nothing chosen, and its options can have longer names than they show', async ({ page }) => {
    await open(page, 5)
    const off = page.getByRole('radio', { name: 'Lid off' })
    await expect(off).not.toBeChecked()
    const height = async () => (await page.locator('.choice').filter({ has: off }).boundingBox())!.height
    const before = await height()
    expect(before, 'two lines of help should have their room').toBeGreaterThan(20 + 4 + 44 + 4 + 31)
    await page.locator('.choice-row label').filter({ has: off }).click()
    await expect(off).toBeChecked()
    await expect(page.getByRole('group', { name: 'Lid off' })).toHaveAccessibleDescription('Heat goes up with the steam')
    expect(await height()).toBe(before)
  })

  test('an option of two lines stands clear of the bar along its foot, and one of a single line is as tall as ever', async ({ page }) => {
    const figure = await open(page, 5)
    /** From the foot of the words to the foot of the option, which holds a line of 1 px and the bar of 3. */
    const option = (name: string) =>
      figure.getByRole('radio', { name, exact: true }).evaluate((input) => {
        const span = input.nextElementSibling!
        const words = document.createRange()
        words.selectNodeContents(span)
        const [text, box] = [words.getBoundingClientRect(), span.getBoundingClientRect()]
        return { lines: words.getClientRects().length, room: box.bottom - text.bottom, height: box.height }
      })
    expect((await option('High')).height).toBeCloseTo(44, 0)
    await page.setViewportSize({ width: 360, height: 740 })
    const pot = await option('A full pot')
    expect(pot.lines).toBe(2)
    expect(pot.room).toBeGreaterThanOrEqual(4.9)
  })

  test('a choice can have a longer name for a screen reader than the one it prints', async ({ page }) => {
    const figure = await open(page, 5)
    const heat = figure.getByRole('group', { name: 'Heat under the kettle', exact: true })
    await expect(heat.locator('legend')).toHaveText('Heat')
    await heat.getByRole('radio', { name: 'High' }).check()
    await expect(figure.locator('.verdict')).toHaveText('Boiling')
  })

  test('two choices can share a row', async ({ page }) => {
    const figure = await open(page, 5)
    const [heat, lid] = await Promise.all((await figure.locator('.control-pair .choice').all()).map((choice) => choice.boundingBox()))
    expect(lid!.y).toBeCloseTo(heat!.y, 0)
    expect(lid!.x).toBeGreaterThanOrEqual(heat!.x + heat!.width + 15)
  })

  test('Space turns a switch', async ({ page }) => {
    const figure = await open(page, 5)
    const whistle = page.getByRole('switch', { name: 'Whistle on the spout' })
    await expect(whistle).toBeChecked()
    await whistle.focus()
    await page.keyboard.press('Space')
    await expect(whistle).not.toBeChecked()
    await expect(figure.locator('.readout', { hasText: 'Whistle' }).locator('output')).toHaveText('no')
    // The key line goes invisible with its part and keeps its room.
    const line = figure.locator('.figure-key li')
    await expect(line).toBeHidden()
    expect((await line.boundingBox())!.height).toBeGreaterThan(10)
  })

  test('a text field has a limit, and its error is tied to it', async ({ page }) => {
    await open(page, 5)
    const field = page.getByRole('textbox', { name: 'Name on the cup' })
    await expect(field).toHaveAccessibleDescription('Up to 12 letters')
    const height = async () => (await page.locator('.field').boundingBox())!.height
    const before = await height()
    await field.fill('')
    await expect(field).toHaveAccessibleDescription('The cup needs a name, or somebody else will pick it up and drink from it')
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(await height(), 'an error of two lines should move nothing').toBe(before)
    await field.pressSequentially('Coffee for four people')
    await expect(field).toHaveValue('Coffee for f')
    expect(await field.evaluate((input) => parseFloat(getComputedStyle(input).fontSize))).toBeGreaterThanOrEqual(16)
  })

  test('a field leaves a word alone while a keyboard composes it, and the figure still draws every letter', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'needs a browser whose keyboard a test can make compose')
    const figure = await open(page, 5)
    const field = page.getByRole('textbox', { name: 'Name on the cup' })
    const drawn = figure.locator('.stage-label').first()
    await field.fill('')
    const client = await page.context().newCDPSession(page)
    // The figure takes letters only, so the 2 is the keyboard's until the word is done.
    for (const [text, clean] of [['C', 'C'], ['Co', 'Co'], ['Co2', 'Co'], ['Co2a', 'Coa']] as const) {
      await client.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
      await expect(field).toHaveValue(text)
      await expect(drawn).toHaveText(clean)
    }
    await client.send('Input.insertText', { text: 'Co2a' })
    await expect(field).toHaveValue('Coa')
    await field.pressSequentially('3l')
    await expect(field).toHaveValue('Coal')
    await expect(drawn).toHaveText('Coal')
  })

  test('a field keeps the caret where the reader is typing when the figure cleans the text', async ({ page }) => {
    await open(page, 5)
    const field = page.getByRole('textbox', { name: 'Name on the cup' })
    await field.fill('Tea')
    const caret = () => field.evaluate((input: HTMLInputElement) => input.selectionStart)
    const put = (at: number) =>
      field.evaluate((input: HTMLInputElement, place) => {
        input.focus()
        input.setSelectionRange(place, place)
      }, at)
    await put(1)
    // The figure takes letters only. The 2 never arrives, and the caret must not go to the end on its account.
    await page.keyboard.type('2')
    await expect(field).toHaveValue('Tea')
    expect(await caret()).toBe(1)
    await page.keyboard.type('x')
    await expect(field).toHaveValue('Txea')
    expect(await caret()).toBe(2)
    // Several characters at once, some of them dropped, as a paste or a phone's suggestion brings them.
    await put(4)
    await page.keyboard.insertText(' 4 u')
    await expect(field).toHaveValue('Txea  u')
    expect(await caret()).toBe(7)
    await put(2)
    await page.keyboard.insertText('9y9')
    await expect(field).toHaveValue('Txyea  u')
    expect(await caret()).toBe(3)
  })

  test('a button is as wide as its words, and two of them share a row', async ({ page }) => {
    let figure = await open(page, 1)
    const swap = (await figure.getByRole('button', { name: 'Swap them' }).boundingBox())!
    expect(swap.width).toBeLessThan(130)
    expect(swap.height).toBeCloseTo(44, 0)
    figure = await open(page, 5)
    const [lift, pour] = await Promise.all(['Lift the kettle', 'Pour'].map((name) => figure.getByRole('button', { name }).boundingBox()))
    expect(pour!.y).toBe(lift!.y)
    expect(pour!.x).toBeCloseTo(lift!.x + lift!.width + 8, 0)
  })

  test('the controls stay together at the top beside readouts that are taller', async ({ page }) => {
    const figure = await open(page, 4)
    await page.setViewportSize({ width: 1280, height: 800 })
    const controls = figure.locator('.figure-controls')
    const places = () => controls.evaluate((group) => [...group.children].map((control) => control.getBoundingClientRect().top - group.getBoundingClientRect().top))
    const before = await places()
    expect(before).toHaveLength(3)
    await figure.locator('.figure-readouts').evaluate((readouts) => (readouts.style.minHeight = '400px'))
    expect((await controls.boundingBox())!.height).toBeCloseTo(400, 0)
    expect(await places()).toEqual(before)
  })

  test('four sliders can stand two by two at every width', async ({ page }) => {
    const figure = await open(page, 10)
    const [a, b, c, d] = (await Promise.all((await figure.locator('.slider').all()).map((slider) => slider.boundingBox()))) as { x: number; y: number }[]
    expect([b!.y, d!.y, c!.x, d!.x]).toEqual([a!.y, c!.y, a!.x, b!.x])
    expect(c!.y).toBeGreaterThan(a!.y + 60)
  })

  test('a button laid over the drawing never hides it, and the last change stands on a yellow plate', async ({ page }) => {
    const figure = await open(page, 10)
    await expect(figure.locator('.label-live')).toHaveCount(0)
    const glass = figure.getByRole('button', { name: 'Fill glass C' })
    const { x, y } = await middleOf(glass)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.waitForTimeout(200)
    await expect(glass).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await page.mouse.up()
    await expect(figure.locator('.label-live')).toHaveText('100%')
    await expect(page.getByRole('slider', { name: 'Glass C' })).toHaveValue('100')
    await glass.evaluate((button: HTMLButtonElement) => (button.disabled = true))
    await expect(glass).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  })

  test('the ring of a button laid over the drawing can lie closer, for one at the side of the stage', async ({ page }) => {
    const figure = await open(page, 10)
    const glass = figure.getByRole('button', { name: 'Fill glass C' })
    const ring = () =>
      glass.evaluate((button) => {
        const { outlineStyle, outlineWidth, outlineOffset, boxShadow } = getComputedStyle(button)
        return { outlineStyle, outlineWidth, outlineOffset, ink: Math.max(...[...boxShadow.matchAll(/([\d.]+)px/g)].map(([, px]) => Number(px))) }
      })
    await glass.focus()
    await page.keyboard.press('Shift')
    expect(await ring()).toEqual({ outlineStyle: 'solid', outlineWidth: '3px', outlineOffset: '2px', ink: 6.5 })
    await glass.evaluate((button) => button.classList.add('ring-close'))
    expect(await ring()).toEqual({ outlineStyle: 'solid', outlineWidth: '3px', outlineOffset: '0px', ink: 4.5 })
  })

  test('a part that is a button is outlined under a mouse, yellow while it is pressed, and has the focus ring round it', async ({ page }) => {
    const figure = await open(page, 10)
    // The blueprint's own ink is pale, so that a name which turns dark must have taken the ink for yellow.
    await page.evaluate(() => (document.documentElement.dataset.theme = 'blueprint'))
    const glass = figure.getByRole('button', { name: 'Fill glass C' })
    await glass.evaluate((button) => {
      button.classList.add('part-button')
      button.innerHTML = '<svg class="mark" viewBox="-20 -30 40 60" width="40" height="60"><path d="M-20 -30H20V30H-20Z"/></svg>'
    })
    const part = glass.locator('.mark')
    const expectPart = async (line: string, yellow: string) => {
      await expect(part).toHaveCSS('stroke-opacity', line)
      await expect(part).toHaveCSS('fill-opacity', yellow)
    }
    const name = figure.locator('.stage-spot:has(.part-button) + .stage-label')
    const pale = await name.evaluate((label) => getComputedStyle(label).color)
    await expectPart('0', '0')

    // Before the mouse is used, because after that an engine may show no ring for a focus set by a script.
    await glass.focus()
    await page.keyboard.press('Shift')
    await expect(part).toHaveCSS('outline-style', 'solid')
    await expect(glass).toHaveCSS('outline-style', 'none')
    await expectPart('0', '0')

    const { x, y } = await middleOf(glass)
    await page.mouse.move(x, y)
    await expectPart((await page.evaluate(() => matchMedia('(hover: hover)').matches)) ? '1' : '0', '0')
    await page.mouse.down()
    await expectPart('1', '1')
    await expect(name).toHaveCSS('color', 'rgb(22, 38, 58)')
    await page.mouse.move(0, 0)
    await page.mouse.up()
    await expectPart('0', '0')
    await expect(name).toHaveCSS('color', pale)

    // One that is switched off, but still has the focus, answers nothing.
    await glass.evaluate((button) => button.setAttribute('aria-disabled', 'true'))
    await page.mouse.move(x, y)
    await page.mouse.down()
    await expectPart('0', '0')
    await page.mouse.up()
  })

  test('a verdict keeps the room of its longest words, and a unit of several words has one weight', async ({ page }) => {
    const figure = await open(page, 10)
    const verdict = figure.locator('.verdict')
    // From the top of the verdict to the caption, wherever the page has scrolled to.
    const room = () =>
      verdict.evaluate((element) => {
        const caption = element.closest('.figure')!.querySelector('.figure-caption')!
        return Math.round(caption.getBoundingClientRect().top - element.getBoundingClientRect().top)
      })
    const before = await room()
    for (const letter of 'ABCD') await page.getByRole('slider', { name: `Glass ${letter}` }).press('Home')
    await expect(verdict).toHaveText('All four are level')
    expect(await room()).toBe(before)
    await expect(figure.locator('.readout .unit')).toHaveText('\u00a0parts in a hundred')
  })

  test('a value that goes on the next line starts under its name, and one long word stays in the column', async ({ page }) => {
    const figure = await open(page, 5)
    await page.getByRole('textbox', { name: 'Name on the cup' }).fill('W'.repeat(12))
    const readouts = figure.locator('.figure-readouts')
    await readouts.evaluate((element) => (element.style.width = '100px'))
    const row = (label: string) => figure.locator('.readout').filter({ hasText: label })
    const edges = (label: string) =>
      row(label).evaluate((element) => {
        const [name, value] = [element.firstElementChild!, element.querySelector('output')!].map((part) => part.getClientRects()[0]!)
        return { below: value!.top - name!.top, across: value!.left - name!.left, wider: element.scrollWidth - 100 }
      })
    const time = await edges('Time needed')
    expect(time.below).toBeGreaterThan(15)
    expect(time.across).toBe(0)
    expect((await edges('Cup')).wider).toBeLessThanOrEqual(0)
    // On one line they stand as far apart as ever: a space and 4 px.
    await readouts.evaluate((element) => (element.style.width = ''))
    const apart = await row('Time needed').evaluate((element) => {
      const [name, value] = [element.firstElementChild!, element.querySelector('output')!].map((part) => part.getBoundingClientRect())
      return value!.left - name!.right
    })
    expect(apart).toBeCloseTo(4, 1)
  })

  test('radio buttons laid over the drawing take the keys, in the layout on show', async ({ page }) => {
    const figure = await open(page, 3)
    await expect(figure.getByRole('radiogroup', { name: 'Stamp' }).getByRole('radio')).toHaveCount(3)
    await figure.getByRole('radio', { name: 'Key' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(figure.getByRole('radio', { name: 'House' })).toBeChecked()
    await expect(figure.locator('output')).toHaveText('43 of 43')
    const { x, y } = await middleOf(figure.getByRole('radio', { name: 'Boat' }))
    await page.mouse.click(x, y)
    await expect(figure.locator('output')).toHaveText('32 of 32')
  })
})

test.describe('a stepper', () => {
  const button = (figure: Locator, name: string) => figure.getByRole('button', { name, exact: true })
  const count = (figure: Locator) => figure.locator('.stepper-count')

  test('goes back and on, and keeps the focus where it ends', async ({ page }) => {
    const figure = await open(page, 4)
    await expect(count(figure)).toHaveText('3 steps')
    await expect(button(figure, kit.back)).toBeDisabled()
    await button(figure, kit.next).focus()
    const height = async () => (await figure.locator('.stepper').boundingBox())!.height
    const before = await height()
    for (const step of [1, 2, 3]) {
      await page.keyboard.press('Enter')
      await expect(count(figure)).toHaveText(kit.step(step, 3))
      expect(await height(), 'the count should stay beside the buttons').toBe(before)
    }
    await expect(button(figure, kit.next)).toBeDisabled()
    await expect(button(figure, kit.next)).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(count(figure)).toHaveText(kit.step(3, 3))
    await button(figure, kit.back).press('Space')
    await expect(count(figure)).toHaveText(kit.step(2, 3))
  })

  test('stops short of a step that cannot be reached, and still says how many there are', async ({ page }) => {
    const figure = await open(page, 4)
    await figure.getByRole('switch').press('Space')
    await button(figure, kit.next).click()
    await expect(count(figure)).toHaveText(kit.step(1, 3))
    await expect(button(figure, kit.next)).toBeDisabled()
    await button(figure, kit.play).click()
    await expect(count(figure)).toHaveText('3 steps')
    await expect(count(figure)).toHaveText(kit.step(1, 3), { timeout: 4000 })
    await expect(button(figure, kit.play)).toBeVisible()
  })

  test('plays a step every 1.5 seconds and stops at the end', async ({ page }) => {
    const figure = await open(page, 4)
    await count(figure).evaluate((element) => {
      const times = ((window as unknown as { times: number[] }).times = [])
      new MutationObserver(() => (times as number[]).push(performance.now())).observe(element, { childList: true, characterData: true, subtree: true })
    })
    await button(figure, kit.play).click()
    await expect(button(figure, kit.pause)).toBeVisible()
    await expect(count(figure)).toHaveText(kit.step(3, 3), { timeout: 10_000 })
    await expect(button(figure, kit.play)).toBeVisible()
    const times = await page.evaluate(() => (window as unknown as { times: number[] }).times)
    expect(times).toHaveLength(3)
    for (const [i, time] of times.slice(1).entries()) {
      expect(time - times[i]!).toBeGreaterThan(1400)
      expect(time - times[i]!).toBeLessThan(2500)
    }
    await page.waitForTimeout(1800)
    await expect(count(figure)).toHaveText(kit.step(3, 3))
  })

  test('stops playing when the reader pauses it, resets, or scrolls the figure away', async ({ page }) => {
    await page.goto(KIT, { waitUntil: 'networkidle' })
    const slot = page.locator('[data-figure="kit/4"]')
    const figure = slot.locator('.figure')
    await slot.scrollIntoViewIfNeeded()
    await expect(slot).toHaveAttribute('data-live', 'true')
    await button(figure, kit.play).click()
    await button(figure, kit.pause).click()
    await expect(button(figure, kit.play)).toBeVisible()
    await button(figure, kit.play).click()
    await button(figure, kit.reset).click()
    await expect(button(figure, kit.play)).toBeVisible()

    await button(figure, kit.play).click()
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    await expect(figure).not.toBeInViewport()
    await expect(button(figure, kit.play)).toBeAttached()
    await page.waitForTimeout(1800)
    await expect(count(figure)).toHaveText('3 steps')
    await figure.scrollIntoViewIfNeeded()
    await page.waitForTimeout(1800)
    await expect(count(figure)).toHaveText('3 steps')

    // Another tab in front of this one.
    await button(figure, kit.play).click()
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect(button(figure, kit.play)).toBeVisible()
    await page.waitForTimeout(1800)
    await expect(count(figure)).toHaveText('3 steps')
  })
})

test.describe('Reset', () => {
  /** Something to undo in each figure, and the control that has the focus afterwards. */
  const cases: [n: number, change: (page: Page) => Promise<void>, first: (page: Page) => Locator][] = [
    [1, (page) => handle(page, 'Pin').press('Shift+ArrowDown'), (page) => handle(page, 'Tile')],
    [2, (page) => handle(page, 'Time of day').press('Home'), (page) => handle(page, 'Time of day')],
    [3, (page) => page.getByRole('radio', { name: 'Boat' }).press('Space'), (page) => handle(page, 'Eraser')],
    [4, (page) => page.getByRole('switch').press('Space'), (page) => page.getByRole('button', { name: kit.next })],
    [5, (page) => page.getByRole('switch', { name: 'Filled' }).press('Space'), (page) => page.getByRole('slider', { name: 'Time on the ring' })],
    [7, (page) => handle(page, 'Mercury').press('End'), (page) => handle(page, 'Mercury')],
    [8, (page) => handle(page, 'Water line').press('End'), (page) => handle(page, 'Water line')],
  ]
  for (const [n, change, first] of cases)
    test(`puts figure ${n} back exactly as it was and focuses its first control`, async ({ page }) => {
      const figure = await open(page, n)
      const before = await drawn(figure)
      await change(page)
      expect(await drawn(figure)).not.toBe(before)
      const reset = figure.getByRole('button', { name: n === 7 ? 'Let it cool' : kit.reset, exact: true })
      await reset.focus()
      await page.keyboard.press('Enter')
      await expect(first(page)).toBeFocused()
      await expect.poll(() => drawn(figure)).toBe(before)
    })

  test('leaves the page where it is after a tap, and goes to the control after a key', async ({ page }) => {
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 500 })
    await page.goto(KIT, { waitUntil: 'networkidle' })
    const slot = page.locator('[data-figure="kit/5"]')
    const reset = slot.getByRole('button', { name: kit.reset, exact: true })
    const first = page.getByRole('slider', { name: 'Time on the ring' })
    await reset.scrollIntoViewIfNeeded()
    await expect(slot).toHaveAttribute('data-live', 'true')
    // With Reset halfway down the window, the first control is under its lower edge.
    await reset.evaluate((button) => button.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const y = await page.evaluate(() => scrollY)
    const place = await middleOf(reset)
    await page.mouse.click(place.x, place.y)
    await expect(first).toBeFocused()
    await expect(first).not.toBeInViewport()
    expect(await page.evaluate(() => scrollY)).toBe(y)
    await reset.press('Enter')
    await expect(first).toBeInViewport()
  })
})

test.describe('the live region', () => {
  const spoken = (figure: Locator) => figure.locator('[role=status]')

  test('says nothing at first, then the verdict and what changed', async ({ page }) => {
    const figure = await open(page, 1)
    await page.waitForTimeout(900)
    await expect(spoken(figure)).toHaveText('')
    await handle(page, 'Pin').press('Shift+ArrowRight')
    await expect(spoken(figure)).toHaveText('A fair way apart. Distance 5.1 squares. Pin at column 14, row 3.')
    await handle(page, 'Pin').press('ArrowDown')
    await expect(spoken(figure)).toHaveText('Close enough to touch. Distance 4.1 squares. Pin at column 14, row 4.')
  })

  test('waits until the reader lets go', async ({ page }) => {
    const figure = await open(page, 1)
    await drag(page, await middleOf(handle(page, 'Pin')), { x: 60, y: 40 }, { release: false })
    await page.waitForTimeout(900)
    await expect(spoken(figure)).toHaveText('')
    await expect(figure.locator('output').nth(1)).not.toHaveText('10.3 squares')
    await page.mouse.up()
    await expect(spoken(figure)).toHaveText(/^A fair way apart\. Distance [\d.]+\ssquares\./)
  })

  test('still speaks after a right press whose release never arrived', async ({ page }) => {
    const figure = await open(page, 1)
    await page.mouse.move(5, 5)
    await page.mouse.down({ button: 'right' })
    await handle(page, 'Pin').press('ArrowDown')
    await expect(spoken(figure)).toHaveText(/^A fair way apart\./)
    await page.mouse.up({ button: 'right' })
  })

  test('takes a sentence of the figure’s own, units in words, and a caption that says something new', async ({ page }) => {
    const figure = await open(page, 5)
    await page.getByRole('radio', { name: 'High' }).press('Space')
    await expect(spoken(figure)).toHaveText('Boiling. Ready at 09:03. Time needed 3 minutes.')
    await page.getByRole('textbox').fill('')
    await expect(spoken(figure)).toHaveText('The cup has no name. Boiling. Cup none.')
    const lamps = await open(page, 2)
    await handle(page, 'Time of day').press('ArrowRight')
    await expect(spoken(lamps)).toHaveText('The lamp can be changed. Time 09:10.')
    await handle(page, 'Time of day').press('Home')
    await expect(spoken(lamps)).toHaveText(
      'The lamp is on. Time 00:00. At 00:00 the street is lit, so lamp 2 has to wait for the morning.',
    )
  })

  test('holds its tongue during a replay, and says at the end what came of it', async ({ page }) => {
    const figure = await open(page, 9)
    await figure.getByRole('button', { name: 'Send the bus' }).click()
    await expect(figure.locator('.verdict')).toHaveText('On its way round')
    await page.waitForTimeout(1000)
    await expect(spoken(figure)).toHaveText('')
    await expect(spoken(figure)).toHaveText('Back at the stop.', { timeout: 6000 })
  })

  test('can say the same thing again', async ({ page }) => {
    const figure = await open(page, 4)
    await figure.getByRole('button', { name: kit.next }).click()
    await expect(spoken(figure)).toHaveText('Step 1 of 3. On its way. Hands so far 1 of 3.')
    const again = figure.getByRole('button', { name: 'Send it on again' })
    const said: string[] = []
    for (let i = 0; i < 2; i++) {
      const before = await spoken(figure).textContent()
      await again.click()
      await expect.poll(() => spoken(figure).textContent()).not.toBe(before)
      said.push((await spoken(figure).textContent())!)
    }
    expect(said.map((words) => words.trim())).toEqual(['On its way.', 'On its way.'])
  })
})

test.describe('motion', () => {
  const envelope = (figure: Locator) => figure.locator('.stage-mark:has(> .mark-units)')
  const x = (token: Locator) => token.evaluate((element) => Number((element as HTMLElement).style.getPropertyValue('--x')))

  test('a letter travels its route and stops where it should', async ({ page }) => {
    const figure = await open(page, 4)
    await expect(envelope(figure)).toHaveCount(0)
    await page.evaluate(() => {
      const seen = ((window as unknown as { seen: number[] }).seen = [])
      const look = () => {
        const token = document.querySelector<HTMLElement>('.stage-mark:has(> .mark-units)')
        if (token) (seen as number[]).push(Number(token.style.getPropertyValue('--x')))
        requestAnimationFrame(look)
      }
      look()
    })
    await figure.getByRole('button', { name: kit.next }).click()
    // 70% of the way from one stop to the next.
    const end = isWide(page) ? 243.4 : 202.4
    await expect.poll(() => x(envelope(figure))).toBeCloseTo(end, 1)
    const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen)
    expect(new Set(seen).size).toBeGreaterThan(5)
    expect(seen[0]).toBeLessThan(end - 40)
    expect([...seen].sort((a, b) => a - b)).toEqual(seen)
  })

  test('a token stands with its middle on the route', async ({ page }) => {
    const figure = await open(page, 9)
    const bus = figure.locator('.stage-mark:has(> .mark)').filter({ has: page.locator('rect') })
    const [point, middle] = [await pointOf(bus), await middleOf(bus.locator('.mark'))]
    expect(middle.x).toBeCloseTo(point.x, 1)
    expect(middle.y).toBeCloseTo(point.y, 1)
  })

  test('a step taken while the letter is on its way does not count as its arrival', async ({ page }) => {
    const figure = await open(page, 4)
    const verdict = figure.locator('.verdict')
    const early = await figure.getByRole('button', { name: kit.next, exact: true }).evaluate(async (next: HTMLButtonElement) => {
      for (let step = 0; step < 3; step++) {
        next.click()
        await new Promise(requestAnimationFrame)
      }
      return next.closest('.figure')!.querySelector('.verdict')!.textContent
    })
    expect(early).toBe('On its way')
    await expect(verdict).toHaveText('Delivered')
    // 70% of the way along the last link.
    await expect.poll(() => x(envelope(figure))).toBeCloseTo(isWide(page) ? 696.4 : 157.6, 1)
  })

  test('a letter on its way when the window crosses 700 px has arrived', async ({ page }) => {
    const figure = await open(page, 4)
    const next = figure.getByRole('button', { name: kit.next, exact: true })
    for (let step = 0; step < 3; step++) await next.click()
    await page.setViewportSize({ width: isWide(page) ? 380 : 1000, height: 800 })
    await expect(figure.locator('.verdict')).toHaveText('Delivered')
    await expect.poll(() => x(envelope(figure))).toBeCloseTo(isWide(page) ? 696.4 : 157.6, 1)
  })

  test('a replay runs once, moves its token without drawing the figure again, and stops when the figure is scrolled away', async ({ page }) => {
    await page.goto(KIT, { waitUntil: 'networkidle' })
    const slot = page.locator('[data-figure="kit/9"]')
    await slot.scrollIntoViewIfNeeded()
    await expect(slot).toHaveAttribute('data-live', 'true')
    const bus = slot.locator('.stage-mark:has(> .mark)').filter({ has: page.locator('rect') })
    const verdict = slot.locator('.verdict')
    const start = isWide(page) ? 160 : 60
    expect(await x(bus)).toBe(start)
    await slot.getByRole('button', { name: 'Send the bus' }).click()
    await expect(verdict).toHaveText('On its way round')
    await expect.poll(() => x(bus)).toBeGreaterThan(start + 100)
    await expect(verdict).toHaveText('Back at the stop', { timeout: 6000 })
    expect(await x(bus)).toBe(start)

    await slot.getByRole('button', { name: 'Send the bus' }).click()
    await expect.poll(() => x(bus)).toBeGreaterThan(start + 50)
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    await expect(verdict).toHaveText('Stopped, because you looked away')
    const there = await x(bus)
    await page.waitForTimeout(400)
    expect(await x(bus)).toBe(there)
  })

  test('things settle into a new place, but never while they are dragged', async ({ page }) => {
    const figure = await open(page, 1)
    const pin = handle(page, 'Pin')
    const [from, to] = [await placeOf(pin), await placeOf(handle(page, 'Tile'))]
    await page.evaluate(() => {
      const seen = ((window as unknown as { seen: number[] }).seen = [])
      const place = document.querySelector<HTMLElement>('.handle[aria-label=Pin]')!.parentElement!
      new MutationObserver(() => (seen as number[]).push(Number(place.style.getPropertyValue('--x')))).observe(place, { attributes: true })
    })
    await figure.getByRole('button', { name: 'Swap them' }).click()
    await expect.poll(() => placeOf(pin)).toEqual(to)
    const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen)
    expect(seen.length).toBeGreaterThan(4)
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(from.x)
    expect(Math.max(...seen)).toBeLessThanOrEqual(to.x)
  })

  test('with reduced motion every duration is zero, and the route is drawn with the letter at its end', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await wakeAll(page)
    const moving = await page.evaluate(() =>
      [...document.querySelectorAll('*')].flatMap((element) =>
        [null, '::before', '::after'].flatMap((part) => {
          const { transitionDuration, animationDuration } = getComputedStyle(element, part)
          const isStill = [transitionDuration, animationDuration].every((all) => all.split(', ').every((one) => parseFloat(one) === 0))
          return isStill ? [] : [`${element.className} ${part ?? ''}: ${transitionDuration} ${animationDuration}`]
        }),
      ),
    )
    expect(moving).toEqual([])

    const figure = page.locator('#figure-4')
    await figure.getByRole('button', { name: kit.next }).click()
    // At once: nothing has had the time to travel.
    expect(await x(envelope(figure))).toBeCloseTo(isWide(page) ? 243.4 : 202.4, 1)
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    const route = figure.locator('.stage-over .line-route').last()
    await expect(route).toHaveAttribute('d', isWide(page) ? 'M144 170L286 170' : 'M124 90L236 90')
    await expect(figure.locator('.verdict')).toHaveText('On its way')

    await page.locator('#figure-9').getByRole('button').last().click()
    await expect(page.locator('#figure-9 .verdict')).toHaveText('Back at the stop', { timeout: 300 })

    await page.locator('#figure-1').getByRole('button', { name: 'Swap them' }).click()
    await expect(handle(page, 'Pin')).toHaveAttribute('aria-valuetext', 'column 13, row 8')
  })
})

test('a leader takes the ink of the ground it crosses, is drawn once at every place, and can end at a name', async ({ page }) => {
  const figure = await open(page, 6)
  await setTheme(page, 'blueprint')
  const [pale, dark] = ['rgb(234, 240, 245)', 'rgb(22, 38, 58)']
  /** One layer of a leader: what it is drawn on, and its ink. */
  const layers = await figure.locator('.plate').evaluateAll((all) =>
    all.map((layer) => {
      const line = layer.querySelector('.casing, .leader')!
      return [line.getAttribute('class'), getComputedStyle(line).stroke, getComputedStyle(layer).clipPath.startsWith('polygon(evenodd') ? 'around' : 'inside']
    }),
  )
  expect(layers).toEqual([
    ['leader', pale, 'around'],
    ['leader', dark, 'inside'],
    ['leader', pale, 'around'],
    ['casing', 'rgb(241, 243, 239)', 'inside'],
    ['leader', dark, 'inside'],
  ])
  // The other three with a fixed place lie on the page alone.
  await expect(figure.locator('.stage-layout > .stage-over .leader')).toHaveCount(3)
  await expect(figure.locator('.stage-label', { hasText: 'On yellow' })).toBeVisible()
  await expect(figure.locator('.stage-label', { hasText: 'Over print' })).toBeVisible({ visible: isWide(page) })
  await expect(figure.locator('.stage-mark:not(.stage-label) > .balloon')).toHaveText(['1', '2', '3', '4', '6'])
})

test('dark squares that are not the subject take the soft ink of the print, in both themes', async ({ page }) => {
  const figure = await open(page, 6)
  for (const theme of THEMES) {
    await setTheme(page, theme)
    await expect(figure.locator('.dark-soft')).toHaveCSS('fill', 'rgb(74, 89, 105)')
    await expect(figure.locator('.dark-soft')).toHaveCSS('stroke', 'none')
  }
})

test('a dimension line can lie under the art and still over the grid', async ({ page }) => {
  const figure = await open(page, 6)
  const under = figure.locator('.under-art')
  // The line, two arrowheads and the value.
  await expect(under).toHaveCount(4)
  const order = await under.evaluateAll((marks) =>
    marks.map((mark) => {
      const { zIndex, position } = getComputedStyle(mark)
      return `${position} ${zIndex} ${getComputedStyle(mark.closest('.stage-layout')!).isolation}`
    }),
  )
  expect(new Set(order)).toEqual(new Set(['absolute -1 isolate']))
  await expect(figure.locator('.stage-label', { hasText: '8 m' })).toBeVisible()
})

test('a mark can lie over the ones that are written after it', async ({ page }) => {
  const figure = await open(page, 6)
  await figure.locator('.stage-label').first().scrollIntoViewIfNeeded()
  const inFront = await figure.locator('.stage-label').evaluateAll((labels) => {
    const [first, last] = [labels[0] as HTMLElement, labels.at(-1) as HTMLElement]
    // Both on one spot, where the page can be asked which of them is in front.
    const { left, top, width, height } = first.getBoundingClientRect()
    const from = last.getBoundingClientRect()
    last.style.transform = `translate(${left - from.left}px, ${top - from.top}px)`
    for (const label of [first, last]) label.style.pointerEvents = 'auto'
    return ['', 'on-top'].map((name) => {
      if (name) first.classList.add(name)
      return [first, last].indexOf(document.elementFromPoint(left + width / 2, top + height / 2) as HTMLElement)
    })
  })
  expect(inFront).toEqual([1, 0])
})

test.describe('two layouts', () => {
  test('only the one on show stays in the page, and crossing 700 px keeps the state', async ({ page }) => {
    const figure = await open(page, 1)
    const layouts = figure.locator('.stage-layout')
    await page.setViewportSize({ width: 1000, height: 800 })
    await expect(layouts).toHaveCount(1)
    await expect(layouts).toHaveClass(/stage-wide/)
    await handle(page, 'Pin').press('Shift+ArrowRight')
    const caption = await figure.locator('.figure-caption').first().innerText()
    await page.setViewportSize({ width: 380, height: 800 })
    await expect(layouts).toHaveCount(1)
    await expect(layouts).toHaveClass(/stage-narrow/)
    await expect(handle(page, 'Pin')).toHaveAttribute('aria-valuetext', 'column 14, row 3')
    expect(await placeOf(handle(page, 'Pin'))).toEqual({ x: 28 + 14 * 16, y: 50 + 3 * 16 })
    await expect(figure.locator('.figure-caption').first()).toHaveText(caption)
    await page.setViewportSize({ width: 1000, height: 800 })
    await expect.poll(() => placeOf(handle(page, 'Pin'))).toEqual({ x: 40 + 14 * 24, y: 32 + 3 * 24 })
  })

  test('the narrow drawing stops growing at 480 px and stands in the middle', async ({ page }) => {
    const figure = await open(page, 1)
    await page.setViewportSize({ width: 660, height: 800 })
    const stage = (await figure.locator('.figure-stage').boundingBox())!
    const drawing = (await figure.locator('.stage-layout').boundingBox())!
    const visible = await page.evaluate(() => document.documentElement.clientWidth)
    expect(stage.width).toBeCloseTo(visible, 0)
    expect(drawing.width).toBe(480)
    expect(drawing.x + 240).toBeCloseTo(visible / 2, 0)
  })

  test('a bare figure stands in the prose column on a wide page, with its readouts and Reset in the margin', async ({ page }) => {
    const figure = await open(page, 7)
    const box = async (selector: string) => (await figure.locator(selector).first().boundingBox())!
    await page.setViewportSize({ width: 1280, height: 800 })
    const [stage, readout, reset, caption] = await Promise.all(['.figure-stage', '.readout', '.figure-reset-plain', '.figure-caption'].map(box))
    expect(stage!.width).toBe(620)
    expect(readout!.x).toBeCloseTo(stage!.x + 640, 0)
    expect(readout!.y).toBeCloseTo(stage!.y, 0)
    expect(reset!.x).toBeCloseTo(stage!.x + 640, 0)
    expect(reset!.y + reset!.height).toBeCloseTo(stage!.y + stage!.height, 0)
    expect(caption!.x).toBeCloseTo(stage!.x, 0)
    expect(caption!.y).toBeGreaterThan(stage!.y + stage!.height)
  })

  test('a bare figure below that has its line straight under the drawing, then its readouts and Reset', async ({ page }) => {
    const figure = await open(page, 7)
    const box = async (selector: string) => (await figure.locator(selector).first().boundingBox())!
    const parts = () => Promise.all(['.figure-stage', '.figure-caption', '.readout', '.figure-reset-plain'].map(box))
    await page.setViewportSize({ width: 500, height: 800 })
    const [stage, ...under] = await parts()
    expect(under.map(({ x }) => Math.round(x))).toEqual([16, 16, 16])
    let foot = stage!.y + stage!.height
    for (const { y, height } of under) {
      expect(y).toBeGreaterThanOrEqual(foot)
      foot = y + height
    }
    // On a tablet the button stands at the other end of the readouts' row.
    await page.setViewportSize({ width: 800, height: 800 })
    const [drawing, caption, readout, reset] = await parts()
    expect(caption!.y).toBeGreaterThan(drawing!.y + drawing!.height)
    expect(readout!.y).toBeGreaterThan(caption!.y + caption!.height)
    expect(readout!.x).toBeCloseTo(drawing!.x, 0)
    expect(reset!.x + reset!.width).toBeCloseTo(drawing!.x + drawing!.width, 0)
    expect(reset!.y + reset!.height / 2).toBeCloseTo(readout!.y + readout!.height / 2, 0)
  })

  test('the drawing follows a high-contrast mode, whatever theme the reader chose', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'needs a browser that can pretend to be in that mode')
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' })
    const figure = await open(page, 6)
    for (const theme of THEMES) {
      await setTheme(page, theme)
      await expect(figure.locator('.stage path').first()).toHaveCSS('stroke', 'rgb(255, 255, 255)')
      // A print stays a print.
      await expect(figure.locator('.print .dark').first()).toHaveCSS('fill', 'rgb(22, 38, 58)')
    }
  })

  test('a high-contrast mode shows which option is chosen', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'needs a browser that can pretend to be in that mode')
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' })
    const figure = await open(page, 5)
    const heat = figure.getByRole('group', { name: 'Heat' })
    // That mode takes away every gradient and background, so the foot of the box itself has to say it.
    const feet = () =>
      heat.locator('span').evaluateAll((options) =>
        options.map((option) => {
          const { borderBottomWidth, borderBottomColor } = getComputedStyle(option)
          return `${borderBottomWidth} ${borderBottomColor}`
        }),
      )
    const [thin, thick] = ['1px rgb(255, 255, 255)', '3px rgb(255, 255, 255)']
    for (const theme of THEMES) {
      await setTheme(page, theme)
      await heat.getByRole('radio', { name: 'Low' }).check()
      expect(await feet()).toEqual([thick, thin, thin])
      await heat.getByRole('radio', { name: 'High' }).check()
      expect(await feet()).toEqual([thin, thin, thick])
    }
    await page.emulateMedia({ forcedColors: 'none' })
    expect(new Set((await feet()).map((foot) => foot.split(' ')[0]))).toEqual(new Set(['1px']))
  })

  test('a high-contrast mode keeps the track of a slider, its ticks and the bar of a switch that is on', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'needs a browser that can pretend to be in that mode')
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark', reducedMotion: 'reduce' })
    const figure = await open(page, 5)
    const time = figure.getByRole('slider', { name: 'Time on the ring' })
    const whistle = figure.getByRole('switch', { name: 'Whistle on the spout' })
    for (const theme of THEMES) {
      await setTheme(page, theme)
      // The line and the thumb on it, from end to end, and under the line one tick more than there are steps.
      const line = await brightAcross(time, 0.5)
      expect(line.marks).toBe(1)
      expect(line.share).toBeGreaterThan(0.9)
      expect((await brightAcross(time, 0.6)).marks).toBe(13)
      await whistle.setChecked(true)
      expect((await brightAcross(whistle, 0.5)).share).toBeGreaterThan(0.85)
      await whistle.setChecked(false)
      expect((await brightAcross(whistle, 0.5)).share).toBeLessThan(0.6)
    }
  })

  test('a high-contrast mode shows one ring round a control that has the focus, and one outline round Reset without it', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'needs a browser that can pretend to be in that mode')
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'light' })
    const outlines = (control: Locator) =>
      control.evaluate((element) =>
        [null, '::before'].filter((part) => {
          const { outlineStyle, outlineWidth, content } = getComputedStyle(element, part)
          return (part === null || content !== 'none') && outlineStyle !== 'none' && parseFloat(outlineWidth) > 0
        }),
      )
    const figure = await open(page, 5)
    const reset = figure.getByRole('button', { name: kit.reset, exact: true })
    const { color, backgroundColor } = await reset.evaluate((button) => ({
      color: getComputedStyle(button).borderTopColor,
      backgroundColor: getComputedStyle(document.documentElement).backgroundColor,
    }))
    expect(color, 'the larger box should not show').toBe(backgroundColor)
    for (const control of [reset, figure.getByRole('switch').first()]) {
      await control.focus()
      expect(await outlines(control)).toEqual(['::before'])
    }
    // The ring of a slider is a shadow on its thumb, so the box round the whole of it has none.
    const time = figure.getByRole('slider', { name: 'Time on the ring' })
    await time.focus()
    expect(await outlines(time)).toEqual([])
    await open(page, 1)
    await handle(page, 'Pin').focus()
    expect(await outlines(handle(page, 'Pin'))).toEqual(['::before'])
  })

  test('hydration keeps the drawing the reader sees, and shifts nothing', async ({ page }) => {
    let release = () => {}
    const released = new Promise<void>((resolve) => (release = resolve))
    await page.route('**/*.js', async (route) => {
      await released
      await route.continue()
    })
    await page.goto(KIT)
    await page.evaluate(async () => {
      await document.fonts.ready
      for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame)
      const state = window as unknown as { shift: number; kept: Element }
      state.shift = 0
      state.kept = [...document.querySelectorAll('#figure-1 svg.stage')].find((svg) => svg.checkVisibility())!
      if (PerformanceObserver.supportedEntryTypes.includes('layout-shift'))
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) state.shift += (entry as unknown as { value: number }).value
        }).observe({ type: 'layout-shift' })
    })
    release()
    await expect(page.locator('[data-figure="kit/1"]')).toHaveAttribute('data-live', 'true')
    await page.waitForTimeout(500)
    const { shift, kept } = await page.evaluate(() => {
      const state = window as unknown as { shift: number; kept: Element }
      return { shift: state.shift, kept: state.kept.isConnected }
    })
    expect(shift).toBe(0)
    expect(kept).toBe(true)
  })

  test('a label keeps clear of what it names when the reader has larger text', async ({ page }) => {
    const figure = await open(page, 9)
    const label = figure.locator('.stage-label')
    /** From the bus's stop up to the middle of the words, and to their foot. */
    const above = async () => {
      const [point, { y, height }] = [await pointOf(label), (await label.boundingBox())!]
      return { middle: point.y - (y + height / 2), foot: point.y - (y + height) }
    }
    const normal = await above()
    expect(normal.middle).toBeCloseTo(24, 1)
    await page.evaluate(() => (document.documentElement.style.fontSize = '150%'))
    const larger = await above()
    expect(larger.middle).toBeCloseTo(36, 1)
    expect(larger.foot).toBeGreaterThan(normal.foot)
  })

  test('hatching keeps its pitch in pixels at every width', async ({ page }) => {
    await page.goto('/lab/figure/kit/6', { waitUntil: 'networkidle' })
    for (const width of [360, 760, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      await expect
        .poll(() =>
          page.evaluate(() =>
            [...document.querySelectorAll<SVGPatternElement>('pattern')].map((pattern) => {
              const { a, b } = pattern.patternTransform.baseVal.consolidate()!.matrix
              const { a: scale } = pattern.ownerSVGElement!.getScreenCTM()!
              return Math.round(pattern.width.baseVal.value * Math.hypot(a, b) * scale * 10) / 10
            }),
          ),
        )
        .toEqual([6, 4, 6])
    }
  })
})

for (const width of [360, 1280])
  test(`at ${width} px no text is under 12 px, no control under 44 px, and nothing sticks out`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await wakeAll(page)
    const { small, tight, content, visible } = await page.evaluate(() => {
      const seen = (element: Element) => element.checkVisibility()
      const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      const small: string[] = []
      for (let node = words.nextNode(); node; node = words.nextNode()) {
        const parent = node.parentElement!
        if (!node.textContent!.trim() || !seen(parent) || parent.closest('script, style, noscript')) continue
        if (parseFloat(getComputedStyle(parent).fontSize) < 12) small.push(node.textContent!)
      }
      const tight = [...document.querySelectorAll('button, select, input, .handle, .handle-catch, .choice-row label, .switch, .sources a')]
        // The box round a switch is its label.
        .filter((element) => seen(element) && !element.matches('.switch input'))
        .map((element) => ({ name: element.getAttribute('aria-label') ?? element.textContent, box: element.getBoundingClientRect() }))
        .filter(({ box }) => box.width < 43.9 || box.height < 43.9)
        .map(({ name, box }) => `${name}: ${box.width} by ${box.height}`)
      const { scrollWidth: content, clientWidth: visible } = document.documentElement
      return { small, tight, content, visible }
    })
    expect(small).toEqual([])
    expect(tight).toEqual([])
    expect(content).toBeLessThanOrEqual(visible)
  })

for (const theme of THEMES)
  test(`Tab reaches every control in order, and each shows its ring in ${theme}`, async ({ page }) => {
    await wakeAll(page)
    await setTheme(page, theme)
    const signal = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'))
      probe.style.color = 'var(--signal)'
      const { color } = getComputedStyle(probe)
      probe.remove()
      return color
    })
    for (const n of FIGURES) {
      const figure = page.locator(n === 7 ? '#bare' : `#figure-${n}`)
      // What a reader should come to: one radio button of each group, and nothing that is switched off.
      const wanted = await figure.evaluate((element) => {
        const groups = new Set<string>()
        return [...element.querySelectorAll<HTMLInputElement>('button, input, [role=slider]')]
          .filter((control) => control.checkVisibility() && !control.disabled)
          .filter(({ type, name, checked }) => {
            if (type !== 'radio') return true
            const hasChecked = [...element.querySelectorAll<HTMLInputElement>('input[type=radio]')].some((other) => other.name === name && other.checked)
            if (groups.has(name) || (hasChecked && !checked)) return false
            groups.add(name)
            return true
          })
          .map((control, i) => (control.dataset.stop = String(i)))
      })
      const controls = figure.locator('[data-stop]')
      await controls.first().focus()
      const reached: string[] = []
      for (let i = 0; i < wanted.length; i++) {
        const ring = await page.evaluate(() => {
          const control = document.activeElement as HTMLElement
          const rings = [control, control.nextElementSibling]
            .flatMap((element) => (element ? [getComputedStyle(element), getComputedStyle(element, '::before')] : []))
            .filter(({ outlineStyle, outlineWidth }) => outlineStyle === 'solid' && outlineWidth === '3px')
            .map(({ outlineColor }) => outlineColor)
          return { stop: control.dataset.stop, name: control.outerHTML.slice(0, 90), isRange: control.matches('input[type=range]'), rings }
        })
        reached.push(ring.stop!)
        // The ring of a native range is on its thumb, whose style a script can't read. e2e/design.spec.ts compares pictures.
        if (!ring.isRange) expect(ring.rings, ring.name).toContain(signal)
        await page.keyboard.press('Tab')
      }
      expect(reached).toEqual(wanted)
    }
  })

test('Tab leaves a control and its ring clear of the edge of the window, and a link to a figure leaves 24 px above it', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 500 })
  await wakeAll(page)
  /** Between the control that has the focus and the nearer edge of the window. A page at its end can't scroll any more. */
  const room = () =>
    page.evaluate((isFirefox) => {
      const { top, bottom, height } = document.activeElement!.getBoundingClientRect()
      // Firefox doesn't scroll for a control while any part of it shows, so one that is taller than the room can be cut there.
      if (isFirefox && height > 45) return Infinity
      const isAtFoot = scrollY >= document.documentElement.scrollHeight - innerHeight - 1
      return Math.min(top, isAtFoot ? Infinity : innerHeight - bottom)
    }, browserName === 'firefox')
  await page.getByRole('radio', { name: 'Key' }).focus()
  for (const [key, times] of [['Tab', 24], ['Shift+Tab', 24]] as const)
    for (let i = 0; i < times; i++) {
      await page.keyboard.press(key)
      // The ring reaches out 6.5 px.
      await expect.poll(room).toBeGreaterThanOrEqual(6.5)
    }
  await page.goto(`${KIT}#figure-9`, { waitUntil: 'networkidle' })
  await expect.poll(() => page.locator('#figure-9').evaluate((figure) => Math.round(figure.getBoundingClientRect().top))).toBe(24)
})

test.describe('words outside the figures', () => {
  test('every block of a page has its space above it, whatever kind it is', async ({ page }) => {
    for (const path of [KIT, '/lab/placeholder', '/about', ...builtEssays().map(({ slug }) => `/${slug}`)]) {
      // Leaving sooner cuts the figures' files off, and the page says so in the console.
      await page.goto(path, { waitUntil: 'networkidle' })
      for (const width of [360, 1280]) {
        await page.setViewportSize({ width, height: 800 })
        const odd = await page.locator('.essay-body').evaluate((body) =>
          [...body.children].flatMap((block, i, all) => {
            const before = all[i - 1]
            const isBig = block.matches('h2, .figure-slot') || before?.matches('.figure-slot')
            const wanted = !before ? 0 : isBig ? 48 : before.matches('h2') ? 16 : 24
            const { marginBlockStart, marginBlockEnd } = getComputedStyle(block)
            const isRight = marginBlockStart === `${wanted}px` && marginBlockEnd === '0px'
            return isRight ? [] : [`${block.outerHTML.slice(0, 60)}: ${marginBlockStart} above, not ${wanted}px, and ${marginBlockEnd} below`]
          }),
        )
        expect(odd, `${path} at ${width}`).toEqual([])
      }
    }
  })

  const word = (page: Page) => page.locator('.term-word').first()
  const definition = (page: Page) => page.locator('.term-definition').first()

  test('a term opens on focus or a tap, and closes on Escape or a second tap', async ({ page }) => {
    await page.goto(KIT, { waitUntil: 'networkidle' })
    await expect(definition(page)).toBeHidden()
    await expect(word(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(word(page)).toHaveAccessibleDescription(/a drawing of a thing/)
    await word(page).focus()
    await expect(definition(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(definition(page)).toBeHidden()
    await page.keyboard.press('Enter')
    await expect(definition(page)).toBeVisible()
    await word(page).evaluate((element) => element.blur())
    await word(page).click()
    await expect(definition(page)).toBeHidden()
    await word(page).click()
    await expect(definition(page)).toBeVisible()
  })

  test('a term gives a finger 44 px, though its line is lower than that', async ({ page }) => {
    await page.goto(KIT, { waitUntil: 'networkidle' })
    const missed = await word(page).evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect()
      const [middleX, middleY] = [x + width / 2, y + height / 2]
      const reach = [[0, -21], [0, 21], [-21, 0], [21, 0]] as const
      return reach.filter(([dx, dy]) => document.elementFromPoint(middleX + dx, middleY + dy) !== element)
    })
    expect(missed).toEqual([])
  })

  test('its definition stands in the margin on a wide page and in the line below that', async ({ page }) => {
    await page.goto(KIT, { waitUntil: 'networkidle' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await word(page).focus()
    const paragraph = page.locator('.essay-body > p').first()
    const beside = (await definition(page).boundingBox())!
    const column = (await paragraph.boundingBox())!
    expect(beside.x).toBeCloseTo(column.x + column.width + 20, 0)
    expect(beside.y).toBeGreaterThanOrEqual(column.y - 1)
    expect(beside.y).toBeLessThan(column.y + column.height)
    await page.setViewportSize({ width: 600, height: 800 })
    const inline = (await definition(page).boundingBox())!
    expect(inline.x).toBeLessThan(column.width)
    await expect(definition(page)).toHaveCSS('position', 'static')
  })

  test('a definition opens on focus before any script has arrived', async ({ page }) => {
    await page.route('**/*.js', () => {})
    await page.goto(KIT, { waitUntil: 'commit' })
    await expect(definition(page)).toBeHidden()
    await word(page).focus()
    await expect(definition(page)).toBeVisible()
  })

  test('the sources give a link, a publisher and the date they were checked', async ({ page }) => {
    await page.goto(KIT)
    const source = page.locator('.sources li').first()
    await expect(source.getByRole('link')).toHaveAttribute('href', /^https:/)
    await expect(source).toHaveText(`Slider pattern, W3C, ARIA Authoring Practices Guide, ${kitPage.checked('2026-12-25')}`)
  })

  test('a balloon in a sentence is the one on the drawing', async ({ page }) => {
    await page.goto(KIT)
    const balloon = page.locator('.essay-body > p .balloon').first()
    await expect(balloon).toHaveText('1')
    const { width, height } = (await balloon.boundingBox())!
    expect([width, height]).toEqual([18, 18])
  })
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('every figure shows its default state, no control that would do nothing, and every definition', async ({ page }) => {
    await page.goto(KIT)
    for (const n of FIGURES) {
      const figure = page.locator(n === 7 ? '#bare' : `#figure-${n}`)
      await expect(figure.locator('.stage-layout:visible svg.stage')).toHaveCount(1)
      await expect(figure.locator('.figure-caption').first()).toBeVisible()
      await expect(figure.locator('.stage-layout:visible .handle-look').first()).toBeVisible({ visible: [1, 2, 3, 7, 8].includes(n) })
    }
    for (const control of await page.locator('main :is(input, button, select, [role=slider], .handle-catch)').all())
      await expect(control).toBeHidden()
    await expect(page.locator('#figure-1 output').nth(1)).toHaveText('10.3 squares')
    for (const definition of await page.locator('.term-definition').all()) await expect(definition).toBeVisible()
  })
})
