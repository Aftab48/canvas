import type { Page } from '@playwright/test'
import { expect, test } from './test'

/**
 * How things move, on the first essay: styles/motion.css, islands/print.ts and kit/arrivals.ts. What it looks like is
 * judged by eye. These tests hold the promises around it: once, never in the way, never a change of state, and nothing at
 * all for a reader who asked for less motion.
 */
const ESSAY = '/qr-code'

test.use({ entrance: true })

const slotOf = (page: Page, n: number) => page.locator(`[data-figure="qr-code/${n}"]`)
const handleOf = (page: Page, n: number) => slotOf(page, n).getByRole('slider').first()

/** Notes every value that a slot's `data-print` takes from now on. */
const watch = (page: Page, n: number) =>
  slotOf(page, n).evaluate((slot) => {
    const seen = ((window as unknown as { seen: string[] }).seen = [(slot as HTMLElement).dataset.print ?? ''])
    new MutationObserver(() => seen.push((slot as HTMLElement).dataset.print ?? '')).observe(slot, { attributeFilter: ['data-print'] })
  })
const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: string[] }).seen)

test('a figure is printed the first time the reader gets to it, and never again', async ({ page }) => {
  await page.goto(ESSAY)
  const slot = slotOf(page, 4)
  await expect(slot).toHaveAttribute('data-print', 'waiting')
  await watch(page, 4)
  await slot.scrollIntoViewIfNeeded()
  await expect(slot).toHaveAttribute('data-print', 'printed')
  expect(await seen(page)).toEqual(['waiting', 'printing', 'printed'])
  await expect(slot.locator('.stage-layout:visible')).toHaveCSS('opacity', '1')
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await slot.scrollIntoViewIfNeeded()
  await expect(slot).toBeInViewport()
  expect((await seen(page)).filter((state) => state === 'printing')).toHaveLength(1)
})

test('a press ends the first print at once, and is obeyed', async ({ page }) => {
  await page.goto(ESSAY)
  const slot = slotOf(page, 4)
  await slot.scrollIntoViewIfNeeded()
  await expect(slot).toHaveAttribute('data-live', 'true')
  const byte = slot.getByRole('button', { name: /^Byte 5 of / })
  const before = await byte.getAttribute('aria-pressed')
  await byte.click()
  await expect(slot).toHaveAttribute('data-print', 'printed')
  await expect(byte).not.toHaveAttribute('aria-pressed', before ?? '')
})

test('an untouched handle shows that it can be moved, and nothing changes by it', async ({ page }) => {
  await page.goto(ESSAY)
  const slot = slotOf(page, 1)
  await slot.locator('.figure-stage').scrollIntoViewIfNeeded()
  const value = await handleOf(page, 1).getAttribute('aria-valuetext')
  const words = await slot.locator('.figure-caption').first().textContent()
  await expect(slot).toHaveAttribute('data-print', 'inviting', { timeout: 10_000 })
  await expect(slot).toHaveAttribute('data-print', 'printed')
  await expect(handleOf(page, 1)).toHaveAttribute('aria-valuetext', value!)
  await expect(slot.locator('.figure-caption').first()).toHaveText(words!)
  await expect(slot.locator('[role=status]')).toBeEmpty()
})

test('a handle that was touched makes no more small moves', async ({ page }) => {
  await page.goto(ESSAY)
  const slot = slotOf(page, 1)
  await expect(slot).toHaveAttribute('data-live', 'true')
  await handleOf(page, 1).press('ArrowRight')
  await watch(page, 1)
  // Longer than both waits.
  await page.waitForTimeout(7500)
  expect(await seen(page)).not.toContain('inviting')
})

test('a number that turns stays one piece of text, and is as it was when it has turned', async ({ page }) => {
  await page.goto(ESSAY)
  const slot = slotOf(page, 4)
  await slot.scrollIntoViewIfNeeded()
  await expect(slot).toHaveAttribute('data-live', 'true')
  const output = slot.locator('.readout:not(.verdict) output').first()
  const wheels = output.locator('.wheels')
  const before = await output.textContent()
  await slot.getByRole('button', { name: /^Byte 5 of / }).press('Enter')
  await expect(output).not.toHaveText(before!)
  await expect(wheels).toHaveCount(1)
  await expect(wheels).not.toHaveAttribute('data-turning')
  // One text, with nothing left over it.
  expect(await wheels.evaluate((element) => [element.childNodes.length, element.firstChild!.nodeType])).toEqual([1, 3])
})

test('nothing moves for a reader who asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(ESSAY)
  const slot = slotOf(page, 1)
  await expect(slot).toHaveAttribute('data-live', 'true')
  await expect(slot).not.toHaveAttribute('data-print')
  const running = () => page.evaluate(() => document.getAnimations().filter(({ playState }) => playState === 'running').length)
  expect(await running()).toBe(0)
  await handleOf(page, 1).press('ArrowRight')
  expect(await running()).toBe(0)
  await slot.getByRole('button', { name: 'Reset' }).click()
  expect(await running()).toBe(0)
  await expect(slot.locator('.stage-old')).toHaveCount(0)
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('every drawing is simply there', async ({ page }) => {
    await page.goto(ESSAY)
    for (const n of [1, 4, 7]) await expect(slotOf(page, n).locator('.stage-layout:visible')).toHaveCSS('opacity', '1')
  })
})
