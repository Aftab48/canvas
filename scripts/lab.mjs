// Runs a Next command with the lab pages switched on: node scripts/lab.mjs build
// A plain `CANVAS_LAB=1 next build` would not work in the Windows command prompt.
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'

const next = createRequire(import.meta.url).resolve('next/dist/bin/next')
const { status } = spawnSync(process.execPath, [next, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, CANVAS_LAB: '1' },
})
process.exit(status ?? 1)
