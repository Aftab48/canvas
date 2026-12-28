import { createRandom } from '@/lib/random'
import { measuredRange, distance, type Point } from './range'
import type { CoarseEstimate } from './solve'
import { visible, type Building, type Visibility } from './visible'

export interface MeasureOptions {
  /** How far ahead the phone's clock is, in seconds. Default 0. */
  clockError?: number
  /** Spread (one standard deviation) of the timing noise, in metres. Default 0: exact ranges. */
  sigma?: number
  /** Picks the draw of noise. A "New noise" button adds 1. The same seed always gives the same noise. Default 1. */
  seed?: number
  /** Default none. */
  buildings?: readonly Building[]
  /** Whether a blocked signal may arrive off a wall. Default false. */
  reflections?: boolean
}

/** What happened to one satellite's signal. */
export interface Signal extends Visibility {
  /** Measured range in metres, the radius of the circle to draw. Null when blocked, which `solve` accepts. */
  range: number | null
  /** The true straight distance, in metres. */
  distance: number
  /** The noise in `range`, in metres. Drawn for a blocked signal too. */
  noise: number
}

/**
 * Noise for each of `count` ranges, in metres. The first satellite always gets the first draw, so the noise of one
 * satellite does not change when another is added, moved or blocked.
 */
export function rangeNoise(count: number, sigma: number, seed: number): number[] {
  const random = createRandom(seed)
  return Array.from({ length: count }, () => random.gaussian(0, sigma))
}

/**
 * What the phone receives from every satellite, in their order. Figures 1, 3, 5, 6 and 7. Follow it with
 * `solve(satellites, signals.map((s) => s.range), ...)`.
 *
 * Moving a satellite or the phone keeps the noise, so a drag shows the effect of the move and nothing else.
 */
export function measure(
  satellites: readonly Point[],
  phone: Point,
  { clockError = 0, sigma = 0, seed = 1, buildings = [], reflections = false }: MeasureOptions = {},
): Signal[] {
  const noises = rangeNoise(satellites.length, sigma, seed)
  return satellites.map((satellite, i) => {
    const path = visible(satellite, phone, buildings, { reflections })
    const noise = noises[i]!
    return {
      ...path,
      range: path.state === 'blocked' ? null : measuredRange(satellite, phone, { clockError, extra: path.extra, noise }),
      distance: distance(satellite, phone),
      noise,
    }
  })
}

/**
 * The rough position that Wi-Fi and cell masts give, for `solve`'s `coarse` option. Figure 7. It misses the phone by
 * a seeded amount that stays the same while the phone moves.
 *
 * No official figure for the accuracy of Wi-Fi or cell positioning was found, so `sigma` (metres) is a setting of the
 * model, and the figure must say so.
 */
export function coarseEstimate(phone: Point, sigma: number, seed = 1): CoarseEstimate {
  // Its own sequence, so that a figure can use one seed for the ranges and for this.
  const random = createRandom(~seed)
  return { x: phone.x + random.gaussian(0, sigma), y: phone.y + random.gaussian(0, sigma), sigma }
}
