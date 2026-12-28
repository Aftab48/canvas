import { distance, range, type Point } from './range'

/**
 * Where two circles cross: two points, or none when they are apart or one lies inside the other. Circles that just
 * touch give the same point twice. Figure 3, to show that two distances leave two places.
 */
export function crossings(a: Point, radiusA: number, b: Point, radiusB: number): Point[] {
  const between = distance(a, b)
  const along = (between ** 2 + radiusA ** 2 - radiusB ** 2) / (2 * between)
  const squared = radiusA ** 2 - along ** 2
  // Rounding can put touching circles a hair apart.
  if (!(squared > -1e-9 * radiusA ** 2)) return []
  const aside = Math.sqrt(Math.max(0, squared))
  const ux = (b.x - a.x) / between
  const uy = (b.y - a.y) / between
  const foot = { x: a.x + along * ux, y: a.y + along * uy }
  return [
    { x: foot.x - aside * uy, y: foot.y + aside * ux },
    { x: foot.x + aside * uy, y: foot.y - aside * ux },
  ]
}

type Three<T> = readonly [T, T, T]

export interface ClockCorrection {
  /** Radius to draw round each satellite, in metres: the measured range less the correction, not below 0. */
  radii: [number, number, number]
  /**
   * - `too-big`: some ground lies inside all three circles, so the correction is still too small.
   * - `meet`: all three pass within `tolerance` of one point.
   * - `too-small`: no ground lies inside all three, so the correction went too far.
   */
  state: 'too-big' | 'meet' | 'too-small'
  /** By how many metres a circle misses the crossing of the other two, at worst. Null when two do not cross. */
  gap: number | null
  /**
   * For each pair of circles, the crossing nearer the third satellite. With satellites spread evenly round the phone
   * these are the corners of the overlap or of the hole. One point when they meet. Empty when two do not cross.
   */
  corners: Point[]
}

/**
 * Three circles after taking a guessed clock error off every range. Figure 5's slider, before "Solve" is pressed.
 *
 * Put the phone inside the triangle of the satellites, clear of its sides. Then the circles share ground for as long
 * as the correction is too small and never after. With the phone outside they can go on overlapping past the truth,
 * so no verdict drawn from the circles alone would be right.
 *
 * @param correction The clock error to take off, in seconds. Positive shrinks the circles.
 * @param tolerance How close, in metres, counts as meeting.
 */
export function correctClock(
  satellites: Three<Point>,
  measuredRanges: Three<number>,
  correction: number,
  tolerance = 5,
): ClockCorrection {
  const radii = measuredRanges.map((r) => Math.max(0, r - range(correction))) as [number, number, number]
  const corners: Point[] = []
  // For each corner, how far the third circle reaches past it. Negative when it falls short.
  const reach: number[] = []
  for (const third of [0, 1, 2] as const) {
    const [a, b] = [(third + 1) % 3, (third + 2) % 3] as [0 | 1 | 2, 0 | 1 | 2]
    const [p, q] = crossings(satellites[a], radii[a], satellites[b], radii[b])
    if (!p || !q) {
      const apart = distance(satellites[a], satellites[b]) > radii[a] + radii[b]
      return { radii, state: apart ? 'too-small' : 'too-big', gap: null, corners: [] }
    }
    const [toP, toQ] = [distance(p, satellites[third]), distance(q, satellites[third])]
    corners.push(toP <= toQ ? p : q)
    reach.push(radii[third] - Math.min(toP, toQ))
  }
  const gap = Math.max(...reach.map(Math.abs))
  return { radii, state: gap <= tolerance ? 'meet' : Math.max(...reach) > 0 ? 'too-big' : 'too-small', gap, corners }
}
