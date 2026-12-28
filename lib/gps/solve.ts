import { distance, range, type Point } from './range'

/** Default spread (one standard deviation) of the timing noise on one range, in metres. */
export const RANGE_SIGMA = 5

/** Stop when a step is shorter than this, in metres. */
const TOLERANCE = 1e-6
const MAX_STEPS = 50
/** Below this, measured against its own scale, the matrix has no usable inverse. */
const SINGULAR = 1e-12
/** How much worse a second answer may fit and still count, in squared spreads: -2 ln 0.05, so the noise makes it at
 *  least a twentieth as likely as the first. The same number as the 95% ellipse uses. */
const INDISTINGUISHABLE = 5.991465

/** A rough position from another source, such as Wi-Fi and cell masts, with its own spread in metres. */
export interface CoarseEstimate extends Point {
  sigma: number
}

/** Where the phone works out it is. */
export interface Estimate extends Point {
  /**
   * The phone's clock error as a distance, in metres: positive when the clock is ahead and every circle is too big.
   * Null when no satellite was heard and the clock was not known beforehand. `nanoseconds(bias)` for display.
   */
  bias: number | null
}

export interface SolveOptions {
  /**
   * Leave out to solve for the clock as well (needs three satellites). Give the clock error in seconds, 0 for a
   * perfect clock, to solve for position only (needs two; three to rule out a second answer). Figure 3 passes 0.
   */
  knownClockError?: number
  /**
   * Where to start. It matters when two places fit the ranges equally well, because the nearer one is found. Pass
   * the last fix, or simply the phone's place, which makes the figure a pure function of its state. A start without
   * `bias` gets the clock error that fits best there; figure 5 passes `bias: 0` so that the circles begin oversized.
   * When left out, five starts are tried and the best fit is kept.
   */
  start?: Point & { bias?: number | null }
  /** Outside help to blend in. Figure 7's "Wi-Fi and cell help". One satellite is then enough, and none returns it as is. */
  coarse?: CoarseEstimate | null
  /**
   * Spread of one range in metres, as the phone believes it to be, the same for every satellite. Default
   * `RANGE_SIGMA`. Sets the covariance and how hard `coarse` pulls. Without `coarse` it does not move the estimate.
   */
  sigma?: number
}

/** One step of the solver. Step 0 is the start, before anything is corrected. */
export interface Iteration extends Point {
  /** Clock error in metres at this step. */
  bias: number
  /**
   * Radius to draw round each satellite, in metres: the measured range less the clock error found so far, not below
   * 0. In the order of the satellites, null where there was no range.
   */
  radii: (number | null)[]
  /** Measured less computed range for each satellite, in metres. Null where there was no range. */
  residuals: (number | null)[]
  /** Root mean square of the residuals, in metres: how badly the circles miss the estimate. */
  rms: number
  /** How far this step moved the position and the clock together, in metres. 0 at the start. The last steps are
   *  often smaller than a pixel, so a play-through can stop at the first one below its own limit. */
  moved: number
}

/**
 * How uncertain a fix is, in square metres. Order x, y, clock. Feed it to `uncertainty`.
 */
export interface Covariance {
  xx: number
  xy: number
  yy: number
  xb: number
  yb: number
  /** Clock variance. 0 when the clock was known, null when no satellite was heard. */
  bb: number | null
  /** The range spread that went in, in metres. */
  sigma: number
}

/**
 * - `too-few-satellites`: fewer ranges than unknowns.
 * - `singular`: seen from where the steps ended, the satellites lie in at most two directions (with a known clock: on
 *   one line), so the ranges cannot settle a position. Noise does this to tightly bunched satellites too: within a fan
 *   of 20 degrees or less, some draws fit best endlessly far away.
 * - `not-converged`: the steps never settled. Mostly a satellite that stands almost on the phone: with 5 m of noise
 *   about 1 fix in 100 fails at 15 m, and none in 5,000 did at 50 m. Keep them apart.
 * - `bad-input`: lists of different length, a number that is not finite, or a spread that is not above 0.
 */
export type SolveFailure = 'too-few-satellites' | 'singular' | 'not-converged' | 'bad-input'

export interface Solved {
  ok: true
  /** `coarse-only`: no satellite was heard, and the outside estimate is returned unchanged. */
  status: 'converged' | 'coarse-only'
  estimate: Estimate
  /** Measured less computed range at the estimate, in metres, in the order of the satellites. Null where no range.
   *  Three satellites with an unknown clock always give 0, right or wrong: they are no proof of accuracy. */
  residuals: (number | null)[]
  covariance: Covariance
  /** Every step from the start to the estimate, both included. Empty for `coarse-only`. */
  iterations: Iteration[]
  /** How many ranges were used. */
  used: number
}

export interface Unsolved {
  ok: false
  status: SolveFailure
  estimate: null
  covariance: null
  /** The steps taken before it gave up. All finite. */
  iterations: Iteration[]
  used: number
}

/** The answer of `solve`. Check `ok` first. `covariance` can go to `uncertainty` without checking. */
export type Fix = Solved | Unsolved

interface Problem {
  /** Only the satellites with a range. */
  satellites: Point[]
  ranges: number[]
  /** Clock error in metres when it is known, otherwise null. */
  knownBias: number | null
  coarse: CoarseEstimate | null
  /** Weight of the coarse estimate, with each range weighing 1. */
  pull: number
}

type State = [x: number, y: number, bias: number]

interface Descent {
  status: 'converged' | 'singular' | 'not-converged'
  at: State
  path: State[]
  cost: number
  /** Inverse of the normal matrix at the end, as xx, xy, yy, xb, yb, bb. */
  inverse: Inverse
}
type Inverse = [number, number, number, number, number, number]

const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length

/** Sum of squared misfits, in square metres. */
function misfit({ satellites, ranges, coarse, pull }: Problem, [x, y, bias]: State) {
  let sum = coarse ? pull * ((coarse.x - x) ** 2 + (coarse.y - y) ** 2) : 0
  for (let i = 0; i < ranges.length; i++) {
    sum += (ranges[i]! - Math.hypot(x - satellites[i]!.x, y - satellites[i]!.y) - bias) ** 2
  }
  return sum
}

/** Gauss-Newton with step halving, from one start. */
function descend(problem: Problem, start: State): Descent {
  const { satellites, ranges, knownBias, coarse, pull } = problem
  const clock = knownBias === null ? 1 : 0
  let at = start
  let cost = misfit(problem, at)
  const path = [at]
  let status: Descent['status'] = 'not-converged'
  let inverse: Inverse = [0, 0, 0, 0, 0, 0]

  for (let step = 0; step <= MAX_STEPS; step++) {
    // Normal matrix, symmetric: rows (a b c), (b d e), (c e f). Right-hand side: g.
    let [a, b, c, d, e, f, g0, g1, g2] = [0, 0, 0, 0, 0, 0, 0, 0, 0]
    for (let i = 0; i < ranges.length; i++) {
      const dx = at[0] - satellites[i]!.x
      const dy = at[1] - satellites[i]!.y
      const r = Math.max(Math.hypot(dx, dy), 1e-9)
      const ux = dx / r
      const uy = dy / r
      const v = ranges[i]! - r - at[2]
      a += ux * ux
      b += ux * uy
      c += ux * clock
      d += uy * uy
      e += uy * clock
      f += clock
      g0 += ux * v
      g1 += uy * v
      g2 += v * clock
    }
    if (coarse) {
      a += pull
      d += pull
      g0 += pull * (coarse.x - at[0])
      g1 += pull * (coarse.y - at[1])
    }
    // A known clock leaves its row empty. Any number there keeps it out of the way.
    if (!clock) f = (a + d) / 2

    const A = d * f - e * e
    const B = c * e - b * f
    const C = b * e - c * d
    const det = a * A + b * B + c * C
    if (!(Math.abs(det) > SINGULAR * ((a + d + f) / 3) ** 3)) {
      status = 'singular'
      break
    }
    inverse = [A / det, B / det, (a * f - c * c) / det, C / det, (b * c - a * e) / det, (a * d - b * b) / det]
    if (status === 'converged' || step === MAX_STEPS) break

    const [xx, xy, yy, xb, yb, bb] = inverse
    const move: State = [xx * g0 + xy * g1 + xb * g2, xy * g0 + yy * g1 + yb * g2, xb * g0 + yb * g1 + bb * g2]
    let share = 1
    let next = at
    let nextCost = cost
    // A full step can overshoot. Halve it until the misfit stops rising.
    for (; share > 1e-9; share /= 2) {
      next = [at[0] + share * move[0], at[1] + share * move[1], at[2] + share * move[2]]
      nextCost = misfit(problem, next)
      if (nextCost <= cost * (1 + 1e-12) + 1e-15) break
    }
    if (share <= 1e-9) break
    at = next
    cost = nextCost
    // The last correction is too small to see, so it sharpens the final step instead of adding one.
    if (Math.hypot(...move) < TOLERANCE) {
      status = 'converged'
      if (path.length > 1) path.pop()
    }
    path.push(at)
  }
  return { status, at, path, cost, inverse }
}

/** The clock error that fits best at a place, in metres. */
const biasAt = ({ satellites, ranges, knownBias }: Problem, place: Point) =>
  knownBias ?? mean(ranges.map((r, i) => r - distance(place, satellites[i]!)))

const from = (problem: Problem, place: Point): State => [place.x, place.y, biasAt(problem, place)]

/** The middle of the satellites, and that point moved each way by the size of the layout. */
function defaultStarts({ satellites }: Problem): Point[] {
  const x = mean(satellites.map((s) => s.x))
  const y = mean(satellites.map((s) => s.y))
  const reach = Math.max(...satellites.map((s) => distance(s, { x, y })), 1)
  return [
    { x, y },
    { x, y: y + reach },
    { x, y: y - reach },
    { x: x + reach, y },
    { x: x - reach, y },
  ]
}

const isPlace = (p: Point) => Number.isFinite(p.x) && Number.isFinite(p.y)

/** The ranges that can be used, or null when the input makes no sense. */
function prepare(
  satellites: readonly Point[],
  measuredRanges: readonly (number | null)[],
  { knownClockError, start, coarse = null, sigma = RANGE_SIGMA }: SolveOptions,
): Problem | null {
  if (satellites.length !== measuredRanges.length || !(sigma > 0) || !Number.isFinite(sigma)) return null
  if (knownClockError !== undefined && !Number.isFinite(knownClockError)) return null
  if (start && !(isPlace(start) && Number.isFinite(start.bias ?? 0))) return null
  if (coarse && !(isPlace(coarse) && coarse.sigma > 0 && Number.isFinite(coarse.sigma))) return null
  const heard = satellites.filter((_, i) => measuredRanges[i] !== null)
  const ranges = measuredRanges.filter((r) => r !== null)
  if (!heard.every(isPlace) || !ranges.every(Number.isFinite)) return null
  return {
    satellites: heard,
    ranges,
    knownBias: knownClockError === undefined ? null : range(knownClockError),
    coarse,
    pull: coarse ? (sigma / coarse.sigma) ** 2 : 0,
  }
}

/**
 * Finds the position, and the clock error with it, that best fits the measured ranges. Iterative least squares.
 * Figures 1, 3, 5 and 7, and the fixes in figure 6.
 *
 * Takes 0.01 ms with a `start` and 0.03 ms without one on a desktop, so it can run on every pointer move. It never
 * throws and never returns NaN: when there is no answer, `ok` is false and `status` says why.
 * When the steps from `start` end singular, other starts are tried, and the fix can be a far place with a small ellipse.
 *
 * @param satellites Where the satellites are, in metres.
 * @param measuredRanges One distance in metres for each satellite, or null for a satellite that was not heard.
 */
export function solve(
  satellites: readonly Point[],
  measuredRanges: readonly (number | null)[],
  options: SolveOptions = {},
): Fix {
  const { start, sigma = RANGE_SIGMA } = options
  const problem = prepare(satellites, measuredRanges, options)
  if (!problem) return { ok: false, status: 'bad-input', estimate: null, covariance: null, iterations: [], used: 0 }
  const { ranges, knownBias, coarse } = problem
  const used = ranges.length
  const fail = (status: SolveFailure, path: State[] = []): Unsolved => ({
    ok: false,
    status,
    estimate: null,
    covariance: null,
    iterations: path.map(describe),
    used,
  })

  function describe([x, y, bias]: State, step: number, path: State[]): Iteration {
    const [fromX, fromY, fromBias] = path[Math.max(0, step - 1)]!
    const residuals = measuredRanges.map((r, i) => (r === null ? null : r - distance({ x, y }, satellites[i]!) - bias))
    return {
      x,
      y,
      bias,
      radii: measuredRanges.map((r) => (r === null ? null : Math.max(0, r - bias))),
      residuals,
      rms: Math.sqrt(residuals.reduce<number>((sum, v) => sum + (v ?? 0) ** 2, 0) / used),
      moved: Math.hypot(x - fromX, y - fromY, bias - fromBias),
    }
  }

  if (used === 0 && coarse) {
    const variance = coarse.sigma ** 2
    return {
      ok: true,
      status: 'coarse-only',
      estimate: { x: coarse.x, y: coarse.y, bias: knownBias },
      residuals: measuredRanges.map(() => null),
      covariance: { xx: variance, xy: 0, yy: variance, xb: 0, yb: 0, bb: null, sigma },
      iterations: [],
      used,
    }
  }
  if (used < (coarse ? 1 : knownBias === null ? 3 : 2)) return fail('too-few-satellites')

  let best: Descent | null = null
  let singular = false
  let first: Descent | null = null
  const attempt = (state: State) => {
    const found = descend(problem, state)
    first ??= found
    singular ||= found.status === 'singular'
    if (found.status === 'converged' && (!best || found.cost < best.cost)) best = found
  }
  if (start) attempt([start.x, start.y, knownBias ?? start.bias ?? biasAt(problem, start)])
  else if (coarse) attempt(from(problem, coarse))
  if (!best) for (const place of defaultStarts(problem)) attempt(from(problem, place))
  if (!best) return fail(singular ? 'singular' : 'not-converged', first!.path)

  const { at, path, inverse } = best as Descent
  const iterations = path.map(describe)
  const [xx, xy, yy, xb, yb, bb] = inverse.map((q) => q * sigma ** 2) as Inverse
  return {
    ok: true,
    status: 'converged',
    estimate: { x: at[0], y: at[1], bias: at[2] },
    residuals: iterations.at(-1)!.residuals,
    covariance: { xx, xy, yy, xb, yb, bb: knownBias === null ? bb : 0, sigma },
    iterations,
    used,
  }
}

/**
 * A second place that fits the ranges as well as the first, or null when the fix is the only answer.
 *
 * Two layouts have one. Satellites in a straight line cannot tell the phone from its mirror image across that line
 * (figure 3's trap, and part of figure 6's). Three satellites with an unknown clock can have two exact answers for
 * some places of the phone (figure 5). "As well" allows for the noise: a slightly worse fit counts when a range
 * spread of `sigma` could explain the difference. Costs about 0.01 ms.
 *
 * ponytail: a search from six starts, not the closed form. With satellites near the edge of the map it misses only
 * answers several kilometres away; with three satellites anywhere it finds about 9 in 10. Solve the quadratic (it is
 * in tests/gps/solve.test.ts) if a figure needs every one.
 *
 * @param fix What `solve` returned for the same satellites, ranges and options.
 */
export function otherFix(
  satellites: readonly Point[],
  measuredRanges: readonly (number | null)[],
  fix: Fix,
  options: SolveOptions = {},
): Estimate | null {
  const problem = prepare(satellites, measuredRanges, options)
  if (!problem || !fix.ok || fix.used === 0) return null
  const { sigma = RANGE_SIGMA } = options
  const [middle, ...around] = defaultStarts(problem) as [Point, ...Point[]]

  // The long axis of the layout, and the estimate mirrored in it.
  let [xx, xy, yy] = [0, 0, 0]
  for (const s of problem.satellites) {
    xx += (s.x - middle.x) ** 2
    xy += (s.x - middle.x) * (s.y - middle.y)
    yy += (s.y - middle.y) ** 2
  }
  const twice = Math.atan2(2 * xy, xx - yy)
  const dx = fix.estimate.x - middle.x
  const dy = fix.estimate.y - middle.y
  const mirrored = {
    x: middle.x + dx * Math.cos(twice) + dy * Math.sin(twice),
    y: middle.y + dx * Math.sin(twice) - dy * Math.cos(twice),
  }

  const limit = misfit(problem, [fix.estimate.x, fix.estimate.y, fix.estimate.bias ?? 0]) + INDISTINGUISHABLE * sigma ** 2
  const apart = distance(middle, around[0]!) / 1000
  let best: Descent | null = null
  for (const place of [mirrored, middle, ...around]) {
    const found = descend(problem, from(problem, place))
    if (found.status !== 'converged' || found.cost > limit || (best && found.cost >= best.cost)) continue
    if (distance({ x: found.at[0], y: found.at[1] }, fix.estimate) > apart) best = found
  }
  return best && { x: best.at[0], y: best.at[1], bias: best.at[2] }
}
