import { readdirSync, readFileSync } from 'node:fs'
import ts from 'typescript'
import { expect, it } from 'vitest'
import * as formatters from '@/kit/format'

const readme = readFileSync('kit/README.md', 'utf8').replaceAll('\r\n', '\n')

it('the README’s example is the figure on the demo page, which the end-to-end tests run', () => {
  const [, example] = /## A complete example[\s\S]*?```tsx\n([\s\S]*?)```/.exec(readme)!
  expect(example).toBe(readFileSync('app/lab/kit/figures/8-fill-the-jar.tsx', 'utf8').replaceAll('\r\n', '\n'))
})

it('the README names every component of the kit', () => {
  const names = readdirSync('kit')
    .filter((file) => file.endsWith('.tsx'))
    .map((file) => file.replace('.tsx', ''))
  // One is for pages that hold figures, one prints a value for the controls, and one is a Mark that has a place.
  const inside = ['FigureSlot', 'StandingMark', 'Value']
  for (const name of names.filter((one) => !inside.includes(one))) expect(readme, name).toMatch(new RegExp(`\`<?${name}\\b`))
})

/** Every word that the README's text sets as code. */
const named = new Set([...readme.replace(/```[\s\S]*?```/g, '').matchAll(/`([^`]+)`/g)].flatMap(([, code]) => code!.match(/[\w-]+/g) ?? []))

it('the README names every formatter', () => {
  expect(Object.keys(formatters).filter((name) => !named.has(name))).toEqual([])
})

it('the README names every prop of every component', () => {
  const missing: string[] = []
  let count = 0
  for (const folder of ['kit', 'kit/objects'])
    for (const file of readdirSync(folder).filter((name) => name.endsWith('.tsx'))) {
      const source = ts.createSourceFile(file, readFileSync(`${folder}/${file}`, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
      for (const statement of source.statements.filter(ts.isInterfaceDeclaration))
        for (const member of statement.members) {
          const prop = member.name!.getText()
          count++
          // Children are what the examples show, and these two are for the kit's own dimension lines.
          if (!named.has(prop) && !['children', 'toX', 'toY'].includes(prop)) missing.push(`${file}: ${prop}`)
        }
    }
  expect(count).toBeGreaterThan(100)
  expect(missing).toEqual([])
})
