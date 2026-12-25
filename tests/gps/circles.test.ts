import { describe, expect, it } from 'vitest'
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
    expect(start.gap).toBeGreaterThanOrEqual(650 - (lower + 500) - 1e-9)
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
