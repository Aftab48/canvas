import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@': import.meta.dirname } },
  // The narrow include also keeps Vitest out of .local, .worktrees, out and e2e.
  // A few tests start a linter or a bundler, which can take seconds on a cold machine, so the limit is generous.
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30000 },
})
