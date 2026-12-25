import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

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
