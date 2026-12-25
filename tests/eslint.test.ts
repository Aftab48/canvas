import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const eslint = new ESLint({ cwd: `${import.meta.dirname}/..` })

/** The messages about strings/en that a file with this code gets. */
async function complaints(code: string, filePath = 'kit/Example.tsx') {
  const [result] = await eslint.lintText(code, { filePath })
  return result!.messages.map(({ message }) => message).filter((message) => message.startsWith('Import words by name'))
}

describe('imports of strings/en', () => {
  it.each([
    `import * as words from '@/strings/en'\nexport const label = words.kit.reset\n`,
    `import words from '@/strings/en'\nexport const label = words\n`,
    `import words, { kit } from '@/strings/en'\nexport const label = [words, kit]\n`,
    `import * as words from '../strings/en'\nexport const label = words.kit.reset\n`,
    `import * as words from '../strings/en.ts'\nexport const label = words.kit.reset\n`,
    `export * from '@/strings/en'\n`,
    `export const words = import('@/strings/en')\n`,
  ])('refuses %j', async (code) => {
    expect(await complaints(code)).toHaveLength(1)
  })

  it.each(['app/x/page.tsx', 'kit/Stage.tsx', 'content/qr-code/figures/1-scratch.tsx', 'islands/term.ts'])(
    'refuses them in %s',
    async (file) => {
      expect(await complaints(`import * as words from '@/strings/en'\nexport const label = words\n`, file)).toHaveLength(1)
    },
  )

  it('allows names, and other files', async () => {
    const code = `import { kit, site as words } from '@/strings/en'\nimport * as qr from '@/lib/qr/encode'\nexport const all = [kit, words, qr]\n`
    expect(await complaints(code)).toEqual([])
  })
})
