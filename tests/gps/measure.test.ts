import { describe, expect, it } from 'vitest'
import * as gps from '@/lib/gps'

const satellites = [{ x: 1000, y: 0 }, { x: 0, y: 1000 }, { x: -1000, y: 0 }, { x: 0, y: -1000 }]
const phone = { x: 0, y: 0 }

describe('rangeNoise', () => {
  it('repeats for a seed and changes with it', () => {
    expect(gps.rangeNoise(4, 5, 1)).toEqual(gps.rangeNoise(4, 5, 1))
    expect(gps.rangeNoise(4, 5, 2)).not.toEqual(gps.rangeNoise(4, 5, 1))
    // The first draw of seed 1 is fixed by tests/random.test.ts.
    expect(gps.rangeNoise(1, 5, 1)[0]).toBeCloseTo(5 * -0.2767011654906342, 10)
  })

  it('gives a satellite the same noise however many follow it, and scales with sigma', () => {
    expect(gps.rangeNoise(6, 5, 3).slice(0, 4)).toEqual(gps.rangeNoise(4, 5, 3))
    gps.rangeNoise(4, 10, 3).forEach((v, i) => expect(v).toBeCloseTo(2 * gps.rangeNoise(4, 5, 3)[i]!, 10))
  })

  it('has the spread asked for', () => {
    const noise = gps.rangeNoise(20_000, 5, 8)
    expect(Math.sqrt(noise.reduce((sum, v) => sum + v * v, 0) / noise.length)).toBeCloseTo(5, 1)
  })
})

describe('measure', () => {
  it('is exact by default', () => {
    for (const signal of gps.measure(satellites, phone)) {
      expect(signal).toMatchObject({ state: 'direct', distance: 1000, extra: 0 })
      expect(signal.noise).toBeCloseTo(0, 12)
      expect(signal.range).toBeCloseTo(1000, 9)
    }
  })

  it('adds the clock error and the noise, and repeats for a seed', () => {
    const options = { clockError: 1e-6, sigma: 5, seed: 4 }
    const signals = gps.measure(satellites, phone, options)
    expect(gps.measure(satellites, phone, options)).toEqual(signals)
    for (const s of signals) expect(s.range).toBeCloseTo(1000 + 299.792458 + s.noise, 9)
  })

  it('keeps the noise while the phone and the satellites move', () => {
    const before = gps.measure(satellites, phone, { sigma: 5 })
    const after = gps.measure(satellites.map((s) => ({ x: s.x + 50, y: s.y - 9 })), { x: 30, y: 40 }, { sigma: 5 })
    expect(after.map((s) => s.noise)).toEqual(before.map((s) => s.noise))
  })

  it('gives no range for a blocked signal and a late one for a bounce', () => {
    const buildings = [
      { x: -40, y: 25, width: 20, height: 30 },
      { x: 60, y: -50, width: 30, height: 200 },
    ]
    const city = [{ x: -300, y: 400 }, { x: 1000, y: 0 }, { x: 0, y: -1000 }]
    const lost = gps.measure(city, phone, { buildings, sigma: 5 })
    expect(lost.map((s) => s.state)).toEqual(['blocked', 'blocked', 'direct'])
    expect(lost.map((s) => s.range === null)).toEqual([true, true, false])
    const late = gps.measure(city, phone, { buildings, sigma: 5, reflections: true })
    expect(late[0]).toMatchObject({ state: 'reflected', distance: 500 })
    expect(late[0]!.range).toBeCloseTo(580 + late[0]!.noise, 9)
    // A satellite's noise does not depend on whether the others arrive.
    expect(late[2]!.range).toBe(lost[2]!.range)
  })
})

describe('coarseEstimate', () => {
  it('misses by a seeded amount that follows the phone', () => {
    const a = gps.coarseEstimate(phone, 20, 3)
    const b = gps.coarseEstimate({ x: 100, y: -50 }, 20, 3)
    expect(gps.coarseEstimate(phone, 20, 3)).toEqual(a)
    expect(gps.coarseEstimate(phone, 20, 4)).not.toEqual(a)
    expect(b.x - a.x).toBeCloseTo(100, 9)
    expect(b.y - a.y).toBeCloseTo(-50, 9)
    expect(a.sigma).toBe(20)
  })

  it('does not repeat the draws of the range noise', () => {
    const { x, y } = gps.coarseEstimate(phone, 5, 1)
    const noise = gps.rangeNoise(6, 5, 1)
    for (const v of noise) for (const w of [x, y]) expect(Math.abs(v - w)).toBeGreaterThan(1e-6)
  })
})

// Figure 7 from end to end. One building hides the right-hand satellite, and another mirrors it: the bounce at
// (500, -d) makes the path 2 x hypot(500, d), which is 1,040 m when d is sqrt(520^2 - 500^2). That is case T9.
describe('walking into the city', () => {
  const d = Math.sqrt(520 ** 2 - 500 ** 2)
  const hides = { x: 40, y: -10, width: 20, height: 60 }
  const mirrors = { x: 400, y: -d - 60, width: 200, height: 60 }
  const buildings = [hides, mirrors]
  const fixWith = (options: gps.MeasureOptions, solving: gps.SolveOptions = {}) => {
    const signals = gps.measure(satellites, phone, options)
    return gps.solve(satellites, signals.map((s) => s.range), { start: phone, ...solving })
  }

  it('loses the hidden satellite and still finds the phone with the other three', () => {
    const fix = fixWith({ buildings })
    expect(fix.used).toBe(3)
    expect(gps.distance(fix.estimate!, phone)).toBeLessThan(1e-6)
  })

  it('jumps 20 m when the signal arrives by the bounce, and is confidently wrong', () => {
    const fix = fixWith({ buildings, reflections: true })
    expect(fix.used).toBe(4)
    expect(fix.estimate!.x).toBeCloseTo(-19.8000978, 5)
    expect(fix.estimate!.bias).toBeCloseTo(9.9019986, 5)
    const ellipse = gps.uncertainty(fix.covariance)
    expect(ellipse.ok && gps.isInside(ellipse, fix.estimate!, phone)).toBe(false)
  })

  it('jumps less with outside help and a wider spread', () => {
    const coarse = { ...phone, sigma: 20 }
    const fix = fixWith({ buildings, reflections: true }, { sigma: 20, coarse })
    expect(fix.estimate!.x).toBeCloseTo(-13.245, 3)
  })

  it('has no fix in a courtyard until the outside help is on', () => {
    const courtyard = [
      { x: 40, y: -60, width: 20, height: 120 },
      { x: -60, y: -60, width: 20, height: 120 },
      { x: -40, y: 40, width: 80, height: 20 },
    ]
    expect(fixWith({ buildings: courtyard }).status).toBe('too-few-satellites')
    const helped = fixWith({ buildings: courtyard }, { coarse: gps.coarseEstimate(phone, 20) })
    expect(helped).toMatchObject({ ok: true, used: 1 })
  })
})
