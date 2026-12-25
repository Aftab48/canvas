import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './test'

const ESSAY = '/lab/placeholder'
const PAGES = ['/', '/about', ESSAY, '/404']
const THEMES = ['paper', 'blueprint'] as const

const css = readFileSync('styles/tokens.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const TOKENS = [...new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map(([, name]) => name!))]

const setTheme = (page: Page, theme?: string) =>
  page.evaluate((name) => {
    if (name) document.documentElement.dataset.theme = name
    else delete document.documentElement.dataset.theme
  }, theme)

/** What every token comes to on <html>. */
const tokens = (page: Page): Promise<Record<string, string>> =>
  page.evaluate((names) => {
    const style = getComputedStyle(document.documentElement)
    return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name).trim()]))
  }, TOKENS)

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const v = parseInt(hex.slice(at, at + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

test.describe('themes', () => {
  test('a dark system gets the blueprint values, and a choice in the switch beats the system', async ({ page }) => {
    await page.goto('/')
    await page.emulateMedia({ colorScheme: 'light' })
    await setTheme(page)
    const paper = await tokens(page)
    await setTheme(page, 'blueprint')
    const blueprint = await tokens(page)
    expect(blueprint).not.toEqual(paper)

    await page.emulateMedia({ colorScheme: 'dark' })
    await setTheme(page)
    expect(await tokens(page), 'the two blueprint blocks in tokens.css should agree').toEqual(blueprint)
    await setTheme(page, 'paper')
    expect(await tokens(page)).toEqual(paper)
  })

  test('every text and line colour reads against its page', async ({ page }) => {
    await page.goto('/')
    for (const theme of THEMES) {
      await setTheme(page, theme)
      const t = await tokens(page)
      for (const name of ['--ink', '--ink-soft', '--fault', '--pass', '--kind-1', '--kind-2', '--kind-3'])
        expect(contrast(t[name]!, t['--paper']!), `${name} in ${theme}`).toBeGreaterThanOrEqual(4.7)
      expect(contrast(t['--on-signal']!, t['--signal']!)).toBeGreaterThanOrEqual(7)
    }
  })
})

test('reduced motion sets every duration to nothing', async ({ page }) => {
  await page.goto('/')
  const durations = async () => Object.entries(await tokens(page)).filter(([name]) => name.startsWith('--t-'))
  for (const [name, value] of await durations()) expect(parseFloat(value), name).toBeGreaterThan(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [name, value] of await durations()) expect(parseFloat(value), name).toBe(0)
})

test.describe('type', () => {
  test('a page preloads the two fonts of its text, an essay the italic of its captions too, and every face arrives', async ({ page }) => {
    const preloaded = () =>
      page
        .locator('link[rel="preload"][as="font"]')
        .evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href.split('/').pop()!.split('.')[0]).sort())
    await page.goto('/', { waitUntil: 'networkidle' })
    expect(await preloaded()).toEqual(['barlow-condensed-600', 'literata-400'])
    await page.goto(ESSAY, { waitUntil: 'networkidle' })
    expect(await preloaded()).toEqual(['barlow-condensed-600', 'literata-400', 'literata-400-italic'])
    const faces = await page.evaluate(() =>
      [...document.fonts]
        .filter(({ status, family }) => status === 'loaded' && !family.includes('Fallback'))
        .map(({ family, weight, style }) => `${family.replaceAll('"', '')} ${weight} ${style}`),
    )
    for (const face of [
      'Literata 400 normal',
      'Literata 400 italic',
      'Barlow 500 normal',
      'Barlow 600 normal',
      'Barlow Condensed 600 normal',
      'Barlow Semi Condensed 400 normal',
      'Barlow Semi Condensed 500 normal',
      'Barlow Semi Condensed 600 normal',
    ])
      expect(faces).toContain(face)
  })

  test('a readout has its rupee sign and figures of one width', async ({ page }) => {
    await page.goto(ESSAY, { waitUntil: 'networkidle' })
    const widths = await page.evaluate(async () => {
      const readouts = document.querySelector('.figure-readouts')!
      readouts.insertAdjacentHTML('beforeend', '<p class="readout"><output id="probe"></output></p>')
      const probe = document.querySelector<HTMLElement>('#probe')!
      const width = (text: string) => {
        probe.textContent = text
        return probe.getBoundingClientRect().width
      }
      await document.fonts.load('600 17px "Barlow Rupee"', '₹')
      return { ones: width('₹1,111'), eights: width('₹8,888') }
    })
    expect(widths.ones).toBeGreaterThan(0)
    expect(Math.abs(widths.ones - widths.eights)).toBeLessThan(0.1)
    const rupee = await page.evaluate(() => [...document.fonts].find(({ family }) => /^"?Barlow Rupee"?$/.test(family))!.status)
    expect(rupee).toBe('loaded')
  })
})

test.describe('at 360 px', () => {
  test.beforeEach(({ page }) => page.setViewportSize({ width: 360, height: 740 }))

  for (const path of PAGES)
    test(`${path} has no text under 12 px and no control under 44 px`, async ({ page }) => {
      await page.goto(path)
      const { small, tight } = await page.evaluate(() => {
        const seen = (element: Element) => element.checkVisibility()
        const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        const small: string[] = []
        for (let node = words.nextNode(); node; node = words.nextNode()) {
          const parent = node.parentElement!
          if (!node.textContent!.trim() || !seen(parent) || parent.closest('script, style, noscript')) continue
          if (parseFloat(getComputedStyle(parent).fontSize) < 12) small.push(node.textContent!)
        }
        // A link inside a sentence is as tall as its line. Everything else has to be big enough for a thumb.
        const controls = 'button, select, input, .site-header a, .contents a, .sources a, .essay-nav a, .not-found a'
        const tight = [...document.querySelectorAll(controls)]
          .filter(seen)
          .map((element) => ({ name: element.textContent, box: element.getBoundingClientRect() }))
          .filter(({ box }) => box.width < 43.9 || box.height < 43.9)
          .map(({ name, box }) => `${name}: ${box.width} by ${box.height}`)
        return { small, tight }
      })
      expect(small).toEqual([])
      expect(tight).toEqual([])
    })

  test('the stage runs edge to edge and is at least 300 px tall', async ({ page }) => {
    await page.goto(ESSAY)
    const stage = (await page.locator('.figure-stage').first().boundingBox())!
    const visible = await page.evaluate(() => document.documentElement.clientWidth)
    expect(stage.x).toBeCloseTo(0, 0)
    expect(stage.width).toBeCloseTo(visible, 0)
    expect(stage.height).toBeGreaterThanOrEqual(300)
  })
})

test('text and figures share one left edge at every width, and notes move into the margin at 1100 px', async ({ page }) => {
  await page.goto(ESSAY)
  const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!
  for (const [width, block] of [
    [360, 328],
    [800, 620],
    [1100, 880],
    [1280, 880],
  ] as const) {
    await page.setViewportSize({ width, height: 900 })
    const title = await box('h1')
    for (const selector of ['.site-name', '.essay-byline', '.essay-body > p', '.essay-body > h2', '.figure', '.figure-caption', '.slider', '.sources'])
      expect((await box(selector)).x, `${selector} at ${width}`).toBeCloseTo(title.x, 0)
    // A scrollbar that is always on show takes its width out of the 360.
    expect(Math.abs((await box('.figure')).width - block)).toBeLessThanOrEqual(width < 700 ? 17 : 1)

    const paragraph = await box('.essay-body > p:has(+ .note)')
    const note = await box('.essay-body > .note')
    if (width < 1100) {
      expect(note.y).toBeGreaterThan(paragraph.y + paragraph.height)
      continue
    }
    expect(paragraph.width).toBeLessThanOrEqual(620)
    expect(note.x).toBeCloseTo(title.x + 640, 0)
    expect(note.y).toBeCloseTo(paragraph.y, 0)
    expect((await box('.figure-readouts')).x).toBeCloseTo(note.x, 0)
  }
})

for (const theme of THEMES)
  test(`focus shows as a yellow ring with an ink outline in ${theme}`, async ({ page }) => {
    await page.goto(ESSAY, { waitUntil: 'networkidle' })
    await setTheme(page, theme)
    const { '--signal': signal, '--ink': ink } = await tokens(page)
    const rgb = (hex: string) => `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(', ')})`
    await page.keyboard.press('Tab')
    for (const control of await page.locator('a[href], button, select, input').all()) {
      const looks = () =>
        control.evaluate((element) =>
          [null, '::before'].map((part) => {
            const { outlineColor, outlineStyle, outlineWidth, boxShadow } = getComputedStyle(element, part)
            return { outline: `${outlineStyle} ${outlineWidth} ${outlineColor}`, boxShadow }
          }),
        )
      const name = await control.evaluate((element) => element.outerHTML.slice(0, 80))
      if ((await control.getAttribute('type')) === 'range') {
        // The ring is on the thumb, whose style a script can't read, so compare pictures.
        await control.evaluate((element) => element.blur())
        const before = await control.screenshot()
        await control.focus()
        expect((await control.screenshot()).equals(before), name).toBe(false)
        continue
      }
      await control.focus()
      const ring = (await looks()).find(({ outline }) => outline === `solid 3px ${rgb(signal!)}`)
      expect(ring, name).toBeDefined()
      expect(ring!.boxShadow, name).toContain(rgb(ink!))
    }
  })
