import { describe, expect, it } from 'vitest'
import * as gps from '@/lib/gps'

const block = (xx: number, xy: number, yy: number): gps.Covariance => ({ xx, xy, yy, xb: 0, yb: 0, bb: 0, sigma: 1 })

function ellipse(covariance: gps.Covariance | null, confidence?: number): gps.Ellipse {
  const result = gps.uncertainty(covariance, confidence)
  if (!result.ok) throw new Error(result.status)
  return result
}

const direction = (degrees: number, far = 1000) => ({
  x: far * Math.cos((degrees * Math.PI) / 180),
  y: far * Math.sin((degrees * Math.PI) / 180),
})
const phone = { x: 0, y: 0 }

/** The ellipse of a layout, without noise in the ranges, for a phone in the middle. */
function layout(satellites: gps.Point[], sigma = 1) {
  const ranges = gps.measure(satellites, phone).map((s) => s.range)
  return ellipse(gps.solve(satellites, ranges, { start: phone, sigma }).covariance)
}

describe('the ellipse of a covariance', () => {
  it.each([
    [[2, 1, 2], 45, 4.239622, 2.447747],
    [[41, -12, 34], -36.869898, 17.308184, 12.238734],
    [[0.5, 0, 0.5], 0, 1.730818, 1.730818],
  ] as const)('%j', ([xx, xy, yy], angle, major, minor) => {
    const drawn = ellipse(block(xx, xy, yy), 0.95)
    expect(drawn.angle).toBeCloseTo(angle, 6)
    expect(drawn.semiMajor).toBeCloseTo(major, 6)
    expect(drawn.semiMinor).toBeCloseTo(minor, 6)
    expect(drawn.radius).toBe(drawn.semiMajor)
  })

  it('points the long axis up when only y is uncertain', () => {
    expect(ellipse(block(1, 0, 4)).angle).toBe(90)
  })

  it.each([
    [1 - Math.exp(-0.5), 1, 9],
    [0.5, 1.17741, 6],
    [0.68, 1.509592, 6],
    [0.9, 2.145966, 6],
    [0.95, 2.447747, 6],
    [0.99, 3.034854, 6],
  ])('confidence %f reaches %f standard deviations', (confidence, k, digits) => {
    expect(ellipse(block(1, 0, 1), confidence).semiMajor).toBeCloseTo(k, digits)
  })

  it('uses 95% unless told otherwise', () => {
    expect(ellipse(block(1, 0, 1))).toEqual(ellipse(block(1, 0, 1), 0.95))
  })

  it('keeps a flat covariance flat', () => {
    const drawn = ellipse(block(1, 1, 1))
    expect(drawn.semiMinor).toBe(0)
    expect(drawn.semiMajor).toBeCloseTo(2.447747 * Math.SQRT2, 6)
  })

  it('answers bad input with a status', () => {
    expect(gps.uncertainty(null)).toEqual({ ok: false, status: 'no-fix' })
    for (const bad of [0, 1, -1, 2, NaN]) expect(gps.uncertainty(block(1, 0, 1), bad)).toEqual({ ok: false, status: 'bad-confidence' })
    for (const bad of [block(NaN, 0, 1), block(-1, 0, 1), block(Infinity, 0, 1), { ...block(1, 0, 1), sigma: 0 }]) {
      expect(gps.uncertainty(bad)).toEqual({ ok: false, status: 'bad-covariance' })
    }
  })
})

describe('dilution', () => {
  it('matches the hand cases T1, T3, T4 and T7', () => {
    const t1 = layout([0, 90, 180, 270].map((d) => direction(d)))
    expect(t1.dilution!.horizontal).toBeCloseTo(1, 9)
    expect(t1.dilution!.clock).toBeCloseTo(0.5, 9)
    expect(t1.dilution!.total).toBeCloseTo(1.118034, 6)

    const t3 = [{ x: 300, y: 400 }, { x: -300, y: 400 }, { x: 0, y: -500 }]
    expect(layout(t3).dilution!.horizontal).toBeCloseTo(1.360828, 6)

    const t4 = [{ x: 300, y: 400 }, { x: -500, y: 1200 }, { x: 800, y: -1500 }, { x: -700, y: -2400 }]
    expect(layout(t4).dilution!.horizontal).toBeCloseTo(1.2720717, 6)

    const t7 = [{ x: 0, y: 1000 }, { x: 600, y: 800 }, { x: -600, y: 800 }]
    expect(layout(t7).dilution!.horizontal).toBeCloseTo(6.236096, 6)
  })

  it('gives the listed 95% axes for 5 m of noise', () => {
    const t1 = layout([0, 90, 180, 270].map((d) => direction(d)), 5)
    expect(t1.semiMajor).toBeCloseTo(8.654092, 6)
    expect(t1.semiMinor).toBeCloseTo(8.654092, 6)
    const t3 = layout([{ x: 300, y: 400 }, { x: -300, y: 400 }, { x: 0, y: -500 }], 5)
    expect(t3.semiMajor).toBeCloseTo(14.423487, 6)
    expect(t3.semiMinor).toBeCloseTo(8.327404, 6)
    expect(t3.angle).toBeCloseTo(0, 6)
  })

  it('does not depend on the noise or on how far the satellites are', () => {
    const near = layout([10, 100, 250].map((d) => direction(d, 300)), 1)
    const far = layout([10, 100, 250].map((d) => direction(d, 5000)), 8)
    expect(far.dilution!.horizontal).toBeCloseTo(near.dilution!.horizontal, 6)
    expect(far.semiMajor).toBeCloseTo(8 * near.semiMajor, 5)
  })

  it.each([3, 4, 6, 8])('is lowest, 2 / sqrt(n), with %d satellites evenly round the phone', (n) => {
    const { dilution } = layout(Array.from({ length: n }, (_, i) => direction(17 + (360 * i) / n)))
    expect(dilution!.horizontal).toBeCloseTo(2 / Math.sqrt(n), 9)
    expect(dilution!.clock).toBeCloseTo(1 / Math.sqrt(n), 9)
    expect(gps.bestDilution(n)).toBeCloseTo(dilution!.horizontal, 9)
  })

  it.each([
    [120, 0.6667, 0.6667, 1.155, 'tight'],
    [90, 0.5, 1.5, 1.414, 'tight'],
    [60, 0.6667, 6, 2.582, 'loose'],
    [45, 1, 17.4853, 4.299, 'loose'],
    [30, 2, 83.5692, 9.25, 'poor'],
    [20, 4.2743, 412.4301, 20.413, 'poor'],
    [10, 16.5817, 6499.0104, 80.719, 'poor'],
  ])('fan of %d degrees each side', (alpha, xx, yy, horizontal, grade) => {
    const satellites = [90, 90 + alpha, 90 - alpha].map((d) => direction(d))
    const { covariance } = gps.solve(satellites, [1000, 1000, 1000], { start: phone, sigma: 1 })
    expect(covariance!.xx).toBeCloseTo(xx, 4)
    expect(covariance!.yy).toBeCloseTo(yy, 3)
    const drawn = ellipse(covariance)
    expect(drawn.dilution!.horizontal).toBeCloseTo(horizontal, 3)
    expect(drawn.grade).toBe(grade)
    // The ellipse stretches towards the bunch, not across it.
    if (alpha < 90) expect(Math.abs(drawn.angle)).toBeCloseTo(90, 3)
  })

  it('makes a 60 degree fan 8 times worse than satellites all round', () => {
    const bunched = layout([60, 90, 120].map((d) => direction(d)))
    expect(bunched.dilution!.horizontal / gps.bestDilution(3)).toBeCloseTo(8.01, 2)
  })

  it('says nothing about the satellites when none was heard', () => {
    for (const options of [{}, { knownClockError: 0 }]) {
      const fix = gps.solve([phone], [null], { ...options, coarse: { x: 1, y: 2, sigma: 20 } })
      const drawn = ellipse(fix.covariance)
      expect(drawn.radius).toBeCloseTo(20 * 2.447747, 4)
      expect(drawn).toMatchObject({ dilution: null, grade: null })
    }
  })

  it('counts a known clock as no uncertainty', () => {
    const satellites = [0, 90, 180, 270].map((d) => direction(d))
    const fix = gps.solve(satellites, [1000, 1000, 1000, 1000], { knownClockError: 0 })
    expect(ellipse(fix.covariance).dilution).toMatchObject({ clock: 0 })
  })
})

describe('fan', () => {
  it('is the smallest part of the sky that holds every satellite', () => {
    expect(gps.fan([0, 90, 180, 270].map((d) => direction(d)), phone)).toBeCloseTo(270, 9)
    expect(gps.fan([60, 90, 120].map((d) => direction(d)), phone)).toBeCloseTo(60, 9)
    expect(gps.fan([350, 5, 20].map((d) => direction(d)), phone)).toBeCloseTo(30, 9)
    expect(gps.fan([170, 190].map((d) => direction(d)), phone)).toBeCloseTo(20, 9)
  })

  it('is 0 when there is nothing to spread', () => {
    expect(gps.fan([], phone)).toBe(0)
    expect(gps.fan([direction(40)], phone)).toBe(0)
    expect(gps.fan([phone, direction(40)], phone)).toBe(0)
    expect(gps.fan([direction(40), direction(40, 300)], phone)).toBeCloseTo(0, 9)
  })
})

describe('onEdge', () => {
  it('gives the ends of both axes, and a point on the outline in any direction', () => {
    const drawn = ellipse(block(41, -12, 34), 0.95)
    const centre = { x: 30, y: -8 }
    const { angle, semiMajor, semiMinor } = drawn
    expect(gps.distance(gps.onEdge(drawn, centre, angle), centre)).toBeCloseTo(semiMajor, 9)
    expect(gps.distance(gps.onEdge(drawn, centre, angle + 90), centre)).toBeCloseTo(semiMinor, 9)
    for (let degrees = 0; degrees < 360; degrees += 7) {
      const { x, y } = gps.onEdge(drawn, centre, degrees)
      expect((((Math.atan2(y - centre.y, x - centre.x) * 180) / Math.PI + 360) % 360)).toBeCloseTo(degrees, 6)
      const at = (share: number) => ({ x: centre.x + (x - centre.x) * share, y: centre.y + (y - centre.y) * share })
      expect([at(0.999), at(1.001)].map((point) => gps.isInside(drawn, centre, point))).toEqual([true, false])
    }
  })
})

describe('isInside', () => {
  it('follows the axes of the ellipse', () => {
    const drawn = ellipse(block(41, -12, 34)) // long axis 17.3 at -36.87 degrees, short axis 12.24
    const centre = { x: 100, y: 200 }
    const at = (along: number, across: number) => ({
      x: centre.x + along * 0.8 + across * 0.6,
      y: centre.y - along * 0.6 + across * 0.8,
    })
    expect(gps.isInside(drawn, centre, at(17, 0))).toBe(true)
    expect(gps.isInside(drawn, centre, at(17.4, 0))).toBe(false)
    expect(gps.isInside(drawn, centre, at(0, 12))).toBe(true)
    expect(gps.isInside(drawn, centre, at(0, 12.5))).toBe(false)
  })

  it('holds the true position 95% of the time', () => {
    const satellites = [{ x: 1300, y: 1400 }, { x: 500, y: 2200 }, { x: 1800, y: -500 }, { x: 300, y: -1400 }]
    const truth = { x: 1000, y: 1000 }
    let inside = 0
    const trials = 20_000
    for (let seed = 0; seed < trials; seed++) {
      const signals = gps.measure(satellites, truth, { clockError: 4e-7, sigma: 5, seed })
      const fix = gps.solve(satellites, signals.map((s) => s.range), { sigma: 5, start: truth })
      if (fix.ok && gps.isInside(ellipse(fix.covariance), fix.estimate, truth)) inside++
    }
    // One standard error is 0.15 of a percentage point.
    expect(Math.abs(inside / trials - 0.95)).toBeLessThan(0.006)
  })
})
