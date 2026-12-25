// Takes the share images, the pictures that a chat puts beside a link to the site. `npm run share` makes a lab build,
// and this serves it, photographs every card under /lab/share/ into public/share/ and stops the server.
//
// The live host builds without a browser, so the images are made here and committed. Run it when an essay gets its page,
// and again when a title or a signature figure changes. Look at the pictures before you commit them.
import { chromium } from '@playwright/test'
import { mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { serve } from './serve-out.mjs'

const ROOT = join(import.meta.dirname, '..')
const IMAGES = join(ROOT, 'public', 'share')
const names = readdirSync(join(ROOT, 'out', 'lab', 'share')).map((file) => file.replace(/\.html$/, ''))

mkdirSync(IMAGES, { recursive: true })
const server = await serve(0)
const browser = await chromium.launch()
try {
  // A card is 600 by 315 px, and two dots to the pixel make that 1200 by 630. A light system gives the paper theme.
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2, colorScheme: 'light' })
  for (const name of names) {
    await page.goto(`http://127.0.0.1:${server.address().port}/lab/share/${name}`, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    await page.locator('.share-card').screenshot({ path: join(IMAGES, `${name}.png`) })
    console.log(`public/share/${name}.png`)
  }
} finally {
  await browser.close()
  server.close()
}
