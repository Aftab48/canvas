import { describe, expect, it } from 'vitest'
import { bordersPath, outlinePath } from '@/content/qr-code/figures/outline'

/** The squares marked # in a drawing. */
const setOf = (...rows: string[]) => new Set([...rows.join('')].flatMap((mark, square) => (mark === '#' ? [square] : [])))

const loops = (path: string) => path.split('z').filter(Boolean)

/** Twice the signed area of a loop. Its sign says which way round it goes. */
function area(loop: string) {
  const [, x, y, rest] = /^M(\d+) (\d+)(.*)$/.exec(loop)!
  let [col, row, sum] = [Number(x), Number(y), 0]
  for (const [, way, by] of rest!.matchAll(/([hv])(-?\d+)/g)) {
    const [nextCol, nextRow] = way === 'h' ? [col + Number(by), row] : [col, row + Number(by)]
    sum += col * nextRow - nextCol * row
    ;[col, row] = [nextCol, nextRow]
  }
  expect([col, row], 'a loop should end where it began').toEqual([Number(x), Number(y)])
  return sum / 2
}

describe('the outline of a set of squares', () => {
  it('is nothing for no squares, and one loop with four lines for a block', () => {
    expect(outlinePath(new Set(), 3)).toBe('')
    expect(outlinePath(setOf('.##', '.##', '...'), 3)).toBe('M1 0h2v2h-2v-2z')
  })

  it('joins what lies on one line, wherever the set begins', () => {
    const squares = [...setOf('....', '####', '##..', '....')]
    for (let i = 0; i < squares.length; i++) {
      const [loop, ...others] = loops(outlinePath(new Set([...squares.slice(i), ...squares.slice(0, i)]), 4))
      expect(others).toEqual([])
      expect(loop!.match(/[hv]/g)).toHaveLength(6)
      expect(area(loop!)).toBe(6)
    }
  })

  it('goes the other way round a hole, so that the shape can be filled', () => {
    const ring = loops(outlinePath(setOf('###', '#.#', '###'), 3))
    expect(ring.map(area).sort()).toEqual([-1, 9])
  })

  it('closes round squares that only touch at a corner, and does not join the right edge to the next row', () => {
    const areas = loops(outlinePath(setOf('#..', '.#.', '...'), 3)).map(area)
    expect(areas.reduce((sum, one) => sum + one)).toBe(2)
    expect(loops(outlinePath(setOf('..#', '#..', '...'), 3)).map(area)).toEqual([1, 1])
  })
})

describe('the borders between kinds of squares', () => {
  const kinds = (...rows: string[]) => [...rows.join('')].map((kind) => (kind === '.' ? null : kind))

  it('are nothing where there is no kind, and four lines round a single one', () => {
    expect(bordersPath(kinds('..', '..'), 2)).toBe('')
    expect(bordersPath(kinds('aa', 'aa'), 2)).toBe('M0 0h2M0 2h2M0 0v2M2 0v2')
  })

  it('has the line that two kinds share once', () => {
    expect(bordersPath(kinds('ab', 'ab'), 2)).toBe('M0 0h2M0 2h2M0 0v2M1 0v2M2 0v2')
  })

  it('goes on in one line past a third kind, and stops where nothing has a kind', () => {
    expect(bordersPath(kinds('aa.', 'bc.', '...'), 3)).toBe('M0 0h2M0 1h2M0 2h2M0 0v2M1 1v1M2 0v2')
  })
})
