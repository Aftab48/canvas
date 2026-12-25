import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { Sources } from '@/kit/Sources'

const sources = [{ title: 'A standard', publisher: 'Its publisher', url: 'https://example.com/standard' }]

it('prints the note of an essay under its source list, and nothing when it has none', () => {
  const list = renderToStaticMarkup(Sources({ sources, checked: '2026-12-25' }))
  expect(list).toMatch(/<\/ol><\/section>$/)
  expect(renderToStaticMarkup(Sources({ sources, checked: '2026-12-25', note: 'A trademark line.' }))).toBe(
    list.replace('</section>', '<p class="figure-note">A trademark line.</p></section>'),
  )
})
