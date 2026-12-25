// Serves the built site in out/ the way the live host does: /about is about.html, and an unknown
// address gets 404.html with status 404. Usage: node scripts/serve-out.mjs [port]
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

export const PORT = 4310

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
  '.xml': 'application/xml; charset=utf-8',
}

const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false

function resolve(url) {
  let path
  try {
    path = decodeURIComponent(new URL(url, 'http://localhost').pathname)
  } catch {
    return null
  }
  if (path.includes('\0')) return null
  const base = join(ROOT, path)
  if (base !== ROOT && !base.startsWith(ROOT + sep)) return null
  return [base, base.replace(/[\\/]$/, '') + '.html', join(base, 'index.html')].find(isFile) ?? null
}

/** Starts the server and resolves once it is listening. */
export function serve(port = PORT) {
  const server = createServer((request, response) => {
    const found = resolve(request.url ?? '/')
    const file = found ?? join(ROOT, '404.html')
    if (!isFile(file)) {
      response.writeHead(404, { 'content-type': 'text/plain' }).end('Nothing is built. Run npm run build first.')
      return
    }
    response.writeHead(found ? 200 : 404, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    if (request.method === 'HEAD') response.end()
    else createReadStream(file).pipe(response)
  })
  return new Promise((done, fail) => {
    server.once('error', fail)
    server.listen(port, '127.0.0.1', () => done(server))
  })
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.argv[2] ?? PORT)
  await serve(port)
  console.log(`Serving out/ at http://127.0.0.1:${port}`)
}
