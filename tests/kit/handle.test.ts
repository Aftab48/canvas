import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { Figure } from '@/kit/Figure'
import { Handle, type HandleProps } from '@/kit/Handle'
import { Stage } from '@/kit/Stage'

/** The development server's warning for a handle on a level line in a drawing 620 units wide, where a unit is a pixel, or null if it is quiet. */
function warning(name: string, from: number, to: number, touch?: HandleProps['touch']) {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const marks = () =>
    h(Handle, { name, value: '', at: { x: from, y: 100 }, move: { kind: 'line', axis: 'x', step: 1, from, to }, touch, onMove: () => {} })
  const stage = h(Stage, { wide: { height: 300, width: 620 }, marks })
  renderToStaticMarkup(h(Figure, { number: 1, title: '', caption: '', description: '', onReset: () => {}, children: stage }))
  const said = warn.mock.calls[0]?.[0] ?? null
  warn.mockRestore()
  return said
}

it('warns about a touch area that the edge of the stage would cut, wherever the area stands beside its point', () => {
  expect(warning('Inside', 22, 598)).toBeNull()
  expect(warning('Too near', 20, 500)).toContain('"Too near" can go to 20, 100')
  // A grip 13 px to the right of the point has room on the left, and loses it on the right.
  expect(warning('Grip', 20, 500, { width: 44, height: 44, dx: 13 })).toBeNull()
  expect(warning('Grip at the end', 40, 590, { width: 44, height: 44, dx: 13 })).toContain('can go to 603, 100')
})

/** The numbers that a level handle can go from and to, as a screen reader gets them. */
function range(props: Partial<HandleProps>) {
  const marks = () =>
    h(Handle, { name: 'Satellite', value: '', at: { x: 200, y: 100 }, move: { kind: 'free', step: 1 }, onMove: () => {}, ...props } as HandleProps)
  const stage = h(Stage, { wide: { height: 300, width: 620 }, marks })
  const html = renderToStaticMarkup(h(Figure, { number: 1, title: '', caption: '', description: '', onReset: () => {}, children: stage }))
  return ['min', 'max'].map((end) => Number(new RegExp(`aria-value${end}="([\\d.]+)"`).exec(html)![1]))
}

it('lets a free handle without bounds go as far as the stage shows its touch area and its focus ring', () => {
  expect(range({})).toEqual([22, 598])
  expect(range({ look: { width: 49, height: 30 } })).toEqual([31, 589])
  expect(range({ look: { width: 49, height: 30 }, move: { kind: 'free', step: 1, bounds: { y: [40, 90] } } })).toEqual([31, 589])
  expect(range({ look: { width: 49, height: 30 }, move: { kind: 'free', step: 1, bounds: { x: [100, 200] } } })).toEqual([100, 200])
})

it('warns about a focus ring that the edge of the stage would cut, and says how far the handle can go', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  range({ name: 'Wide one', look: { width: 49, height: 30 }, move: { kind: 'free', step: 1, bounds: { x: [22, 598], y: [40, 90] } } })
  expect(warn.mock.calls.map(([words]) => words)).toEqual([expect.stringContaining('"Wide one" can go to 22, 40')])
  expect(warn.mock.calls[0]![0]).toContain('31 to 589 across')
  warn.mockRestore()
})
