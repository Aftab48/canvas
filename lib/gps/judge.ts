import { measure } from './measure'
import { distance, type Point } from './range'
import { otherFix, solve, type Estimate } from './solve'
import { fan, uncertainty, type Ellipse, type NoEllipse } from './uncertainty'

// What the figures of the essay make of a state, as keys. strings/en.ts holds the words for each key, and
// tests/gps/essay.test.ts checks that those words are true wherever the key comes up.

export interface Noise {
  /** Spread of the timing noise, in metres. */
  sigma: number
  /** The chance that the oval holds the phone, 0 to 1. */
  confidence: number
}

/**
 * The oval that a layout of satellites gives, whatever the noise does: from exact ranges, so that it depends on where
 * the satellites stand and on nothing else. Figures 1 and 6.
 */
export function layoutOval(satellites: readonly Point[], phone: Point, { sigma, confidence }: Noise): Ellipse | NoEllipse {
  const exact = measure(satellites, phone).map(({ range }) => range)
  return uncertainty(solve(satellites, exact, { start: phone, sigma }).covariance, confidence)
}

/** Under this many degrees of fan the solver can land among the satellites and call the place it finds tight. */
const LEAST_FAN = 30
/** An oval that reaches further than this, in metres, says nothing on a map this size. */
const MOST_REACH = 300

export type LayoutReading =
  | { verdict: 'no-fix'; fan: number }
  | {
      /** `two-places` when `other` fits the timings about as well. Otherwise the grade of the oval. */
      verdict: 'two-places' | NonNullable<Ellipse['grade']>
      /** Degrees of the circle round the phone that the satellites fill. */
      fan: number
      oval: Ellipse
      /** Where the phone says it is, from the noisy timings. */
      fix: Estimate
      /** How far that is from where it is, in metres. */
      miss: number
      other: Estimate | null
    }

/** What a phone gets out of one set of noisy timings from these satellites, and the verdict on it. Figure 1. */
export function judgeLayout(satellites: readonly Point[], phone: Point, { seed, ...noise }: Noise & { seed: number }): LayoutReading {
  const { sigma } = noise
  const filled = fan(satellites, phone)
  const oval = layoutOval(satellites, phone, noise)
  const timings = measure(satellites, phone, { sigma, seed }).map(({ range }) => range)
  const reading = solve(satellites, timings, { start: phone, sigma })
  if (filled < LEAST_FAN || !oval.ok || !oval.grade || oval.radius > MOST_REACH || !reading.ok) return { verdict: 'no-fix', fan: filled }
  const other = otherFix(satellites, timings, reading, { sigma })
  return {
    verdict: other ? 'two-places' : oval.grade,
    fan: filled,
    oval,
    fix: reading.estimate,
    miss: distance(reading.estimate, phone),
    other,
  }
}

/**
 * Which caption of figure 1 is true of a layout. `last` is what the reader did last.
 *
 * A poor fix has two. With all the satellites in one quarter of the circle the oval points at them, so the phone knows
 * its direction from them and not its distance. From 90 degrees on they stand in two groups, and the oval lies across
 * the line that joins those.
 */
export function layoutCaption({ verdict, fan }: LayoutReading, last: 'none' | 'drag' | 'measure') {
  if (verdict === 'no-fix' || verdict === 'two-places') return verdict
  if (last === 'none') return 'start'
  if (last === 'measure') return 'again'
  if (verdict === 'poor') return fan < 90 ? 'poor-one-side' : 'poor-two-groups'
  return verdict
}
