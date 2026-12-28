import { test as base } from '@playwright/test'

export { expect } from '@playwright/test'

/**
 * WebKit guesses that a preload was for nothing when it is still on its way three seconds after the page has loaded.
 * The tests that hold the site's own scripts back cause that, and on a slow machine they hold them for that long.
 */
const HELD_BACK = /^The resource \S+\/_islands\/\S+ was preloaded using link preload but not used/

/**
 * Playwright's test, with two differences. Any console error, warning or uncaught exception on the page fails it. And the
 * figures are there from the start: neither their first print nor the small moves of an untouched handle can get between a
 * test and what it measures. A test of those asks for them with `test.use({ entrance: true })`.
 */
export const test = base.extend<{ cleanConsole: void; entrance: boolean; printed: void }>({
  entrance: [false, { option: true }],
  printed: [
    async ({ page, entrance }, run) => {
      if (!entrance)
        await page.addInitScript(() =>
          addEventListener('DOMContentLoaded', () => {
            for (const slot of document.querySelectorAll<HTMLElement>('[data-figure]')) Object.assign(slot.dataset, { print: 'printed', touched: '' })
          }),
        )
      await run()
    },
    { auto: true },
  ],
  cleanConsole: [
    async ({ page }, run) => {
      const problems: string[] = []
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type()) && !HELD_BACK.test(message.text())) problems.push(message.text())
      })
      page.on('pageerror', (error) => problems.push(String(error)))
      await run()
      base.expect(problems, 'the console should stay clean').toEqual([])
    },
    { auto: true },
  ],
})
