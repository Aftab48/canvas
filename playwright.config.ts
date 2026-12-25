import { defineConfig, devices } from '@playwright/test'
import { PORT } from './scripts/serve-out.mjs'

const ci = Boolean(process.env.CI)
const baseURL = `http://127.0.0.1:${PORT}`

export default defineConfig({
  // Keeps Playwright out of .local, .worktrees, out and the unit tests.
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: ci ? [['list'], ['github']] : 'list',
  use: { baseURL, trace: 'on-first-retry' },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
    { name: 'pixel', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } } },
    { name: 'iphone', use: devices['iPhone 15'] },
  ],
  webServer: {
    command: 'npm run build:lab && npm run serve',
    url: baseURL,
    // A server left over from earlier may be serving an older build.
    reuseExistingServer: false,
    timeout: 240_000,
  },
})
