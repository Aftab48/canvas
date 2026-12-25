import { describe, expect, it } from 'vitest'
import { arrange, edgeOf } from '@/content/phone-location/figures/circles-map'
import { reduce, START, type State } from '@/content/phone-location/figures/circles-state'
import { length } from '@/kit/format'
import { layoutOf } from '@/kit/geometry'
import { judgeCrossings, type Point } from '@/lib/gps'
import { createRandom } from '@/lib/random'

const layouts = { narrow: layoutOf('narrow', 440), wide: layoutOf('wide', 440) }
const arranged = (name: keyof typeof layouts, state: State) => {
  const [a, b, c, phone] = state.places
  const reading = judgeCrossings([a, b, c], phone)
  return arrange(layouts[name], state, reading, reading.ranges.map((range) => length(range)))
}
const rounded = (at: Point | null | undefined) => at && [Math.round(at.x), Math.round(at.y)]

describe('the drawing of figure 3', () => {
  it('has its numbers, values and letters here at rest', () => {
    const narrow = arranged('narrow', START)
    expect([rounded(narrow.crossing), rounded(narrow.balloons.phone), rounded(narrow.balloons.crossing)]).toEqual([[74, 241], [191, 263], [40, 241]])
    expect(narrow.values.map(rounded)).toEqual([[189, 306], [178, 147], [270, 219]])
    expect(narrow.letters.map(rounded)).toEqual([[294, 294], [115, 251], [227, 168]])
    const wide = arranged('wide', START)
    expect([rounded(wide.crossing), rounded(wide.balloons.phone), rounded(wide.balloons.crossing)]).toEqual([[283, 88], [650, 300], [650, 28]])
    expect(wide.values.map(rounded)).toEqual([[211, 235], [396, 221], [313, 341]])
    expect(wide.letters.map(rounded)).toEqual([[310, 156], [395, 371], [374, 279]])
  })

  it('lays no value, letter or number on a symbol or on each other, over 3,000 layouts', () => {
    const random = createRandom(6)
    for (const name of ['narrow', 'wide'] as const) {
      const { px, width, height } = layouts[name]
      let state = START
      const clashes: State[] = []
      let missing = 0
      for (let i = 0; i < 3_000; i++) {
        state = reduce(state, { type: 'move', index: random.int(0, 3), to: { x: random.int(-550, 550), y: random.int(-410, 410) }, byKey: false })
        const { satellites, phone, crossing, values, letters, balloons } = arranged(name, state)
        const box = (at: Point | null | undefined, wide: number, high: number) => (at ? [{ ...at, wide, high }] : [])
        // Half sizes in CSS pixels: a hub with its panels, a phone on its disc, a dashed phone.
        const symbols = [...satellites.flatMap((at) => box(at, 24, 11)), ...box(phone, 17, 17), ...box(crossing, 6, 12)]
        const words = [
          ...values.flatMap((at) => box(at, 17, 8)),
          ...letters.flatMap((at) => box(at, 5, 8)),
          ...box(balloons.phone, 9, 9),
          ...(crossing ? box(balloons.crossing, 9, 9) : []),
        ]
        missing += [...values, ...letters].filter((at) => !at).length
        const isFine = words.every(
          (one, k) =>
            one.x * px > one.wide &&
            (width - one.x) * px > one.wide &&
            one.y * px > one.high &&
            (height - one.y) * px > one.high &&
            [...symbols, ...words.slice(k + 1)].every(
              (other) => Math.abs(one.x - other.x) * px > one.wide + other.wide || Math.abs(one.y - other.y) * px > one.high + other.high,
            ),
        )
        if (!isFine) clashes.push(state)
      }
      expect(clashes).toEqual([])
      // One in fifty finds no place at all and is left out.
      expect(missing / 18_000).toBeLessThan(0.02)
    }
  })

  it('ends a leader at the outline of the dashed phone, on the side that the balloon is on', () => {
    const phone = { x: 100, y: 100 }
    expect(edgeOf(phone, { x: 66, y: 100 })).toEqual({ x: 93, y: 100 })
    expect(edgeOf(phone, { x: 100, y: 62 })).toEqual({ x: 100, y: 87 })
    expect(edgeOf(phone, { x: 650, y: 28 })).toEqual({ x: 107, y: 93 })
  })
})
