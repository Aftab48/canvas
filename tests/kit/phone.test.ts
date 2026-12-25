import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { Phone, type PhoneProps } from '@/kit/objects/Phone'

/** The classes of the body, of the screen if it has one of its own, and of the camera, which is painted last. */
function parts(props: PhoneProps) {
  const html = renderToStaticMarkup(h(Phone, props, h('path', { id: 'map' })))
  expect(html.indexOf('<circle')).toBeGreaterThan(html.indexOf('id="map"'))
  return [...html.matchAll(/<(?:rect|circle) class="([^"]*)"/g)].map(([, name]) => name)
}

it('fills its camera like the surface it is in, so that nothing on the screen runs through it', () => {
  expect(parts({ width: 48 })).toEqual(['solid', 'solid line-detail'])
  expect(parts({ width: 100 })).toEqual(['solid', 'line-detail', 'solid line-detail'])
  expect(parts({ width: 48, way: 'live' })).toEqual(['live', 'live line-detail on-signal'])
  // This one is dashed and has no surface.
  expect(parts({ width: 48, way: 'past' })).toEqual(['line-past', 'line-context'])
})

it('can light up its screen, and the camera then takes the ink for yellow', () => {
  expect(parts({ width: 100, lit: true })).toEqual(['solid', 'live line-detail', 'live line-detail on-signal'])
  expect(parts({ width: 60, lit: true })).toEqual(['live', 'live line-detail on-signal'])
})
