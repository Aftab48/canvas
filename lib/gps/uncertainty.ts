import { distance, type Point } from './range'
import type { Covariance } from './solve'

export interface Dilution {
  /** Position spread in metres for each metre of range spread. 1 with four satellites evenly round the phone. */
  horizontal: number
  /** The same for the clock error, counted as a distance. 0 when the clock was known. */
  clock: number
  /** Both together. */
  total: number
}

export interface Ellipse {
  ok: true
  /** The chance, 0 to 1, that the true position is inside the ellipse, if the noise is random and nothing arrived late. */
  confidence: number
  /** Half the long axis, in metres. */
  semiMajor: number
  /** Half the short axis, in metres. */
  semiMinor: number
  /**
   * Direction of the long axis in degrees from +x towards +y, between -90 and 90. If the stage uses the same x
   * and y as the world, pass it to SVG `rotate()` as it is; if the figure flips y, negate it.
   */
  angle: number
  /**
   * The one number for the readout, in metres: the reach of the ellipse at its longest. The true position is within
   * it at least `confidence` of the time.
   */
  radius: number
  /**
   * How much the layout of the satellites magnifies the noise. Null when no satellite was heard. With a coarse
   * estimate blended in, this includes its help and is lower than the satellites alone would give.
   */
  dilution: Dilution | null
  /**
   * The verdict on the layout, from `dilution.horizontal`: `tight` up to 2, `loose` up to 5, `poor` above. The 5
   * follows the usual rule for the three-dimensional number (Blewitt; Freymueller). The 2 is this model's choice.
   * Null when no satellite was heard.
   */
  grade: 'tight' | 'loose' | 'poor' | null
}

export interface NoEllipse {
  ok: false
  /** `no-fix`: there was no covariance, because `solve` failed. The other two mean a bad argument. */
  status: 'no-fix' | 'bad-confidence' | 'bad-covariance'
}

/**
 * The ellipse to draw round a fix, and the numbers beside it. Figures 1, 6 and 7.
 *
 * Give it `fix.covariance` as it is; a failed fix comes back as `no-fix`. A layout close to useless gives an ellipse
 * larger than the map: compare `radius` with the map and say so in words instead of drawing it.
 *
 * @param confidence Above 0 and below 1. The figures use 0.95 and say so.
 */
export function uncertainty(covariance: Covariance | null, confidence = 0.95): Ellipse | NoEllipse {
  if (!covariance) return { ok: false, status: 'no-fix' }
  if (!(confidence > 0 && confidence < 1)) return { ok: false, status: 'bad-confidence' }
  const { xx, xy, yy, bb, sigma } = covariance
  const middle = (xx + yy) / 2
  const spread = Math.hypot((xx - yy) / 2, xy)
  if (!(xx >= 0 && yy >= 0 && sigma > 0) || !Number.isFinite(middle + spread)) return { ok: false, status: 'bad-covariance' }

  // Chi-square with two degrees of freedom: 95% gives 5.991, so 2.448 standard deviations.
  const scale = Math.sqrt(-2 * Math.log(1 - confidence))
  const semiMajor = scale * Math.sqrt(middle + spread)
  const horizontal = Math.sqrt(xx + yy) / sigma
  return {
    ok: true,
    confidence,
    semiMajor,
    semiMinor: scale * Math.sqrt(Math.max(0, middle - spread)),
    angle: (Math.atan2(2 * xy, xx - yy) * 90) / Math.PI,
    radius: semiMajor,
    dilution:
      bb === null ? null : { horizontal, clock: Math.sqrt(bb) / sigma, total: Math.sqrt(xx + yy + bb) / sigma },
    grade: bb === null ? null : horizontal <= 2 ? 'tight' : horizontal <= 5 ? 'loose' : 'poor',
  }
}

/** Whether a point is inside the ellipse drawn round `centre`. Figure 7: a late signal leaves the phone outside it. */
export function isInside({ semiMajor, semiMinor, angle }: Ellipse, centre: Point, point: Point) {
  const turn = (angle * Math.PI) / 180
  const dx = point.x - centre.x
  const dy = point.y - centre.y
  const along = dx * Math.cos(turn) + dy * Math.sin(turn)
  const across = dy * Math.cos(turn) - dx * Math.sin(turn)
  return (along / semiMajor) ** 2 + (across / semiMinor) ** 2 <= 1
}

/** The point of the ellipse drawn round `centre` that lies in a direction from there, in degrees from +x towards +y. Figures 1 and 6. */
export function onEdge({ semiMajor, semiMinor, angle }: Ellipse, centre: Point, degrees: number): Point {
  const way = (degrees * Math.PI) / 180
  const turned = way - (angle * Math.PI) / 180
  const reach = 1 / Math.hypot(Math.cos(turned) / semiMajor, Math.sin(turned) / semiMinor)
  return { x: centre.x + reach * Math.cos(way), y: centre.y + reach * Math.sin(way) }
}

/**
 * The lowest horizontal dilution that `count` satellites can give, which is with the satellites evenly round the
 * phone: 2 / sqrt(count). Divide `dilution.horizontal` by it for "8 times worse". Figure 6. Three or more satellites.
 */
export const bestDilution = (count: number) => 2 / Math.sqrt(count)

/**
 * The part of the sky the satellites fill as seen from the phone, in degrees: the smallest fan that holds them all.
 * 270 for four evenly round it, 0 for one satellite or none. Figures 1 and 6.
 */
export function fan(satellites: readonly Point[], phone: Point): number {
  const angles = satellites
    .filter((s) => distance(s, phone) > 0)
    .map((s) => (Math.atan2(s.y - phone.y, s.x - phone.x) * 180) / Math.PI)
    .sort((a, b) => a - b)
  if (angles.length < 2) return 0
  const gaps = angles.map((angle, i) => (i === 0 ? angle + 360 - angles.at(-1)! : angle - angles[i - 1]!))
  return 360 - Math.max(...gaps)
}
