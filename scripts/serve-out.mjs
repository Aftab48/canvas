// Serves the built site in out/ the way Vercel does with the settings in vercel.json: /about is about.html,
// /about.html and /about/ redirect to it, an unknown address gets 404.html with status 404, and the cache headers
// come from vercel.json itself. Usage: node scripts/serve-out.mjs [port], or set CANVAS_PORT.
import { createReadStream, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, sep } from 'node:path'
import { isMain } from './is-main.mjs'

/**
 * The one place the port is set. The end-to-end tests read it as well, so work in two folders at once needs only
 * another CANVAS_PORT in one of them. The budget check takes any free port and never collides.
 */
export const PORT = Number(process.env.CANVAS_PORT || 4310)

const ROOT = join(import.meta.dirname, '..', 'out')

const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  // No charset: Vercel sends none for this one, and the file names its own.
  '.xml': 'application/xml',
}

const HEADERS = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'vercel.json'), 'utf8')).headers.map(
  // ponytail: reads a source as a plain regular expression, which holds while vercel.json uses only (.*) and no :names.
  ({ source, headers }) => ({ source: new RegExp(`^${source}$`), headers }),
)

const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false

/** The file in out/ that answers a decoded path such as /about, or null. */
export function fileFor(path) {
  if (path.includes('\0')) return null
  const base = join(ROOT, path)
  if (base !== ROOT && !base.startsWith(ROOT + sep)) return null
  return [base, base.replace(/[\\/]$/, '') + '.html', join(base, 'index.html')].find(isFile) ?? null
}

/** Where cleanUrls and trailingSlash: false send an address, or null if it is already in its one right form. */
function redirect(path) {
  const clean = path.replace(/\/(?:index(?:\.html)?\/?)?$/, '').replace(/\.html$/, '') || '/'
  return clean === path ? null : clean
}

/** Starts the server and resolves once it is listening. */
export function serve(port = PORT) {
  const server = createServer((request, response) => {
    let path, search
    try {
      ;({ pathname: path, search } = new URL(request.url ?? '/', 'http://localhost'))
      path = decodeURIComponent(path)
    } catch {
      response.writeHead(400).end()
      return
    }
    const elsewhere = redirect(path)
    if (elsewhere) {
      response.writeHead(308, { location: encodeURI(elsewhere) + search }).end()
      return
    }
    const found = fileFor(path)
    const file = found ?? join(ROOT, '404.html')
    if (!isFile(file)) {
      response.writeHead(404, { 'content-type': 'text/plain' }).end('Nothing is built. Run npm run build first.')
      return
    }
    response.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream')
    // Vercel's default, which makes a browser check a page again every time.
    response.setHeader('cache-control', 'public, max-age=0, must-revalidate')
    for (const { source, headers } of HEADERS)
      if (source.test(path)) for (const { key, value } of headers) response.setHeader(key, value)
    response.writeHead(found ? 200 : 404)
    if (request.method === 'HEAD') response.end()
    else createReadStream(file).pipe(response)
  })
  return new Promise((done, fail) => {
    server.once('error', fail)
    server.listen(port, '127.0.0.1', () => done(server))
  })
}

if (isMain(import.meta)) {
  const port = Number(process.argv[2] ?? PORT)
  await serve(port)
  console.log(`Serving out/ at http://127.0.0.1:${port}`)
}
