import { describe, expect, it } from 'vitest'
import { createRandom } from '@/lib/random'
import * as gps from '@/lib/gps'

const points = (...pairs: [number, number][]): gps.Point[] => pairs.map(([x, y]) => ({ x, y }))
const rangesTo = (satellites: gps.Point[], phone: gps.Point, bias = 0) =>
  satellites.map((s) => gps.distance(s, phone) + bias)
const origin = { x: 0, y: 0 }

function solved(...args: Parameters<typeof gps.solve>): gps.Solved {
  const fix = gps.solve(...args)
  if (!fix.ok) throw new Error(`expected a fix, got ${fix.status}`)
  return fix
}

/** Within 1e-6 m, the tolerance of the hand-worked cases. */
function expectAt({ estimate }: gps.Solved, x: number, y: number, bias: number, tolerance = 1e-6) {
  for (const [got, want] of [[estimate.x, x], [estimate.y, y], [estimate.bias!, bias]] as const) {
    expect(Math.abs(got - want)).toBeLessThanOrEqual(tolerance)
  }
}

const cross = points([1000, 0], [0, 1000], [-1000, 0], [0, -1000])
const minimal = points([300, 400], [-300, 400], [0, -500])
const uneven = points([1300, 1400], [500, 2200], [1800, -500], [300, -1400])
const inLine = points([-600, 0], [0, 0], [800, 0])
const twoAnswers = points([0, 0], [-3, 1], [3, 1])

describe('hand-worked cases', () => {
  it('T1: four satellites, perfect clock', () => {
    const fix = solved(cross, [1000, 1000, 1000, 1000], { start: { x: 100, y: 50, bias: 0 } })
    expectAt(fix, 0, 0, 0)
    expect(fix.iterations.length - 1).toBeLessThanOrEqual(4)
  })

  it('T2: the same with the clock 300 m fast, step by step', () => {
    const fix = solved(cross, [1300, 1300, 1300, 1300], { start: { x: 100, y: 50, bias: 0 } })
    expectAt(fix, 0, 0, 300)
    const expected = [
      [100, 50, 0],
      [-0.0737178, -0.5900521, 303.161258],
      [0, 0, 300.0000884],
      [0, 0, 300],
    ]
    expect(fix.iterations).toHaveLength(4)
    fix.iterations.forEach((step, i) => {
      expect(step.x).toBeCloseTo(expected[i]![0]!, 6)
      expect(step.y).toBeCloseTo(expected[i]![1]!, 6)
      expect(step.bias).toBeCloseTo(expected[i]![2]!, 6)
    })
    expect(gps.nanoseconds(fix.estimate.bias!)).toBeCloseTo(1000.69, 2)
  })

  it('T1 and T2: covariance diag(1/2, 1/2, 1/4) times the noise variance', () => {
    const { covariance } = solved(cross, [1300, 1300, 1300, 1300], { sigma: 5 })
    expect(covariance.xx).toBeCloseTo(12.5, 9)
    expect(covariance.yy).toBeCloseTo(12.5, 9)
    expect(covariance.bb).toBeCloseTo(6.25, 9)
    for (const zero of [covariance.xy, covariance.xb, covariance.yb]) expect(zero).toBeCloseTo(0, 9)
  })

  /**
   * By hand: the satellites stand 500 m away, on 3-4-5 triangles, so 500 + 150 = 650 each. The directions are (0.6, 0.8),
   * (-0.6, 0.8) and (0, -1). Their x² add up to 0.72, so xx = 1 / 0.72 = 25/18. Their y² add up to 2.28 and their -y to
   * -0.6, over three satellites: 2.28 * 3 - 0.36 = 6.48, so yy = 3 / 6.48 = 25/54, bb = 2.28 / 6.48 = 19/54 and
   * yb = 0.6 / 6.48 = 5/54.
   */
  it('T3: the fewest satellites, with a clock error', () => {
    const fix = solved(minimal, [650, 650, 650], { sigma: 1 })
    expectAt(fix, 0, 0, 150)
    for (const v of fix.residuals) expect(v).toBeCloseTo(0, 6)
    expect(fix.covariance.xx).toBeCloseTo(25 / 18, 6)
    expect(fix.covariance.yy).toBeCloseTo(25 / 54, 6)
    expect(fix.covariance.bb).toBeCloseTo(19 / 54, 6)
    expect(fix.covariance.yb).toBeCloseTo(5 / 54, 6)
    expect(fix.covariance.xy).toBeCloseTo(0, 6)
    expect(fix.covariance.xb).toBeCloseTo(0, 6)
  })

  /**
   * By hand: from the phone at (1000, 1000) the satellites lie (300, 400), (-500, 1200), (800, -1500) and (-700, -2400)
   * away, which is 500, 1300, 1700 and 2500 m by Pythagoras, and 120 m more each for the clock. The covariance was worked
   * out by a script of its own that shares no code with the solver.
   */
  it('T4: an uneven layout, solvable with pencil', () => {
    const fix = solved(uneven, [620, 1420, 1820, 2620], { sigma: 1 })
    expectAt(fix, 1000, 1000, 120)
    expect(fix.covariance.xx).toBeCloseTo(1.304544, 6)
    expect(fix.covariance.yy).toBeCloseTo(0.3136225, 6)
    expect(fix.covariance.xy).toBeCloseTo(0.0038248, 6)
    expect(fix.covariance.bb).toBeCloseTo(0.2636937, 6)
    expect(fix.covariance.xb).toBeCloseTo(0.1322883, 6)
    expect(fix.covariance.yb).toBeCloseTo(-0.0089637, 6)
  })

  it('T5: noise that does not fit', () => {
    const fix = solved(cross, [1004, 998, 998, 1000], { start: { ...origin, bias: 0 } })
    const first = fix.iterations[1]!
    expect([first.x, first.y, first.bias].map((v) => +v.toFixed(9) + 0)).toEqual([-3, 1, 0])
    expectAt(fix, -2.9969985, 1.0010075, -0.002496)
    ;[1.004998, -1.000992, 0.998992, -1.002998].forEach((v, i) => expect(fix.residuals[i]).toBeCloseTo(v, 6))
    expect(fix.residuals.reduce<number>((sum, v) => sum + v! ** 2, 0)).toBeCloseTo(4.0159959, 6)
    expect(fix.iterations.at(-1)!.rms).toBeCloseTo(Math.sqrt(4.0159959 / 4), 6)
  })

  it('T6: two satellites and a coarse estimate', () => {
    const satellites = points([1000, 0], [-1000, 0])
    const coarse = { x: 4, y: 6, sigma: 1 }
    const fix = solved(satellites, [1000, 1000], { sigma: 1, coarse })
    expectAt(fix, 4 / 3, 6, 0, 0.02)
    expectAt(fix, 1.3333653, 6.0000213, -0.018)
    expect(fix.covariance.xx).toBeCloseTo(1 / 3, 3)
    expect(fix.covariance.yy).toBeCloseTo(1, 3)
    expect(fix.covariance.bb).toBeCloseTo(1 / 2, 3)
    expect(gps.solve(satellites, [1000, 1000])).toMatchObject({ ok: false, status: 'too-few-satellites', used: 2 })
  })

  it('T7: bunched satellites', () => {
    const bunched = points([0, 1000], [600, 800], [-600, 800])
    const { covariance } = solved(bunched, [1000, 1000, 1000], { sigma: 1, start: origin })
    expect(covariance.xx).toBeCloseTo(1.388889, 6)
    expect(covariance.yy).toBeCloseTo(37.5, 6)
    expect(covariance.bb).toBeCloseTo(28.5, 6)
    expect(covariance.yb).toBeCloseTo(32.5, 6)
  })

  /**
   * By hand: from (0, -3) the satellites are 3, 5 and 5 away, with a clock that is right. From (0, 1) they are 1, 3 and 3
   * away, and a clock 2 fast makes that 3, 5 and 5 as well.
   */
  it('T8: two right answers, and the start decides', () => {
    const below = solved(twoAnswers, [3, 5, 5], { start: { x: 0.5, y: -5, bias: 0 } })
    const above = solved(twoAnswers, [3, 5, 5], { start: { x: 0.5, y: 2, bias: 0 } })
    expectAt(below, 0, -3, 0)
    expectAt(above, 0, 1, 2)
    expectAt(solved(twoAnswers, [3, 5, 5]), 0, 1, 2)
    for (const fix of [below, above]) for (const v of fix.residuals) expect(v).toBeCloseTo(0, 6)
  })

  it('T9: one signal 40 m late, without and with a coarse estimate', () => {
    const late = [1040, 1000, 1000, 1000]
    const alone = solved(cross, late, { start: { ...origin, bias: 0 } })
    expect(alone.iterations[1]!.x).toBeCloseTo(-20, 9)
    expect(alone.iterations[1]!.bias).toBeCloseTo(10, 9)
    expectAt(alone, -19.8000978, 0, 9.9019986)
    ;[10, -10, 10, -10].forEach((v, i) => expect(Math.abs(alone.residuals[i]! - v)).toBeLessThan(0.3))
    const coarse = { ...origin, sigma: 20 }
    expect(solved(cross, late, { sigma: 5, coarse }).estimate.x).toBeCloseTo(-19.206, 3)
    expect(solved(cross, late, { sigma: 20, coarse }).estimate.x).toBeCloseTo(-13.245, 3)
  })

  it('T10: two directions only', () => {
    const satellites = points([1000, 0], [500, 0], [-1000, 0])
    for (const options of [{}, { start: origin }, { start: { x: 5, y: 40 } }]) {
      const fix = gps.solve(satellites, [1000, 500, 1000], options)
      expect(fix).toMatchObject({ ok: false, status: 'singular', estimate: null, covariance: null, used: 3 })
      expect(fix.iterations.length).toBeGreaterThan(0)
    }
  })
})

describe('satellites in a straight line', () => {
  const ranges = rangesTo(inLine, { x: 100, y: 300 }, 50)

  it('finds the side the start is on, and an answer without a start', () => {
    expectAt(solved(inLine, ranges, { start: { x: 66, y: 100, bias: 0 } }), 100, 300, 50)
    expectAt(solved(inLine, ranges, { start: { x: 66, y: -100, bias: 0 } }), 100, -300, 50)
    const fix = solved(inLine, ranges)
    expectAt(fix, 100, 300 * Math.sign(fix.estimate.y), 50)
  })

  it('recovers when the start itself is on the line', () => {
    expect(Math.abs(solved(inLine, ranges, { start: { x: 100, y: 0 } }).estimate.y)).toBeCloseTo(300, 6)
  })

  it.each([
    [1000, 7.11],
    [300, 2.38],
    [100, 2.45],
    [30, 5.77],
    [10, 16.59],
    [1, 165],
  ])('has the listed dilution with the phone %d m off the line', (y, expected) => {
    const phone = { x: 100, y }
    const { covariance } = solved(inLine, rangesTo(inLine, phone), { sigma: 1, start: phone })
    expect(Math.abs(Math.sqrt(covariance.xx + covariance.yy) - expected)).toBeLessThan(y === 1 ? 0.5 : 0.006)
  })
})

describe('otherFix', () => {
  it('finds the mirror image across a line of satellites, tilted or not, clock known or not', () => {
    for (const degrees of [0, 30, 90, 145]) {
      const turn = ({ x, y }: gps.Point) => {
        const a = (degrees * Math.PI) / 180
        return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) }
      }
      const satellites = [...inLine, { x: 300, y: 0 }].map(turn)
      const phone = turn({ x: 100, y: 300 })
      const mirrored = turn({ x: 100, y: -300 })
      for (const options of [{ start: phone }, { start: phone, knownClockError: 0 }]) {
        const ranges = rangesTo(satellites, phone)
        const other = gps.otherFix(satellites, ranges, gps.solve(satellites, ranges, options), options)
        expect(gps.distance(other!, mirrored)).toBeLessThan(1e-5)
      }
    }
  })

  it('finds the second exact answer of T8 from either side', () => {
    for (const [y, otherY, otherBias] of [[-5, 1, 2], [2, -3, 0]] as const) {
      const options = { sigma: 0.01, start: { x: 0.5, y, bias: 0 } }
      const other = gps.otherFix(twoAnswers, [3, 5, 5], gps.solve(twoAnswers, [3, 5, 5], options), options)!
      expect(other.x).toBeCloseTo(0, 5)
      expect(other.y).toBeCloseTo(otherY, 5)
      expect(other.bias).toBeCloseTo(otherBias, 5)
    }
  })

  it('is null for a layout with one answer, for a failed fix, and once a coarse estimate settles it', () => {
    const ranges = rangesTo(cross, { x: 40, y: 70 }, 20)
    expect(gps.otherFix(cross, ranges, gps.solve(cross, ranges))).toBeNull()
    expect(gps.otherFix(inLine, [1, 2], gps.solve(inLine, [1, 2]))).toBeNull()
    const lineRanges = rangesTo(inLine, { x: 100, y: 300 })
    const options = { coarse: { x: 110, y: 280, sigma: 30 } }
    const fix = solved(inLine, lineRanges, options)
    expect(gps.distance(fix.estimate, { x: 100, y: 300 })).toBeLessThan(5)
    expect(gps.otherFix(inLine, lineRanges, fix, options)).toBeNull()
  })

  it('never invents an answer: checked against the quadratic for three satellites', () => {
    const random = createRandom(3)
    const spot = () => ({ x: random.float(-1000, 1000), y: random.float(-1000, 1000) })
    let two = 0
    let found = 0
    for (let i = 0; i < 3000; i++) {
      const satellites = [spot(), spot(), spot()]
      const phone = { x: random.float(-500, 500), y: random.float(-500, 500) }
      const ranges = rangesTo(satellites, phone, 100)
      const roots = exactAnswers(satellites, ranges)
      const options = { start: phone, sigma: 1e-3 }
      const other = gps.otherFix(satellites, ranges, gps.solve(satellites, ranges, options), options)
      const second = roots.find((root) => gps.distance(root, phone) > 5)
      if (second) two++
      if (other && gps.distance(other, phone) > 5) {
        found++
        expect(second).toBeDefined()
        expect(gps.distance(other, second!) / gps.distance(second!, phone)).toBeLessThan(0.01)
      }
    }
    expect(two).toBeGreaterThan(500)
    expect(found / two).toBeGreaterThan(0.85)
  })
})

/**
 * Three satellites solved without iteration, as a check that shares nothing with the library. Subtracting the first
 * circle from the others leaves x and y as straight-line functions of the clock error, and the first circle then
 * gives a quadratic for it.
 */
function exactAnswers(satellites: gps.Point[], ranges: number[]): gps.Point[] {
  const [s1, s2, s3] = satellites as [gps.Point, gps.Point, gps.Point]
  const [r1, r2, r3] = ranges as [number, number, number]
  const row = (s: gps.Point, r: number) => [
    2 * (s.x - s1.x),
    2 * (s.y - s1.y),
    s.x ** 2 + s.y ** 2 - s1.x ** 2 - s1.y ** 2 - (r ** 2 - r1 ** 2),
    2 * (r - r1),
  ]
  const [a, b, p, q] = row(s2, r2) as [number, number, number, number]
  const [c, d, u, v] = row(s3, r3) as [number, number, number, number]
  const det = a * d - b * c
  const x0 = (p * d - b * u) / det - s1.x
  const x1 = (q * d - b * v) / det
  const y0 = (a * u - p * c) / det - s1.y
  const y1 = (a * v - q * c) / det
  const A = x1 ** 2 + y1 ** 2 - 1
  const B = 2 * (x0 * x1 + y0 * y1 + r1)
  const root = Math.sqrt(Math.max(0, B ** 2 - 4 * A * (x0 ** 2 + y0 ** 2 - r1 ** 2)))
  return [(-B + root) / (2 * A), (-B - root) / (2 * A)]
    .filter((bias) => ranges.every((r) => r - bias >= -1e-6))
    .map((bias) => ({ x: s1.x + x0 + x1 * bias, y: s1.y + y0 + y1 * bias }))
}

describe('a known clock', () => {
  it('needs only position: three circles, one point', () => {
    const phone = { x: 120, y: -80 }
    const fix = solved(minimal, rangesTo(minimal, phone), { knownClockError: 0, start: phone })
    expectAt(fix, 120, -80, 0)
    expect(fix.covariance).toMatchObject({ xb: 0, yb: 0, bb: 0 })
    // The T3 rows without the clock column: sums 0.72 and 2.28.
    const { covariance } = solved(minimal, [500, 500, 500], { knownClockError: 0, sigma: 1 })
    expect(covariance.xx).toBeCloseTo(1 / 0.72, 6)
    expect(covariance.yy).toBeCloseTo(1 / 2.28, 6)
  })

  it('has one answer where an unknown clock leaves two', () => {
    const options = { knownClockError: 0, sigma: 0.01 }
    const fix = solved(twoAnswers, [3, 5, 5], options)
    expectAt(fix, 0, -3, 0)
    expect(gps.otherFix(twoAnswers, [3, 5, 5], fix, options)).toBeNull()
  })

  it('takes the error in seconds', () => {
    const knownClockError = 150 / gps.SPEED_OF_LIGHT
    expectAt(solved(minimal, [650, 650, 650], { knownClockError }), 0, 0, 150)
  })

  it('settles for two satellites, with the mirror answer on offer, and refuses one', () => {
    const pair = points([-500, 0], [500, 0])
    const options = { knownClockError: 0, start: { x: 10, y: 50 } }
    const ranges = rangesTo(pair, { x: 0, y: 200 })
    const fix = solved(pair, ranges, options)
    expectAt(fix, 0, 200, 0)
    expect(gps.otherFix(pair, ranges, fix, options)!.y).toBeCloseTo(-200, 6)
    expect(gps.solve([origin], [5], { knownClockError: 0 }).status).toBe('too-few-satellites')
  })

  it('is singular when every satellite is in the same line of sight', () => {
    const satellites = points([500, 0], [800, 0], [1000, 0])
    expect(gps.solve(satellites, rangesTo(satellites, origin), { knownClockError: 0, start: origin }).status).toBe('singular')
  })
})

describe('a coarse estimate', () => {
  const coarse = { x: 40, y: -30, sigma: 25 }

  it('is returned as it is when no satellite is heard', () => {
    const fix = solved(cross, [null, null, null, null], { coarse })
    expect(fix).toMatchObject({
      status: 'coarse-only',
      estimate: { x: 40, y: -30, bias: null },
      covariance: { xx: 625, yy: 625, xy: 0, bb: null },
      residuals: [null, null, null, null],
      used: 0,
    })
  })

  it('is enough with a single satellite, which then only sets the clock', () => {
    const fix = solved(cross, [1300, null, null, null], { coarse })
    expectAt(fix, 40, -30, 1300 - Math.hypot(960, 30))
    expect(fix.covariance.xx).toBeCloseTo(625, 6)
  })

  it('barely moves four good satellites', () => {
    const fix = solved(cross, rangesTo(cross, origin), { sigma: 5, coarse })
    expect(gps.distance(fix.estimate, origin)).toBeLessThan(2)
    expect(fix.covariance.xx).toBeLessThan(12.5)
  })
})

describe('signals that did not arrive', () => {
  it('skips them and keeps the order', () => {
    const satellites = [...minimal, { x: 700, y: 0 }]
    const fix = solved([satellites[0]!, satellites[3]!, satellites[1]!, satellites[2]!], [650, null, 650, 650])
    expectAt(fix, 0, 0, 150)
    expect(fix.used).toBe(3)
    expect(fix.residuals[1]).toBeNull()
    expect(fix.iterations[0]!.radii[1]).toBeNull()
    expect(fix.residuals[3]).toBeCloseTo(0, 6)
  })

  it('leaves them out of the root mean square too', () => {
    const whole = solved(cross, [1004, 998, 998, 1000])
    const withGap = solved([origin, ...cross], [null, 1004, 998, 998, 1000])
    expect(withGap.iterations.at(-1)!.rms).toBeCloseTo(whole.iterations.at(-1)!.rms, 9)
  })
})

describe('iterations', () => {
  it('carries what figure 5 draws: circles that shrink onto one point', () => {
    const satellites = points([0, -1000], [866, 500], [-866, 500])
    const phone = { x: 120, y: -80 }
    const ranges = gps.measure(satellites, phone, { clockError: 500 * gps.NANOSECOND }).map((s) => s.range)
    const { iterations, estimate } = solved(satellites, ranges, { start: { x: -500, y: 400, bias: 0 } })
    const first = iterations[0]!
    const last = iterations.at(-1)!
    expect(first).toMatchObject({ x: -500, y: 400, bias: 0, radii: ranges, moved: 0 })
    expect(last).toMatchObject(estimate)
    expect(gps.nanoseconds(last.bias)).toBeCloseTo(500, 6)
    last.radii.forEach((r, i) => expect(r).toBeCloseTo(gps.distance(satellites[i]!, phone), 6))
    iterations.slice(1).forEach((step, i) => expect(step.rms).toBeLessThan(iterations[i]!.rms))
    iterations.slice(2).forEach((step, i) => expect(step.moved).toBeLessThan(iterations[i + 1]!.moved))
    expect(last.moved).toBeGreaterThan(0)
  })

  it('never gives a negative radius', () => {
    const { iterations } = solved(cross, [1000, 1000, 1000, 1000], { start: { x: 0, y: 0, bias: 5000 } })
    expect(iterations[0]!.radii).toEqual([0, 0, 0, 0])
  })
})

describe('finding the answer from anywhere', () => {
  // Shares of random layouts solved, from the notes: 100% on a ring, 99.90% and 100% anywhere with five starts.
  it.each([
    ['ring', 3, 0.99],
    ['ring', 4, 1],
    ['ring', 5, 1],
    ['anywhere', 4, 0.99],
    ['anywhere', 5, 0.99],
  ] as const)('%s, %d satellites', (layout, count, least) => {
    const random = createRandom(21)
    let right = 0
    for (let i = 0; i < 2000; i++) {
      const satellites = Array.from({ length: count }, () => {
        const angle = random.float(0, 2 * Math.PI)
        return layout === 'ring'
          ? { x: 1000 * Math.cos(angle), y: 1000 * Math.sin(angle) }
          : { x: random.float(-1000, 1000), y: random.float(-1000, 1000) }
      })
      const phone = { x: random.float(-500, 500), y: random.float(-500, 500) }
      const fix = gps.solve(satellites, rangesTo(satellites, phone, random.float(-300, 300)))
      if (fix.ok && gps.distance(fix.estimate, phone) < 1e-3) right++
    }
    expect(right / 2000).toBeGreaterThanOrEqual(least)
  })

  it('survives a phone or a start exactly on a satellite', () => {
    const phone = cross[0]!
    expectAt(solved(cross, rangesTo(cross, { x: 10, y: 20 }), { start: phone }), 10, 20, 0)
    const fix = gps.solve(cross, rangesTo(cross, phone), { start: phone })
    if (fix.ok) expect(gps.distance(fix.estimate, phone)).toBeLessThan(1e-3)
  })
})

describe('failures come back as a status', () => {
  const fine = [1000, 1000, 1000, 1000]
  const statuses = (satellites: gps.Point[]) =>
    new Set(
      Array.from({ length: 1000 }, (_, seed) => {
        const signals = gps.measure(satellites, origin, { clockError: 3e-7, sigma: 5, seed })
        return gps.solve(satellites, signals.map((s) => s.range), { start: origin }).status
      }),
    )
  const at = (degrees: number, far = 900) => {
    const angle = (degrees * Math.PI) / 180
    return { x: far * Math.cos(angle), y: far * Math.sin(angle) }
  }

  it('says singular when noise defeats a tight bunch, and never fails in a 30 degree fan', () => {
    expect(statuses([85, 90, 95].map((d) => at(d)))).toEqual(new Set(['converged', 'singular']))
    expect(statuses([75, 90, 105].map((d) => at(d)))).toEqual(new Set(['converged']))
  })

  it('can answer from another start with a far place and a small ellipse when the bunch defeats the first', () => {
    const satellites = [0, 1 / 3, 2 / 3, 1].map((d) => at(d))
    const signals = gps.measure(satellites, origin, { sigma: 5, seed: 131 })
    const fix = solved(satellites, signals.map((s) => s.range), { start: origin })
    // It did not come from the start: the first step kept is one of the others.
    expect(fix.iterations[0]!.x).toBeGreaterThan(800)
    expect(gps.distance(fix.estimate, origin)).toBeCloseTo(898, 0)
    const ellipse = gps.uncertainty(fix.covariance)
    expect(ellipse).toMatchObject({ ok: true, grade: 'tight' })
    expect(ellipse.ok && ellipse.radius).toBeCloseTo(23.2, 1)
  })

  it('may not settle with a satellite on the phone, and always does with it 50 m away', () => {
    const others = [90, 210, 330].map((d) => at(d))
    expect(statuses([origin, ...others])).toContain('not-converged')
    expect(statuses([at(20, 50), ...others])).toEqual(new Set(['converged']))
  })

  it('too few satellites', () => {
    expect(gps.solve([], []).status).toBe('too-few-satellites')
    expect(gps.solve(cross.slice(0, 2), [1000, 1000]).status).toBe('too-few-satellites')
    expect(gps.solve(cross, [1000, null, null, 1000])).toMatchObject({ status: 'too-few-satellites', used: 2 })
  })

  it.each<[string, Parameters<typeof gps.solve>]>([
    ['lists of different length', [cross, [1000, 1000, 1000]]],
    ['a range that is not a number', [cross, [NaN, 1000, 1000, 1000]]],
    ['an endless range', [cross, [Infinity, 1000, 1000, 1000]]],
    ['a satellite nowhere', [[...cross.slice(1), { x: NaN, y: 0 }], fine]],
    ['no spread', [cross, fine, { sigma: 0 }]],
    ['an endless spread', [cross, fine, { sigma: Infinity }]],
    ['a clock error that is not a number', [cross, fine, { knownClockError: NaN }]],
    ['a start nowhere', [cross, fine, { start: { x: NaN, y: 0 } }]],
    ['a start with a broken clock', [cross, fine, { start: { x: 0, y: 0, bias: NaN } }]],
    ['a coarse estimate nowhere', [cross, fine, { coarse: { x: 0, y: NaN, sigma: 1 } }]],
    ['a coarse estimate with no spread', [cross, fine, { coarse: { x: 0, y: 0, sigma: 0 } }]],
  ])('%s', (_, args) => {
    expect(gps.solve(...args)).toMatchObject({ ok: false, status: 'bad-input', estimate: null, iterations: [] })
  })

  it('never throws and never leaks a number that is not finite', () => {
    const random = createRandom(99)
    const seen = new Set<string>()
    const check = (value: unknown): void => {
      if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true)
      else if (value && typeof value === 'object') Object.values(value).forEach(check)
    }
    for (let i = 0; i < 4000; i++) {
      // Whole numbers on a small grid make coincident, collinear and shared points common.
      const size = random.pick([3, 1000, 1e7])
      const spot = () => ({ x: random.int(-size, size), y: random.int(-size, size) })
      const satellites = Array.from({ length: random.int(0, 6) }, spot)
      const ranges = satellites.map(() => random.pick([null, 0, -size, random.float(0, 3 * size), random.float(0, size)]))
      const options: gps.SolveOptions = {
        ...(random.float() < 0.3 && { knownClockError: random.float(-1e-6, 1e-6) }),
        ...(random.float() < 0.5 && { start: spot() }),
        ...(random.float() < 0.3 && { coarse: { ...spot(), sigma: random.pick([0.01, 20, 1e6]) } }),
      }
      const fix = gps.solve(satellites, ranges, options)
      seen.add(fix.status)
      check(fix)
      check(gps.otherFix(satellites, ranges, fix, options))
      check(gps.uncertainty(fix.covariance))
    }
    expect([...seen].sort()).toEqual(['coarse-only', 'converged', 'not-converged', 'singular', 'too-few-satellites'])
  })
})

describe('speed and repeatability', () => {
  it('gives the same answer for the same input', () => {
    const args = [uneven, [623, 1417, 1822, 2618], { sigma: 5 }] as const
    expect(gps.solve(...args)).toEqual(gps.solve(...args))
  })

  it('leaves its input alone', () => {
    const satellites = Object.freeze(cross.map((s) => Object.freeze({ ...s })))
    expect(gps.solve(satellites, Object.freeze([1004, 998, 998, 1000])).ok).toBe(true)
  })

  it('solves in well under a millisecond', () => {
    const run = () => {
      const started = performance.now()
      for (let i = 0; i < 2000; i++) gps.solve(cross, [1304, 1298, 1298, 1300])
      return (performance.now() - started) / 2000
    }
    run()
    // About 0.01 on a desktop. The wide margin is for a busy test machine.
    expect(run()).toBeLessThan(0.25)
  })
})
