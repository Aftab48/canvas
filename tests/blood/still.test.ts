import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import Still from '@/content/blood-donor/still'

it('draws figure 1 at rest for the contents page, with nothing that looks as if a reader could grab it', () => {
  // No page shows it before the essay is listed, so no browser test can see it.
  const html = renderToStaticMarkup(createElement(Still))
  expect(html).toMatch(/^<svg class="mark contents-still" viewBox="0 0 182 120" width="182" height="120" aria-hidden="true">/)
  // The three people who can be asked and the head of the pin.
  expect(html.match(/<circle class="solid"/g)).toHaveLength(4)
  expect(html.match(/h\.01/g)!.length).toBeGreaterThan(200)
  expect(html).not.toMatch(/live|<text|line-past/)
})
