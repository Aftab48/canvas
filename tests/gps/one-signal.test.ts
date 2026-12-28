import { describe, expect, it } from 'vitest'
import * as gps from '@/lib/gps'
import { createRandom } from '@/lib/random'

const spot = (x: number, y: number) => ({ x, y })

describe('what one signal tells a phone', () => {
  it('gives the time in billionths of a second, and the distance that makes', () => {
    const { took, radius } = gps.oneSignal(spot(0, 0), spot(0, 299.792458))
    expect(took).toBeCloseTo(1000, 9)
    expect(radius).toBeCloseTo(299.792458, 9)
  })

  it('has five other places a sixth of a turn apart, beginning one on from the phone', () => {
    const { others } = gps.oneSignal(spot(10, 20), spot(110, 20))
    const half = 50 * Math.sqrt(3)
    const expected = [spot(60, 20 + half), spot(-40, 20 + half), spot(-90, 20), spot(-40, 20 - half), spot(60, 20 - half)]
    expect(others).toHaveLength(5)
    for (const [i, { x, y }] of expected.entries()) {
      expect(others[i]!.x).toBeCloseTo(x, 9)
      expect(others[i]!.y).toBeCloseTo(y, 9)
    }
  })

  it('draws them together round the phone on a circle too large for the map', () => {
    const turns = ([600, 1200] as const).map((radius) => {
      const { others } = gps.oneSignal(spot(0, 0), spot(radius, 0), 600)
      return others.map(({ x, y }) => Math.round((Math.atan2(y, x) * 180) / Math.PI))
    })
    expect(turns).toEqual([
      [60, 120, 180, -120, -60],
      [15, 30, 45, -30, -15],
    ])
  })

  it('takes as long to every one of them, wherever the two stand', () => {
    const random = createRandom(2)
    for (let i = 0; i < 1000; i++) {
      const [satellite, phone] = [spot(random.float(-600, 600), random.float(-480, 480)), spot(random.float(-600, 600), random.float(-480, 480))]
      const { took, radius, others } = gps.oneSignal(satellite, phone, 450)
      for (const other of others) {
        const there = gps.oneSignal(satellite, other)
        expect(there.took).toBeCloseTo(took, 6)
        expect(there.radius).toBeCloseTo(radius, 6)
      }
    }
  })

  it('has nowhere else to put a phone that is where the satellite is', () => {
    const here = spot(5, 5)
    expect(gps.oneSignal(here, here)).toEqual({ took: 0, radius: 0, others: Array(5).fill(here) })
  })
})
