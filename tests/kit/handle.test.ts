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
