// Runs another npm script with the lab pages switched on: `npm run build:lab` is `npm run build`, so a lab build goes
// through exactly the steps of the live one. `CANVAS_LAB=1 npm run build` would not work in the Windows prompt.
import { spawnSync } from 'node:child_process'

const npm = process.env.npm_execpath
if (!npm) throw new Error('Run this through npm: npm run build:lab or npm run dev:lab')
const [script, ...options] = process.argv.slice(2)
const { status } = spawnSync(process.execPath, [npm, 'run', script, '--', ...options], {
  stdio: 'inherit',
  env: { ...process.env, CANVAS_LAB: '1' },
})
process.exit(status ?? 1)
