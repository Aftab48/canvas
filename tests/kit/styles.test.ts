import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

/** Every selector of the stylesheets, without comments. */
const selectors = readdirSync('styles')
  .filter((file) => file.endsWith('.css'))
  .flatMap((file) =>
    [...readFileSync(`styles/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{/g)].map(([, selector]) => selector!.trim()),
  )

it('no rule takes in anything at all that comes after a sibling, because a mark that comes or goes would then restyle its whole stage', () => {
  expect(selectors.length).toBeGreaterThan(200)
  expect(selectors.filter((selector) => /[+~]\s*\*\s*(?:,|$)/.test(selector))).toEqual([])
})
