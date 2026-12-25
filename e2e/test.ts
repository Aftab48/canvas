import { test as base } from '@playwright/test'

export { expect } from '@playwright/test'

/** Playwright's test, except that any console error, warning or uncaught exception on the page fails it. */
export const test = base.extend<{ cleanConsole: void }>({
  cleanConsole: [
    async ({ page }, run) => {
      const problems: string[] = []
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) problems.push(message.text())
      })
      page.on('pageerror', (error) => problems.push(String(error)))
      await run()
      base.expect(problems, 'the console should stay clean').toEqual([])
    },
    { auto: true },
  ],
})
