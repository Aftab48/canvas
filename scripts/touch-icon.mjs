// Draws the icon that an iPhone puts on its home screen, app/apple-icon.png, from the site's own mark in app/icon.svg.
// Next links it on every page. Run `node scripts/touch-icon.mjs` when the mark changes, look at the picture and commit it:
// the live host builds without a browser.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const APP = join(import.meta.dirname, '..', 'app')
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 180, height: 180 } })
  await page.setContent(readFileSync(join(APP, 'icon.svg'), 'utf8'))
  // The phone cuts the corners off and shows black through any hole. So the paper runs to the edges, and the square drawn
  // round the mark goes, because the edge of the tile takes its place.
  await page.evaluate(() => {
    const paper = document.querySelector('rect')
    document.body.style.cssText = `margin: 0; background: ${paper.getAttribute('fill')}`
    paper.remove()
    document.querySelector('svg').style.display = 'block'
  })
  await page.screenshot({ path: join(APP, 'apple-icon.png') })
} finally {
  await browser.close()
}
