// Runs after `next build`. Next has written every page as finished HTML, along with about 137 kB of its own browser
// code that this site does not need. This step bundles islands/ into out/_islands/, takes Next's scripts out of every
// page, puts the one that starts the islands in, deletes the files nothing uses any more and checks that no link broke.
import { mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { gzipSync } from 'node:zlib'
import { rolldown } from 'rolldown'
import { isMain } from './is-main.mjs'
import { fileFor } from './serve-out.mjs'

const ROOT = join(import.meta.dirname, '..')
const OUT = join(ROOT, 'out')
const SITE = 'https://canvas.aftabalam.tech'

/** The browsers Next itself builds for: https://nextjs.org/docs/architecture/supported-browsers */
const TARGET = ['chrome111', 'edge111', 'firefox111', 'safari16.4']

/**
 * Lets each chunk carry only the exports of `file` that it uses. A bundler puts a whole module in one chunk, so
 * without this every figure would download the words of all the others. The bundler is shown one small module per
 * export instead of the file. Each holds the full source, and the exports nobody asked it for are then dropped.
 */
export function splitByExport(file) {
  const parts = `${file}?only=`
  return {
    name: 'split-by-export',
    resolveId: (id) => (id.startsWith(parts) ? id : null),
    load(id) {
      if (id !== file && !id.startsWith(parts)) return null
      const source = readFileSync(file, 'utf8')
      const list = [...source.matchAll(/^export const (\w+)/gm)].map(
        ([, name]) => `export { ${name} } from ${JSON.stringify(parts + name)}`,
      )
      return { code: id === file ? list.join('\n') : source, moduleType: 'ts', moduleSideEffects: false }
    },
  }
}

/** Bundles `input` for the browser and returns the chunks. Used by tests/islands.test.ts as well, with a trial of its own. */
export async function bundle({ input, strings, ...output }) {
  const build = await rolldown({
    cwd: ROOT,
    input,
    platform: 'browser',
    resolve: { alias: { '@': ROOT } },
    transform: { target: TARGET, define: { 'process.env.NODE_ENV': '"production"' } },
    // Creating a date format or reading a property does nothing else, so an unused one can go. Without the second, words that
    // several figures of an essay share would travel with every figure on the site.
    treeshake: { propertyReadSideEffects: false, manualPureFunctions: ['Intl.DateTimeFormat'] },
    plugins: [splitByExport(strings)],
    onLog(level, log) {
      // Every figure starts with 'use client', which means something to Next and nothing here.
      if (level === 'warn' && log.code !== 'MODULE_LEVEL_DIRECTIVE') throw new Error(log.message)
    },
  })
  const { output: files } = await build.generate({ minify: true, ...output })
  await build.close()
  return files.filter((file) => file.type === 'chunk')
}

/** React goes in a file of its own, which stays in a reader's cache when an essay changes. */
export const esm = {
  format: 'esm',
  entryFileNames: '[name]-[hash].js',
  chunkFileNames: '[name]-[hash].js',
  hashCharacters: 'base36',
  codeSplitting: { groups: [{ name: 'react', test: /[\\/]node_modules[\\/](?:react|react-dom|scheduler)[\\/]/ }] },
}

/** The names of a chunk and of every chunk it imports, the chunk itself first. */
export function withImports(chunk, chunks) {
  const names = new Set([chunk.fileName])
  for (const name of names) for (const next of chunks.find((c) => c.fileName === name).imports) names.add(next)
  return [...names]
}

const isNextScript = (attributes, body) =>
  / src="\/_next\//.test(attributes) || / id="_R_"/.test(attributes) || /^\(?self\.__next_/.test(body)
const isThemeScript = (body) => body.includes("'canvas-theme'")

/**
 * Takes Next's scripts out of a page, writes `head` ahead of its stylesheet and lists each figure's files on its slot.
 * It goes that early because a script after a stylesheet waits for it, and the shell's files are the largest there are.
 *
 * A script that is neither Next's nor one of ours stops the build, because it means that Next or React has changed what
 * it writes, and guessing could leave a page broken.
 *
 * Plain patterns are safe here because React wrote the HTML. It escapes < > and " in all text and attributes, so a
 * <script> in an essay's prose is &lt;script&gt; in the file and never looks like a tag.
 */
export function rewriteHtml(html, { head, needs }) {
  let themes = 0
  const page = html
    .replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/g, (tag, attributes, body) => {
      if (isNextScript(attributes, body)) return ''
      if (isThemeScript(body)) themes += 1
      else if (!/ type="application\/ld\+json"/.test(attributes))
        throw new Error(
          `scripts/islands.mjs does not know this script: ${tag.slice(0, 200)}\n` +
            'If Next or React was upgraded, look at isNextScript in that file and save tests/samples again. ' +
            'If a page asked for this script, it has no place on this site. A name such as $RC or $RT means a Suspense boundary in a page.',
        )
      return tag
    })
    .replace(/<link\b[^>]*>/g, (tag) => (/ as="script"| rel="modulepreload"/.test(tag) ? '' : tag))
    .replace(/ data-figure="([^"]+)"/g, (attribute, id) => {
      if (!needs[id]) throw new Error(`Figure ${id} has no code. Its file must be named ${id.replace('/', '/figures/')}-<title>.tsx.`)
      return `${attribute} data-needs="${needs[id].join(' ')}"`
    })
  if (themes !== 1) throw new Error(`Expected one theme script in the page and found ${themes}`)
  if (!page.includes('</head>')) throw new Error('The page has no </head>')
  return page.replace(/<link rel="stylesheet"|<\/head>/, (tag) => head + tag)
}

/** Every address in a page's src and href that points into this site but has no file behind it. */
export function brokenLinks(html, page, exists) {
  const links = [...html.matchAll(/ (?:src|href)="([^"]*)"/g)].map(([, link]) => link.replaceAll('&amp;', '&'))
  return links.filter((link) => {
    const { origin, pathname } = new URL(link, SITE + page)
    return origin === SITE && !exists(decodeURIComponent(pathname))
  })
}

/** Next's own files that are useless once its scripts are gone: its code, the data it navigates with, a spare 404. */
export const isLeftover = (path, all) =>
  /^\/_next\/.*\.js$/.test(path) ||
  /\/__next\.[^/]*(?:\/.*)?\.txt$/.test(path) ||
  (path.endsWith('.txt') && all.includes(path.replace(/\.txt$/, '.html'))) ||
  path === '/_not-found.html'

const kB = (bytes) => `${(bytes / 1000).toFixed(1).padStart(6)} kB`
const gzip = (text) => gzipSync(text).length

async function main() {
  const strings = join(ROOT, 'strings', 'en.ts')
  const entry = process.env.CANVAS_LAB === '1' ? 'islands/entry.lab.ts' : 'islands/entry.ts'
  const chunks = await bundle({ input: { entry }, strings, ...esm })
  const [starter] = await bundle({ input: 'islands/shell.ts', strings, format: 'iife' })
  const url = (name) => `/_islands/${name}`

  const main = chunks.find((chunk) => chunk.isEntry)
  const shell = withImports(main, chunks)
  const needs = {}
  for (const chunk of chunks) {
    const [, slug, n] = /[\\/]([^\\/]+)[\\/]figures[\\/](\d+)-[^\\/]+$/.exec(chunk.facadeModuleId ?? '') ?? []
    if (slug) needs[`${slug}/${n}`] = withImports(chunk, chunks).filter((name) => !shell.includes(name))
  }
  const head = `<script data-needs="${shell.map(url).join(' ')}">${starter.code.trim()}</script>`
  const urls = Object.fromEntries(Object.entries(needs).map(([id, names]) => [id, names.map(url)]))

  const files = readdirSync(OUT, { withFileTypes: true, recursive: true })
  const pathOf = (file) => '/' + relative(OUT, join(file.parentPath, file.name)).replaceAll('\\', '/')
  const paths = files.filter((file) => file.isFile()).map(pathOf)
  const leftovers = paths.filter((path) => isLeftover(path, paths))
  for (const path of leftovers) rmSync(join(OUT, path))
  // Deepest first, so that a folder which held only empty folders goes too.
  for (const folder of files.filter((file) => file.isDirectory()).map(pathOf).sort((a, b) => b.length - a.length))
    if (readdirSync(join(OUT, folder)).length === 0) rmdirSync(join(OUT, folder))

  mkdirSync(join(OUT, '_islands'), { recursive: true })
  for (const { fileName, code } of chunks) writeFileSync(join(OUT, '_islands', fileName), code)

  const pages = paths.filter((path) => path.endsWith('.html') && !leftovers.includes(path))
  for (const page of pages) {
    const html = rewriteHtml(readFileSync(join(OUT, page), 'utf8'), { head, needs: urls })
    writeFileSync(join(OUT, page), html)
  }
  const broken = pages.flatMap((page) =>
    brokenLinks(readFileSync(join(OUT, page), 'utf8'), page, fileFor).map((link) => `${page} points to ${link}`),
  )
  if (broken.length > 0) throw new Error(`These links lead nowhere:\n  ${broken.join('\n  ')}`)

  const size = Object.fromEntries(chunks.map(({ fileName, code }) => [fileName, gzip(code)]))
  const total = (names) => names.reduce((sum, name) => sum + size[name], 0)
  console.log(`\nIslands: ${pages.length} pages rewritten, ${leftovers.length} of Next's files removed, every link checked`)
  console.log(`${kB(total(shell))}  shell, gzipped: ${shell.join(', ')}`)
  for (const [id, names] of Object.entries(needs)) console.log(`${kB(total(names))}  ${id}: ${names.join(', ')}`)
}

if (isMain(import.meta)) await main()
