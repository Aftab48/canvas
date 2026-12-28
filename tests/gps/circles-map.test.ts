import { describe, expect, it } from 'vitest'
import { arrange, edgeOf } from '@/content/phone-location/figures/circles-map'
import { reduce, SHEETS, START, type State } from '@/content/phone-location/figures/circles-state'
import { length } from '@/kit/format'
import { layoutOf, leaderPoints } from '@/kit/geometry'
import { distance, judgeCrossings, type Point } from '@/lib/gps'
import { createRandom } from '@/lib/random'

const layouts = { narrow: layoutOf('narrow', 440), wide: layoutOf('wide', 440) }
type Name = keyof typeof layouts
const arranged = (name: Name, state: State) => {
  const [a, b, c, phone] = state.places
  const reading = judgeCrossings([a, b, c], phone)
  return arrange(layouts[name], state, reading, reading.ranges.map((range) => length(range)))
}
/** One step of a drag, as the figure takes it. */
const drag = (name: Name, state: State, index: number, to: Point) =>
  reduce(state, { type: 'move', index, to, byKey: false, slots: arranged(name, state).slots })
/** A long run of drags to anywhere. */
function* drags(name: Name, seed: number, count: number) {
  const random = createRandom(seed)
  let state = START
  for (let i = 0; i < count; i++) {
    state = drag(name, state, random.int(0, 3), { x: random.int(-550, 550), y: random.int(-410, 410) })
    yield { state, ...arranged(name, state) }
  }
}
const rounded = (at: Point | null | undefined) => at && [Math.round(at.x), Math.round(at.y)]

describe('the drawing of figure 3', () => {
  it('has its numbers, values and letters here at rest', () => {
    const narrow = arranged('narrow', START)
    expect([rounded(narrow.crossing), rounded(narrow.balloons.phone), rounded(narrow.balloons.crossing)]).toEqual([[74, 241], [191, 263], [40, 241]])
    expect(narrow.values.map(rounded)).toEqual([[190, 305], [179, 147], [270, 219]])
    expect(narrow.letters.map(rounded)).toEqual([[294, 294], [115, 251], [227, 168]])
    const wide = arranged('wide', START)
    expect([rounded(wide.crossing), rounded(wide.balloons.phone), rounded(wide.balloons.crossing)]).toEqual([[283, 88], [650, 300], [650, 28]])
    expect(wide.values.map(rounded)).toEqual([[211, 235], [396, 221], [313, 341]])
    expect(wide.letters.map(rounded)).toEqual([[310, 156], [395, 371], [374, 279]])
  })

  it('lays no value, letter or number on a symbol or on each other, over 3,000 drags', () => {
    for (const name of ['narrow', 'wide'] as const) {
      const { px, width, height } = layouts[name]
      const clashes: State[] = []
      let missing = 0
      for (const { state, satellites, phone, crossing, values, letters, balloons } of drags(name, 6, 3_000)) {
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

  it('keeps the two numbers of a phone 28 units apart, and the two names of the wide drawing 50', () => {
    for (const [name, least] of [['narrow', 28], ['wide', 50]] as const)
      for (const { balloons } of drags(name, 9, 2_000))
        if (balloons.phone && balloons.crossing) expect(distance(balloons.phone, balloons.crossing)).toBeGreaterThanOrEqual(least)
  })

  it('leads the two names of the wide drawing past the symbols and past each other, 19 times in 20', () => {
    const leaderTo = (to: Point, from: Point) => {
      const bends = leaderPoints(from, to)
      // A point every 3 units.
      return bends.slice(1).flatMap((end, i) => {
        const start = bends[i]!
        const count = Math.ceil(distance(start, end) / 3)
        return Array.from({ length: count }, (_, k) => ({ x: start.x + ((end.x - start.x) * k) / count, y: start.y + ((end.y - start.y) * k) / count }))
      })
    }
    const crossed = { phone: 0, crossing: 0, both: 0 }
    const count = 2_000
    for (const { satellites, phone, crossing, balloons } of drags('wide', 12, count)) {
      const runsOver = (leader: Point[], at: Point) => leader.some((point) => distance(point, at) < 15 / layouts.wide.px)
      const one = leaderTo(phone, balloons.phone!)
      crossed.phone += Number(satellites.some((at) => runsOver(one, at)))
      if (!crossing) continue
      const two = leaderTo(edgeOf(crossing, balloons.crossing!), balloons.crossing!)
      crossed.crossing += Number(satellites.some((at) => runsOver(two, at)))
      const far = (at: Point) => distance(at, phone) > 30 && distance(at, crossing) > 30
      crossed.both += Number(one.some((at) => far(at) && two.some((other) => distance(at, other) < 3)))
    }
    for (const times of Object.values(crossed)) expect(times / count).toBeLessThan(0.05)
  })

  it('leaves the labels where they are during a drag, for as long as nothing gets in their way', () => {
    // Satellite C from its place at rest to the line of A and B, 4 units at a time.
    for (const [name, most] of [['narrow', 10], ['wide', 16]] as const) {
      let state = START
      let last = arranged(name, state)
      let jumps = 0
      const steps = Math.round((493 * SHEETS[name].scale) / 4)
      for (let i = 1; i <= steps; i++) {
        state = drag(name, state, 2, { x: 40, y: 400 - (493 * i) / steps })
        const next = arranged(name, state)
        const labels = ({ values, letters, balloons }: typeof next) => [...values, ...letters, balloons.phone, balloons.crossing]
        labels(next).forEach((at, k) => {
          const was = labels(last)[k]
          if (at && was && distance(at, was) > 20) jumps++
        })
        last = next
      }
      expect(jumps).toBeLessThanOrEqual(most)
    }
  })

  it('ends a leader at the outline of the dashed phone, on the side that the balloon is on', () => {
    const phone = { x: 100, y: 100 }
    expect(edgeOf(phone, { x: 66, y: 100 })).toEqual({ x: 93, y: 100 })
    expect(edgeOf(phone, { x: 100, y: 62 })).toEqual({ x: 100, y: 87 })
    expect(edgeOf(phone, { x: 650, y: 28 })).toEqual({ x: 107, y: 93 })
  })
})
