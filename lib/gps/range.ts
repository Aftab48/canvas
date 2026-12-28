/** Metres a second, exact by definition of the metre (NIST CODATA). */
export const SPEED_OF_LIGHT = 299_792_458

/** One billionth of a second, in seconds. A slider in billionths passes `value * NANOSECOND`. */
export const NANOSECOND = 1e-9

/** A place on the flat map, in metres. Which way y points is up to the figure, as long as it keeps to one way. */
export interface Point {
  x: number
  y: number
}

/** Straight-line distance in metres. Also the readout "how far the dot is from the phone". */
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/**
 * The distance radio covers in a time: seconds in, metres out. Figures 2 and 4.
 *
 * Works for a travel time and for a timing error alike, so a negative time gives a negative distance. A time
 * that is not a finite number gives 0, so that a figure never prints NaN.
 *
 * @example range(1000 * NANOSECOND) // 299.792458
 */
export const range = (seconds: number) => (Number.isFinite(seconds) ? SPEED_OF_LIGHT * seconds : 0)

/** The time in seconds a signal needs from one point to another. `range(travelTime(a, b))` is their distance. */
export const travelTime = (from: Point, to: Point) => distance(from, to) / SPEED_OF_LIGHT

/** The reverse of `range`, in billionths of a second for display: 299.792458 m gives 1,000. */
export const nanoseconds = (metres: number) => (metres / SPEED_OF_LIGHT) * 1e9

export interface RangeErrors {
  /** How far ahead the phone's clock is, in seconds. Ahead makes every circle too big. Default 0. */
  clockError?: number
  /** Extra path of a signal that arrived by a bounce, in metres. Default 0. */
  extra?: number
  /** Random timing noise, already turned into metres. Default 0. */
  noise?: number
}

/**
 * What the phone believes the distance to one satellite is, in metres: the time it thinks the signal took, turned
 * into a distance by `range`, plus what the detour and the noise add. This is the radius of the circle to draw.
 */
export const measuredRange = (
  satellite: Point,
  phone: Point,
  { clockError = 0, extra = 0, noise = 0 }: RangeErrors = {},
) => range(travelTime(satellite, phone) + clockError) + extra + noise
