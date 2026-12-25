import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, it } from 'vitest'

// The build ends with a script behind this check. If the check were wrong the site would ship with Next's own code,
// and nothing would say so.
it('tells a script that was started from one that was imported, through a symbolic link as well', () => {
  const folder = mkdtempSync(join(tmpdir(), 'canvas-'))
  const [real, link] = [join(folder, 'real'), join(folder, 'link')]
  mkdirSync(real)
  symlinkSync(real, link, 'junction')
  const helper = pathToFileURL(join(import.meta.dirname, '..', 'scripts', 'is-main.mjs')).href
  writeFileSync(join(real, 'a.mjs'), `import { isMain } from '${helper}'\nconsole.log(isMain(import.meta))`)
  writeFileSync(join(real, 'b.mjs'), `import './a.mjs'`)
  const run = (path: string) => spawnSync(process.execPath, [path], { encoding: 'utf8' }).stdout.trim()
  try {
    expect([join(real, 'a.mjs'), join(link, 'a.mjs'), join(link, 'b.mjs')].map(run)).toEqual(['true', 'true', 'false'])
  } finally {
    unlinkSync(link)
    rmSync(folder, { recursive: true })
  }
})
