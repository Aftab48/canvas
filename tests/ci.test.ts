import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { version } from '@playwright/test/package.json'

it('CI runs in the image of the Playwright version that is installed', () => {
  const workflow = readFileSync(join(import.meta.dirname, '..', '.github', 'workflows', 'ci.yml'), 'utf8')
  // An image holds the browsers of one version only. With another version of the package they are not found.
  const images = [...workflow.matchAll(/mcr\.microsoft\.com\/playwright:(\S+)/g)].map(([, tag]) => tag)
  expect(images).toEqual([`v${version}-noble`])
})
