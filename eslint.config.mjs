import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

/** Imports of strings/en, by the alias or by a relative path, that take the whole file: `* as`, a default, import(). */
const fromStrings = '[source.value=/strings\\u002Fen(\\.ts)?$/]'
const wholeStringsFile = [
  `ImportDeclaration${fromStrings} > :matches(ImportNamespaceSpecifier, ImportDefaultSpecifier)`,
  `ExportAllDeclaration${fromStrings}`,
  `ImportExpression${fromStrings}`,
].join(', ')

const usePlainElement = 'Pages are plain documents: write <a> or <img>. This keeps the shell small and every load a full one.'

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    rules: {
      // Links between pages are plain <a> elements on purpose.
      '@next/next/no-html-link-for-pages': 'off',
      '@next/next/no-img-element': 'off',
      'no-restricted-imports': [
        'error',
        {
          paths: ['next/link', 'next/image', 'next/script', 'next/dynamic'].map((name) => ({
            name,
            message: usePlainElement,
          })),
        },
      ],
    },
  },
  {
    files: ['{app,kit,content,islands}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Identifier[name="useId"]',
          message:
            'Next draws the page as one React tree, but in the browser each figure is its own, so useId gives another id there and React reports a mismatch. Build ids from the figure number and a local name.',
        },
        {
          selector: wholeStringsFile,
          message:
            "Import words by name, as in import { kit } from '@/strings/en'. Taking the whole file puts every figure's words into this figure's download.",
        },
      ],
    },
  },
  globalIgnores([
    '.local/**',
    '.worktrees/**',
    '.next/**',
    'out/**',
    'next-env.d.ts',
    'test-results/**',
    'playwright-report/**',
  ]),
])
