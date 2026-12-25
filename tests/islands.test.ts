import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { brokenLinks, bundle, esm, isLeftover, rewriteHtml, withImports } from '../scripts/islands.mjs'

// Two pages exactly as `next build` wrote them, before the islands step touched them.
const samples = join(import.meta.dirname, 'samples')
const contents = readFileSync(join(samples, 'contents.html'), 'utf8')
const prose = readFileSync(join(samples, 'prose-about-tags.html'), 'utf8')

const ENTRY = '<script data-needs="/_islands/entry-abc.js">start()</script>'
const options = { head: ENTRY, needs: { 'placeholder/1': ['/_islands/1-slide.js', '/_islands/shared.js'] } }

const bodyOf = (html: string) => /<body>[\s\S]*<\/body>/.exec(html)![0]

describe('rewriteHtml', () => {
  it.each([
    ['the contents page', contents],
    ['a page about tags', prose],
  ])('leaves %s with the entry, ahead of the stylesheet, the theme script and no other', (_, html) => {
    expect(html).toContain('__next_f')
    const page = rewriteHtml(html, options)
    const scripts = [...page.matchAll(/<script[^>]*>/g)].map(([tag]) => tag)
    expect(scripts).toEqual(['<script data-needs="/_islands/entry-abc.js">', '<script>'])
    expect(page).toContain(`${ENTRY}<link rel="stylesheet"`)
    expect(page).toContain("localStorage.getItem('canvas-theme')")
    expect(page).not.toMatch(/__next_[fr]\b(?!\.push\(\[1,&quot;not real)|TURBOPACK|noModule|<link[^>]* as="script"/)
  })

  it('keeps everything that is not a script', () => {
    const page = rewriteHtml(contents, options)
    expect(page.match(/<link rel="stylesheet"[^>]*>|<meta[^>]*>|<title>.*?<\/title>|<noscript>.*?<\/noscript>/g)).toEqual(
      contents.match(/<link rel="stylesheet"[^>]*>|<meta[^>]*>|<title>.*?<\/title>|<noscript>.*?<\/noscript>/g),
    )
    expect(bodyOf(page)).toBe(bodyOf(contents).replace(/<script.*?<\/script>/gs, ''))
  })

  it('leaves tags alone when they are words in the prose, and lists files only on real slots', () => {
    const page = rewriteHtml(prose, options)
    const paragraphs = /<h1>Prose about tags[\s\S]*?<\/pre>/.exec(prose)![0]
    expect(paragraphs).toContain('&lt;script src=')
    expect(page).toContain(paragraphs)
    expect(page.indexOf(ENTRY)).toBeLessThan(page.indexOf('<body>'))
    expect(bodyOf(page).match(/data-needs="[^"]*"/g)).toEqual(['data-needs="/_islands/1-slide.js /_islands/shared.js"'])
  })

  it('stops the build rather than guess', () => {
    const withScript = (script: string) => contents.replace('</body>', () => `${script}</body>`)
    // React writes this kind when it means to move content into place with a script, which would then never happen.
    expect(() => rewriteHtml(withScript('<script>$RC("B:0","S:0")</script>'), options)).toThrow('does not know')
    expect(() => rewriteHtml(withScript('<script src="/stats.js"></script>'), options)).toThrow('does not know')
    expect(() => rewriteHtml(contents.replaceAll('canvas-theme', ''), options)).toThrow()
    expect(() => rewriteHtml(prose, { head: ENTRY, needs: {} })).toThrow('Figure placeholder/1 has no code')
  })

  it('keeps structured data, which is not code', () => {
    const data = '<script type="application/ld+json">{"@type":"Article"}</script>'
    expect(rewriteHtml(contents.replace('</body>', `${data}</body>`), options)).toContain(data)
  })
})

it('finds links into the site that lead nowhere', () => {
  const html =
    '<a href="/about">a</a><a href="/gone?x=1&amp;y=2#z">b</a><a href="#sources">c</a><img src="still.png"/>' +
    '<a href="https://example.com/gone">d</a><a href="mailto:a@example.com">e</a><link href="https://canvas.aftabalam.tech/old"/>'
  const exists = (path: string) => ['/about', '/qr-code.html'].includes(path)
  expect(brokenLinks(html, '/qr-code.html', exists)).toEqual([
    '/gone?x=1&y=2#z',
    'still.png',
    'https://canvas.aftabalam.tech/old',
  ])
})

it('removes only the files Next left for its own scripts', () => {
  const all = [
    '/index.html',
    '/index.txt',
    '/robots.txt',
    '/sitemap.xml',
    '/feed.xml',
    '/__next._tree.txt',
    '/404/__next.$d$slug/__PAGE__.txt',
    '/_not-found.html',
    '/_next/static/chunks/a.js',
    '/_next/static/chunks/a.css',
    '/_next/static/media/font.woff2',
    '/images/still.png',
  ]
  expect(all.filter((path) => !isLeftover(path, all))).toEqual([
    '/index.html',
    '/robots.txt',
    '/sitemap.xml',
    '/feed.xml',
    '/_next/static/chunks/a.css',
    '/_next/static/media/font.woff2',
    '/images/still.png',
  ])
})

it('gives each figure its own words out of the one strings file', async () => {
  const folder = join(samples, 'strings')
  const chunks = await bundle({ input: join(folder, 'entry.ts'), strings: join(folder, 'en.ts'), ...esm })
  const codeOf = (name: string) => {
    const chunk = chunks.find(({ facadeModuleId }) => facadeModuleId?.endsWith(name))
    return withImports(chunk, chunks).map((file) => chunks.find(({ fileName }) => fileName === file)!.code).join('\n')
  }
  const words = (code: string) => code.match(/Words of (?:the )?\w+|DateTimeFormat/g)?.sort()
  expect(words(codeOf('first.ts'))).toEqual(['Words of both', 'Words of the first'])
  expect(words(codeOf('second.ts'))).toEqual(['DateTimeFormat', 'Words of both', 'Words of the second'])
  expect(words(codeOf('entry.ts'))).toBeUndefined()
})
