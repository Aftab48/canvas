import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { ORIGIN } from '@/app/_shell/metadata'
import { publishedEssays } from '@/content'
import { site } from '@/strings/en'
import { expect, test } from './test'

const ESSAYS = publishedEssays().map(({ slug }) => `/${slug}`)
/** Every page a reader may find. */
const PAGES = ['/', '/about', ...ESSAYS]

/** An address on the live site as a path on the test server. */
const local = (url: string) => {
  const { origin, pathname } = new URL(url)
  expect(origin).toBe(ORIGIN)
  return pathname
}

/** The text of every such element in an XML file, which has to parse. */
const read = (page: Page, xml: string, selector: string) =>
  page.evaluate(
    ([text, wanted]) => {
      const file = new DOMParser().parseFromString(text!, 'application/xml')
      if (file.querySelector('parsererror')) throw new Error('The file is not XML')
      return [...file.querySelectorAll(wanted!)].map((element) => element.textContent)
    },
    [xml, selector],
  )

test.describe('the about page', () => {
  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('reads in full', async ({ page }) => {
      await page.goto('/about')
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.aboutPage.title)
      await expect(page.locator('h1')).toHaveCount(1)
      const words = page.locator('.essay-body > *')
      expect(await words.count()).toBeGreaterThan(5)
      for (const block of await words.all()) await expect(block).toBeVisible()
    })
  })

  test('links to the portfolio, the code, the feed and the contents page', async ({ page, request }) => {
    await page.goto('/about')
    const links = await page.locator('main a').evaluateAll((all) => all.map((link) => link.getAttribute('href')))
    expect(links).toEqual(['https://aftabalam.tech', 'https://github.com/Aftab48/canvas', '/feed.xml', '/'])
    for (const link of links.filter((href) => href!.startsWith('/'))) expect((await request.get(link!)).status(), link!).toBe(200)
  })
})

for (const path of [...PAGES, '/404'])
  test(`the header of ${path} leads to the about page`, async ({ page, browserName }) => {
    await page.goto(path)
    const about = page.locator('.site-header').getByRole('link', { name: site.about, exact: true })
    // Safari leaves links out of the Tab order unless the reader turns them on in its settings.
    if (browserName === 'webkit') await about.click()
    else {
      await page.keyboard.press('Tab')
      await page.keyboard.press('Tab')
      await expect(about).toBeFocused()
      await page.keyboard.press('Enter')
    }
    await expect(page).toHaveURL('/about')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.aboutPage.title)
  })

test('every page says what it is, once, and its picture is a PNG of 1200 by 630', async ({ page, request }) => {
  const titles = new Set<string>()
  for (const path of PAGES) {
    await page.goto(path)
    const head = await page.evaluate(() => {
      const all = (selector: string, attribute: string) =>
        [...document.head.querySelectorAll(selector)].map((element) => element.getAttribute(attribute) ?? '')
      return {
        titles: [...document.head.querySelectorAll('title')].map(({ textContent }) => textContent),
        descriptions: all('meta[name="description"]', 'content'),
        canonicals: all('link[rel="canonical"]', 'href'),
        feeds: all('link[rel="alternate"][type="application/rss+xml"]', 'href'),
        robots: all('meta[name="robots"]', 'content'),
        cards: all('meta[name="twitter:card"]', 'content'),
        graph: [...document.head.querySelectorAll('meta[property^="og:"], meta[property^="article:"]')].map((element) => [
          element.getAttribute('property')!,
          element.getAttribute('content')!,
        ]),
      }
    })
    expect(head.titles, path).toHaveLength(1)
    titles.add(head.titles[0]!)
    expect(head.descriptions, path).toHaveLength(1)
    expect(head.descriptions[0], path).toMatch(/^[A-Z].{20,160}\.$/)
    expect(head.canonicals.map(local), path).toEqual([path])
    expect(head.feeds.map(local), path).toEqual(['/feed.xml'])
    expect(head.robots, path).toEqual([])
    expect(head.cards, path).toEqual(['summary_large_image'])

    const graph = Object.fromEntries(head.graph)
    expect(head.graph, `${path} says each thing once`).toHaveLength(Object.keys(graph).length)
    const essay = ESSAYS.includes(path)
    expect(graph, path).toMatchObject({
      'og:type': essay ? 'article' : 'website',
      'og:site_name': site.name,
      'og:description': head.descriptions[0],
      'og:image:width': '1200',
      'og:image:height': '630',
      'og:image:alt': expect.stringMatching(/\w/),
      ...(essay && {
        'article:published_time': expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
        'article:modified_time': expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
      }),
    })
    expect(graph['og:title'], path).toBeTruthy()
    expect(graph['og:title'], `${path}: a chat prints the site's name on its own line`).not.toMatch(new RegExp(`^${site.name}\\b|\\| ${site.name}$`))
    expect(local(graph['og:url']!), path).toBe(path)

    const picture = await request.get(local(graph['og:image']!))
    expect([picture.status(), picture.headers()['content-type']], path).toEqual([200, 'image/png'])
    const png = await picture.body()
    expect(png.toString('latin1', 1, 4), path).toBe('PNG')
    expect([png.readUInt32BE(16), png.readUInt32BE(20)], path).toEqual([1200, 630])
  }
  expect(titles.size, 'no two pages share a title').toBe(PAGES.length)
})

test('every page links the icon for a phone’s home screen, a PNG of 180 by 180 with no holes in it', async ({ request }) => {
  const out = join(import.meta.dirname, '..', 'out')
  const pages = readdirSync(out, { encoding: 'utf8', recursive: true }).filter((name) => name.endsWith('.html'))
  expect(pages.length).toBeGreaterThan(PAGES.length)
  const icons = pages.map((name) => {
    const links = readFileSync(join(out, name), 'utf8').match(/<link rel="apple-touch-icon"[^>]*>/g)
    expect(links, name).toHaveLength(1)
    return / href="([^"]+)"/.exec(links![0]!)![1]!
  })
  expect(new Set(icons).size).toBe(1)
  const icon = await request.get(icons[0]!)
  expect([icon.status(), icon.headers()['content-type']]).toEqual([200, 'image/png'])
  const png = await icon.body()
  expect(png.toString('latin1', 1, 4)).toBe('PNG')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([180, 180])
  // Colour type 2 is plain RGB. A phone shows black through any see-through part.
  expect(png[25]).toBe(2)
})

test('an address that leads nowhere is kept out of search engines and names no address of its own', async ({ page }) => {
  await page.goto('/404')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
})

test('the feed lists the published essays, and every link in it works', async ({ page, request }) => {
  const response = await request.get('/feed.xml')
  expect([response.status(), response.headers()['content-type']]).toEqual([200, 'application/xml'])
  const xml = await response.text()
  expect(await read(page, xml, 'rss[version="2.0"] > channel > title')).toEqual([site.name])
  const links = (await read(page, xml, 'item > link')).map(local)
  expect(links.toSorted()).toEqual(ESSAYS.toSorted())
  for (const each of ['title', 'guid', 'pubDate', 'description']) expect(await read(page, xml, `item > ${each}`)).toHaveLength(ESSAYS.length)
  for (const link of [...links, ...(await read(page, xml, 'channel > link:not([href])')).map(local)])
    expect((await request.get(link)).status(), link).toBe(200)
})

test('the sitemap lists every page a reader may find and no other, and robots.txt names it', async ({ page, request }) => {
  const sitemap = await request.get('/sitemap.xml')
  expect([sitemap.status(), sitemap.headers()['content-type']]).toEqual([200, 'application/xml'])
  const paths = (await read(page, await sitemap.text(), 'url > loc')).map(local)
  expect(paths).toEqual(PAGES)
  for (const path of paths) expect((await request.get(path)).status(), path).toBe(200)

  const robots = await request.get('/robots.txt')
  expect([robots.status(), robots.headers()['content-type']]).toEqual([200, 'text/plain; charset=utf-8'])
  const rules = (await robots.text()).split('\n')
  expect(rules).toEqual(expect.arrayContaining(['User-Agent: *', 'Allow: /', `Sitemap: ${ORIGIN}/sitemap.xml`]))
  expect(rules.filter((rule) => /^disallow/i.test(rule))).toEqual([])
})
