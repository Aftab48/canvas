import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@': import.meta.dirname } },
  // The narrow include also keeps Vitest out of .local, .worktrees, out and e2e.
  test: { include: ['tests/**/*.test.ts'] },
})
