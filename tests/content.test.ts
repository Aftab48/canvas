import { describe, expect, it } from 'vitest'
import { labFigures } from '@/app/lab/loaders'
import { builtEssays, contentsRows, essays, findEssay, nextPublished, type EssayMeta } from '@/content'
import { figures } from '@/content/loaders'

const essay = (slug: string, status: EssayMeta['status']): EssayMeta => {
  const base = { slug, title: `Title of ${slug}`, promise: `Promise of ${slug}` }
  if (status === 'coming') return { ...base, status }
  return {
    ...base,
    status,
    published: '2026-12-25',
    updated: '2026-12-25',
    factsChecked: '2026-12-25',
    readingMinutes: 9,
    signatureFigure: 1,
    sources: [],
  }
}

const list = [essay('a', 'published'), essay('b', 'coming'), essay('c', 'unlisted'), essay('d', 'published')]

describe('the list of essays', () => {
  it('holds the five essays in build order', () => {
    expect(essays.map(({ slug }) => slug)).toEqual([
      'qr-code',
      'upi-payment',
      'phone-location',
      'blood-donor',
      'phone-ring',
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

it('registers every figure under the slug and number in its file name', () => {
  // scripts/islands.mjs finds a figure's code by its file name, and the page finds it by its id.
  for (const [id, load] of Object.entries({ ...figures, ...labFigures }))
    expect(String(load)).toContain(`${id.replace('/', '/figures/')}-`)
})
