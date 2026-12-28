import { crossings } from './circles'
import { apart, ontoLine } from './place'
import { distance, measuredRange, type Point } from './range'
import { otherFix, solve } from './solve'

// Figure 3: which places three circles leave for a phone whose clock is right, and where its satellites and its phone may
// stand. The keys are those of the words in strings/en.ts, which tests/gps/essay.test.ts checks against the layouts.

/** In metres. These ranges are exact, so a second place has to fit them to the millimetre and not to the noise. */
const EXACT = 0.001
/** With the second crossing nearer to the phone than this, in metres, there is little left for the third circle to settle. */
const CLOSE = 20

export interface CrossingsReading {
  /** `touch` when the phone and all three satellites are in one line, so that the circles only graze each other. */
  verdict: 'one-place' | 'two-places' | 'touch'
  /** The radius of each circle, in metres. */
  ranges: [number, number, number]
  /** Where circles A and B cross besides the phone's place. That place itself when they only touch there. */
  second: Point
  /** How far that is from the phone, in metres. */
  away: number
  /** By how much circle C misses it, in metres. A whole number of centimetres, so that a miss of nothing prints as 0 m. */
  miss: number
  /** The satellites stand in one line, to the centimetre. */
  inLine: boolean
}

const offLine = (point: Point, a: Point, b: Point) => distance(point, ontoLine(point, a, b, Infinity))

/** What a phone with a perfect clock gets out of three satellites. */
export function judgeCrossings([a, b, c]: readonly [Point, Point, Point], phone: Point): CrossingsReading {
  const satellites = [a, b, c]
  const ranges: CrossingsReading['ranges'] = [measuredRange(a, phone), measuredRange(b, phone), measuredRange(c, phone)]
  const options = { knownClockError: 0, start: phone, sigma: EXACT }
  const fix = solve(satellites, ranges, options)
  const second = crossings(a, ranges[0], b, ranges[1]).reduce((far, at) => (distance(at, phone) > distance(far, phone) ? at : far), phone)
  return {
    verdict: !fix.ok ? 'touch' : otherFix(satellites, ranges, fix, options) ? 'two-places' : 'one-place',
    ranges,
    second,
    away: distance(second, phone),
    miss: Math.round(Math.abs(distance(second, c) - ranges[2]) * 100) / 100,
    inLine: offLine(c, a, b) < 0.01,
  }
}

/** Which caption of figure 3 is true of a layout. One place can fit because the two crossings of A and B are almost one. */
export const crossingsCaption = ({ verdict, away }: Pick<CrossingsReading, 'verdict' | 'away'>): CrossingsReading['verdict'] | 'close' =>
  verdict === 'one-place' && away < CLOSE ? 'close' : verdict

/** The ground that the satellites and the phone share, in metres. */
export interface Ground {
  /** Half its size each way from 0,0. */
  half: Point
  /** The least distance between any two things on it. */
  gap: number
  /** How near a satellite has to come to the line through the other two to be put on it. */
  catches: number
}

/**
 * Where one of four things ends up when the reader wants it at a place: 0 to 2 are the satellites and 3 is the phone. It
 * stays on the ground and is pushed out from whatever it comes too close to. Null when that leaves it no room.
 *
 * A satellite that comes near the line through the other two lands on it, or nobody would ever hit it. With the keys it
 * does so only on its way to the line. Otherwise a press away from it, shorter than `catches`, would be taken back. On the
 * line it keeps its distance along it: pushed out in any other direction, a satellite dragged up against its neighbour
 * would stop a few centimetres beside the line.
 */
export function standAmong(places: readonly Point[], index: number, wanted: Point, byKey: boolean, { half, gap, catches }: Ground): Point | null {
  const others = places.filter((_, i) => i !== index)
  const within = (value: number, most: number) => Math.min(Math.max(value, -most), most)
  // Rounding puts a push to exactly the gap, or ten key presses to exactly the line, a hair to either side of it.
  const hair = 1e-6
  const isFree = (at: Point) =>
    Math.abs(at.x) <= half.x && Math.abs(at.y) <= half.y && others.every((other) => distance(at, other) > gap - hair)

  const at = apart({ x: within(wanted.x, half.x), y: within(wanted.y, half.y) }, others, gap)
  if (!isFree(at)) return null
  if (index > 2) return at
  const [a, b] = others as [Point, Point]
  const landed = apart(ontoLine(at, a, b, catches + hair), [a, b], gap)
  const isComing = !byKey || offLine(at, a, b) < offLine(places[index]!, a, b)
  return isComing && isFree(landed) ? landed : at
}
