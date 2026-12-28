import { correctClock, type ClockCorrection } from './circles'
import { distance, NANOSECOND, type Point } from './range'
import type { Fix, Iteration } from './solve'

// What figure 5 makes of a clock correction: how far the circles miss the phone, and which caption is true of that.

type Three<T> = readonly [T, T, T]

/** Three satellites, the distance to each as a phone with a wrong clock measures it, and where the phone really is. */
export interface ClockPuzzle {
  satellites: Three<Point>
  ranges: Three<number>
  phone: Point
}

export interface ClockReading extends ClockCorrection {
  /**
   * How far each circle runs past the phone, in metres, and below 0 how far it stops short of it. One number for all
   * three, because one clock put them all out.
   */
  miss: number
}

/** The three circles after taking this many billionths of a second off every timing. */
export function readClock({ satellites, ranges, phone }: ClockPuzzle, billionths: number): ClockReading {
  const circles = correctClock(satellites, ranges, billionths * NANOSECOND)
  return { ...circles, miss: circles.radii[0] - distance(satellites[0], phone) }
}

/** The start of the solver and every step of a metre or more. The rest would not show on a map a kilometre across. */
export const stepsInSight = ({ iterations }: Fix): Iteration[] => iterations.filter(({ moved }, i) => i === 0 || moved >= 1)

/**
 * Which caption of figure 5 is true. `step` is where the solver has got to, or null while the reader turns the clock
 * back by hand, and `last` is the number of its last step.
 */
export function clockCaption({ state }: ClockReading, correction: number, step: number | null, last: number) {
  if (step === null) return correction === 0 ? 'start' : state
  if (step === last) return 'solved'
  return step === 0 ? 'guess' : step === 1 ? 'first-try' : 'next-try'
}
