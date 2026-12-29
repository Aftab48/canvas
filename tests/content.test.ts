import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { essayMetadata, feed, sitemap } from '@/app/_shell/metadata'
import { labFigures } from '@/app/lab/loaders'
import { builtEssays, contentsRows, essays, findEssay, nextPublished, type BuiltEssay, type EssayMeta } from '@/content'
import { figures } from '@/content/loaders'
import { shareAlt } from '@/strings/en'

const essay = (slug: string, status: EssayMeta['status'], published = '2026-12-25', updated = published): EssayMeta => {
  const base = { slug, title: `Title of ${slug}`, promise: `Promise of ${slug}` }
  if (status === 'coming') return { ...base, status }
  return {
    ...base,
    status,
    published,
    updated,
    factsChecked: '2026-12-25',
    readingMinutes: 9,
    signatureFigure: 1,
    sources: [],
  }
}

const list = [essay('a', 'published'), essay('b', 'coming'), essay('c', 'unlisted'), essay('d', 'published')]

describe('the list of essays', () => {
  it('holds the essays in build order', () => {
    expect(essays.map(({ slug }) => slug)).toEqual([
      'qr-code',
      'upi-payment',
      'phone-location',
      'blood-donor',
      'phone-ring',
      'train-ticket',
      'lift',
    ])
  })
})

describe('helpers', () => {
  it('builds pages for published and unlisted essays only', () => {
    expect(builtEssays(list).map(({ slug }) => slug)).toEqual(['a', 'c', 'd'])
  })

  it('shows an unlisted essay as one that is still coming', () => {
    expect(contentsRows(list)).toEqual([
      { slug: 'a', title: 'Title of a', coming: false, promise: 'Promise of a', readingMinutes: 9 },
      { slug: 'b', title: 'Title of b', coming: true },
      { slug: 'c', title: 'Title of c', coming: true },
      { slug: 'd', title: 'Title of d', coming: false, promise: 'Promise of d', readingMinutes: 9 },
    ])
  })

  it('finds the next essay a reader can open, skipping the rest', () => {
    expect(nextPublished('a', list)?.slug).toBe('d')
    expect(nextPublished('c', list)?.slug).toBe('d')
    expect(nextPublished('d', list)).toBeNull()
    expect(nextPublished('missing', list)).toBeNull()
  })

  it('looks an essay up by its slug', () => {
    expect(findEssay('b', list)?.title).toBe('Title of b')
    expect(findEssay('missing', list)).toBeUndefined()
  })
})

describe('what a reader may find', () => {
  const later = [
    essay('a', 'published', '2026-12-25', '2027-03-01'),
    essay('b', 'coming'),
    essay('c', 'unlisted', '2027-02-01'),
    essay('d', 'published', '2027-01-02'),
    essay('e', 'published', '2026-12-25'),
  ]
  const all = (tag: string, text: string) => [...text.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, 'g'))].map(([, inside]) => inside)

  it('is in the feed, newest first, and nothing else is', () => {
    const items = feed(later).split('<item>').slice(1).join()
    const urls = ['d', 'e', 'a'].map((slug) => `https://canvas.aftabalam.tech/${slug}`)
    expect(all('link', items)).toEqual(urls)
    expect(all('guid', items)).toEqual(urls)
    expect(all('title', items)).toEqual(['Title of d', 'Title of e', 'Title of a'])
    expect(all('description', items)).toEqual(['Promise of d.', 'Promise of e.', 'Promise of a.'])
    expect(all('pubDate', items)[0]).toBe('Sat, 02 Jan 2027 00:00:00 GMT')
  })

  it('is written into the feed as text, whatever its title holds', () => {
    expect(feed([{ ...essay('a', 'published'), title: 'R&D <in> “quotes”' }])).toContain('<title>R&#38;D &#60;in&#62; “quotes”</title>')
  })

  it('is in the sitemap, with the day it last changed, and nothing else is', () => {
    expect(sitemap(later)).toEqual([
      { url: 'https://canvas.aftabalam.tech/', lastModified: '2027-03-01' },
      { url: 'https://canvas.aftabalam.tech/about' },
      { url: 'https://canvas.aftabalam.tech/a', lastModified: '2027-03-01' },
      { url: 'https://canvas.aftabalam.tech/d', lastModified: '2027-01-02' },
      { url: 'https://canvas.aftabalam.tech/e', lastModified: '2026-12-25' },
    ])
  })

  it('leaves both standing while no essay is published', () => {
    const none = [essay('b', 'coming'), essay('c', 'unlisted')]
    expect(feed(none)).not.toContain('<item>')
    expect(sitemap(none).map(({ url }) => url)).toEqual(['https://canvas.aftabalam.tech/', 'https://canvas.aftabalam.tech/about'])
  })

  it('does not include an unlisted essay, whose page tells search engines to skip it', () => {
    expect(essayMetadata(essay('c', 'unlisted') as BuiltEssay).robots).toEqual({ index: false })
    expect(essayMetadata(essay('a', 'published') as BuiltEssay)).not.toHaveProperty('robots')
  })
})

it.each(['site', ...builtEssays().map(({ slug }) => slug)])('has a share image for %s, 1200 by 630, and says what is on it', (name) => {
  const path = join(import.meta.dirname, '..', 'public', 'share', `${name}.png`)
  expect(existsSync(path), `public/share/${name}.png is missing: write the card and run npm run share`).toBe(true)
  const png = readFileSync(path)
  expect(png.toString('latin1', 1, 4)).toBe('PNG')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
  expect(shareAlt[name]).toBeTruthy()
})

it('registers every figure under the slug and number in its file name', () => {
  // scripts/islands.mjs finds a figure's code by its file name, and the page finds it by its id.
  for (const [id, load] of Object.entries({ ...figures, ...labFigures }))
    expect(String(load)).toContain(`${id.replace('/', '/figures/')}-`)
})
