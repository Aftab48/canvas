import { describe, expect, it } from 'vitest'
import * as gps from '@/lib/gps'

describe('range', () => {
  it('turns time into distance at the speed of light', () => {
    expect(gps.range(1)).toBe(299_792_458)
    expect(gps.range(gps.NANOSECOND)).toBeCloseTo(0.299792458, 12)
    expect(gps.range(1000 * gps.NANOSECOND)).toBeCloseTo(299.792458, 9)
    expect(gps.range(0)).toBe(0)
  })

  it('takes a timing error of either sign, and never returns NaN', () => {
    expect(gps.range(-500 * gps.NANOSECOND)).toBeCloseTo(-149.896229, 9)
    for (const bad of [NaN, Infinity, -Infinity]) expect(gps.range(bad)).toBe(0)
  })

  it('undoes travelTime and nanoseconds', () => {
    const a = { x: 300, y: 400 }
    const b = { x: 0, y: 0 }
    expect(gps.distance(a, b)).toBe(500)
    expect(gps.range(gps.travelTime(a, b))).toBeCloseTo(500, 9)
    expect(gps.nanoseconds(299.792458)).toBeCloseTo(1000, 9)
    // One metre is 3.33564 billionths of a second.
    expect(gps.nanoseconds(1)).toBeCloseTo(3.33564, 5)
    // From 20,200 km overhead: about 67 thousandths of a second.
    expect(gps.travelTime({ x: 0, y: 20_200_000 }, b)).toBeCloseTo(0.06738, 5)
  })
})

describe('measuredRange', () => {
  const satellite = { x: 300, y: 400 }
  const phone = { x: 0, y: 0 }

  it('is the true distance when nothing is wrong', () => {
    expect(gps.measuredRange(satellite, phone)).toBeCloseTo(500, 9)
  })

  it('adds the clock error, the detour and the noise', () => {
    expect(gps.measuredRange(satellite, phone, { clockError: 1000 * gps.NANOSECOND })).toBeCloseTo(799.792458, 9)
    expect(gps.measuredRange(satellite, phone, { extra: 80, noise: -3 })).toBeCloseTo(577, 9)
    const clockError = 150 / gps.SPEED_OF_LIGHT
    expect(gps.measuredRange(satellite, phone, { clockError, extra: 80, noise: 2 })).toBeCloseTo(732, 9)
  })
})
