import { describe, expect, it } from 'vitest'
import { codeAt, examine } from '@/content/qr-code/figures/address'
import { reduce, START, type State } from '@/content/qr-code/figures/scratch-state'

/** What the readouts of figure 1 show. The numbers are pinned in essay.test.ts, from the library alone. */
const shown = ({ level, hit }: State) => {
  const { verdict, report } = examine(codeAt(level), hit)
  return [hit.size, report.worst.changed.length, report.worst.limit, verdict]
}

describe('the scratches of figure 1', () => {
  it('start with the zigzag, and nothing marked as new', () => {
    expect(shown(START)).toEqual([145, 7, 11, 'scans'])
    expect([START.fresh.size, START.before]).toEqual([0, null])
  })

  it('grow with a drag, which marks everything since the press as new', () => {
    const pressed = reduce(START, { type: 'scratch', path: [START.coin], starts: true })
    expect(pressed.hit.size).toBe(145)
    const half = reduce(pressed, { type: 'scratch', path: [{ x: 0.555, y: 0.665 }], starts: false })
    const first = reduce(half, { type: 'scratch', path: [{ x: 0.4, y: 0.85 }], starts: false })
    expect(shown(first)).toEqual([188, 9, 11, 'scans'])
    expect(first.fresh.size).toBe(188 - 145)
    expect(first.before).toEqual([7, 7, 7, 7])
    expect(shown(reduce(first, { type: 'scratch', path: [{ x: 0.8, y: 0.65 }], starts: false }))).toEqual([229, 12, 11, 'beyond-repair'])
  })

  it('do not join up with a press somewhere else', () => {
    const tapped = reduce(START, { type: 'scratch', path: [{ x: 0.2, y: 0.9 }], starts: true })
    expect(tapped.fresh.size).toBeGreaterThan(0)
    expect(tapped.fresh.size).toBeLessThan(9)
  })

  it('stay on the sticker when the level changes, there and back', () => {
    const at = (level: State['level'], from = START) => reduce(from, { type: 'level', level })
    expect((['L', 'M', 'Q'] as const).map((level) => shown(at(level)))).toEqual([
      [102, 20, 7, 'beyond-repair'],
      [102, 20, 13, 'beyond-repair'],
      [121, 12, 13, 'scans'],
    ])
    const far = reduce(START, { type: 'scratch', path: [START.coin, { x: 0.4, y: 0.85 }], starts: true })
    expect(at('H', at('M', far)).hit).toEqual(far.hit)
    expect(at('M', far).fresh.size).toBe(0)
  })

  it('are gone after Reset, apart from the zigzag', () => {
    const far = reduce(START, { type: 'scratch', path: [START.coin, { x: 0.4, y: 0.85 }], starts: true })
    expect(reduce(far, { type: 'reset' })).toBe(START)
  })
})
