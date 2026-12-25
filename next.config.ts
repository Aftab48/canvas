import createMDX from '@next/mdx'
import type { NextConfig } from 'next'

const lab = process.env.CANVAS_LAB === '1'

const config: NextConfig = {
  output: 'export',
  // Files named page.lab.tsx are pages only in a lab build. The live site never has them.
  pageExtensions: lab ? ['lab.tsx', 'tsx', 'ts'] : ['tsx', 'ts'],
  // Without this, a lockfile higher up the disk can make Next pick the wrong root.
  turbopack: { root: import.meta.dirname },
  // Stop `next dev` and `next build` writing an AGENTS.md or pausing on upgrade reminders.
  agentRules: false,
  experimental: { agentUpgrade: false },
}

export default createMDX()(config)
