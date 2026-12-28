import { describe, expect, it } from 'vitest'
import { createRandom } from '@/lib/random'
import * as gps from '@/lib/gps'

const spot = (x: number, y: number) => ({ x, y })

describe('crossings', () => {
  it('finds both points of two circles that cross', () => {
    // Two 3-4-5 triangles back to back.
    const [p, q] = gps.crossings(spot(-3, 0), 5, spot(3, 0), 5)
    expect([p!.y, q!.y].sort((a, b) => a - b)).toEqual([-4, 4])
    expect(p!.x).toBeCloseTo(0, 12)
    for (const point of gps.crossings(spot(1, 2), 13, spot(15, 2), 15)) {
      expect(gps.distance(point, spot(1, 2))).toBeCloseTo(13, 9)
      expect(gps.distance(point, spot(15, 2))).toBeCloseTo(15, 9)
    }
  })

  it('gives the touching point twice', () => {
    expect(gps.crossings(spot(0, 0), 2, spot(5, 0), 3)).toEqual([
      { x: 2, y: expect.closeTo(0, 6) },
      { x: 2, y: expect.closeTo(0, 6) },
    ])
  })

  it('gives nothing for circles apart, one inside the other, or on the same centre', () => {
    expect(gps.crossings(spot(0, 0), 1, spot(5, 0), 1)).toEqual([])
    expect(gps.crossings(spot(0, 0), 10, spot(1, 0), 1)).toEqual([])
    expect(gps.crossings(spot(0, 0), 5, spot(0, 0), 5)).toEqual([])
    expect(gps.crossings(spot(0, 0), 5, spot(0, 0), 3)).toEqual([])
    expect(gps.crossings(spot(0, 0), 0, spot(0, 0), 0)).toEqual([])
  })
})

describe('correctClock', () => {
  // T3: 500 m from each satellite, clock 150 m fast.
  const satellites = [spot(300, 400), spot(-300, 400), spot(0, -500)] as const
  const ranges = [650, 650, 650] as const
  const metres = (m: number) => m / gps.SPEED_OF_LIGHT

  it('meets at the phone when the correction is the clock error', () => {
    const right = gps.correctClock(satellites, ranges, metres(150))
    expect(right.state).toBe('meet')
    expect(right.gap).toBeCloseTo(0, 6)
    right.radii.forEach((r) => expect(r).toBeCloseTo(500, 9))
    expect(right.corners).toHaveLength(3)
    for (const corner of right.corners) expect(gps.distance(corner, spot(0, 0))).toBeLessThan(1e-6)
  })

  it('starts too big, by an amount worked out by hand', () => {
    const start = gps.correctClock(satellites, ranges, 0)
    expect(start).toMatchObject({ state: 'too-big', radii: [650, 650, 650] })
    // Circles 1 and 2 cross at y = 400 - sqrt(650^2 - 300^2), which circle 3 covers by the rest of its radius.
    const lower = 400 - Math.sqrt(650 ** 2 - 300 ** 2)
    expect(start.corners[2]!.y).toBeCloseTo(lower, 9)
    // The other two pairs mirror each other in the y axis, so their circles are missed by the same amount.
    const [first, second] = start.corners as [gps.Point, gps.Point]
    expect(first.x).toBeCloseTo(-second.x, 6)
    expect(first.y).toBeCloseTo(second.y, 6)
    const side = 650 - gps.distance(first, satellites[0])
    expect(start.gap).toBeCloseTo(Math.max(side, 650 - (lower + 500)), 6)
  })

  it('closes the gap steadily, then says the correction went too far', () => {
    let last = Infinity
    for (let m = 0; m <= 145; m += 5) {
      const { state, gap } = gps.correctClock(satellites, ranges, metres(m))
      expect(state).toBe('too-big')
      expect(gap!).toBeLessThan(last)
      last = gap!
    }
    expect(gps.correctClock(satellites, ranges, metres(160)).state).toBe('too-small')
    const apart = gps.correctClock(satellites, ranges, metres(400))
    expect(apart).toMatchObject({ state: 'too-small', gap: null, corners: [] })
    expect(gps.correctClock(satellites, ranges, 1).radii).toEqual([0, 0, 0])
  })

  it('never misjudges the side, for any phone inside the triangle of the satellites', () => {
    const random = createRandom(17)
    const on = (degrees: number) => {
      const angle = (degrees * Math.PI) / 180
      return spot(1000 * Math.cos(angle), 1000 * Math.sin(angle))
    }
    for (let i = 0; i < 300; i++) {
      const three = [0, 120, 240].map((d) => on(d + random.float(-25, 25))) as [gps.Point, gps.Point, gps.Point]
      // A mix of the corners is inside. At least a tenth of each keeps it off the sides.
      const share = [random.float(0.1, 1), random.float(0.1, 1), random.float(0.1, 1)]
      const total = share[0]! + share[1]! + share[2]!
      const part = (key: 'x' | 'y') => three.reduce((sum, s, k) => sum + (s[key] * share[k]!) / total, 0)
      const at = spot(part('x'), part('y'))
      const measured = three.map((s) => gps.distance(s, at) + 300) as [number, number, number]
      for (let m = 0; m <= 600; m += 10) {
        const { state } = gps.correctClock(three, measured, metres(m))
        expect(state).toBe(m < 300 ? 'too-big' : m > 300 ? 'too-small' : 'meet')
      }
    }
  })

  it('stays too big when a circle passes nearer the outer crossing than the inner one', () => {
    const three = [spot(0, -1000), spot(866, 500), spot(-866, 500)] as const
    const measured = three.map((s) => gps.distance(s, spot(0, 300)) + 299.792458) as [number, number, number]
    const { state, gap, corners } = gps.correctClock(three, measured, 0)
    expect(state).toBe('too-big')
    // Every corner is inside all three circles, on the edge of two, so the overlap can be shaded between them.
    for (const corner of corners) {
      three.forEach((s, i) => expect(gps.distance(corner, s)).toBeLessThanOrEqual(measured[i]! + 1e-6))
    }
    const reach = corners.map((corner, i) => measured[i]! - gps.distance(corner, three[i]!))
    expect(gap).toBeCloseTo(Math.max(...reach), 9)
  })

  it('is still too big when the overlap reaches only some of the corners', () => {
    // A flat triangle: the third circle covers the crossing of the first two only in part.
    const three = [spot(-960, -410), spot(260, -50), spot(740, -140)] as const
    const phone = spot(200, -110)
    const measured = three.map((s) => gps.distance(s, phone) + 300) as [number, number, number]
    const { state, corners } = gps.correctClock(three, measured, 0)
    const reach = corners.map((corner, i) => measured[i]! - gps.distance(corner, three[i]!))
    expect(Math.min(...reach)).toBeLessThan(-5)
    expect(state).toBe('too-big')
  })

  it('takes a tolerance in metres', () => {
    const near = gps.correctClock(satellites, ranges, metres(149))
    expect(near.state).toBe('meet')
    expect(gps.correctClock(satellites, ranges, metres(149), 1).state).toBe('too-big')
  })

  it('calls circles that swallow one another too big', () => {
    expect(gps.correctClock(satellites, [5000, 100, 100], 0)).toMatchObject({ gap: null })
    expect(gps.correctClock([satellites[0], satellites[1], satellites[2]], [650, 5000, 650], 0).state).toBe('too-big')
  })
})
