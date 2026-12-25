import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const readme = readFileSync('kit/README.md', 'utf8').replaceAll('\r\n', '\n')

it('the README’s example is the figure on the demo page, which the end-to-end tests run', () => {
  const [, example] = /## A complete example[\s\S]*?```tsx\n([\s\S]*?)```/.exec(readme)!
  expect(example).toBe(readFileSync('app/lab/kit/figures/8-fill-the-jar.tsx', 'utf8').replaceAll('\r\n', '\n'))
})

it('the README names every component of the kit', () => {
  const names = readdirSync('kit')
    .filter((file) => file.endsWith('.tsx'))
    .map((file) => file.replace('.tsx', ''))
  // One is for pages that hold figures, the other prints a value for the controls.
  const inside = ['FigureSlot', 'Value']
  for (const name of names.filter((one) => !inside.includes(one))) expect(readme, name).toMatch(new RegExp(`\`<?${name}\\b`))
})
