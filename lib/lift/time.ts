/**
 * How long things take, and where a lift is on its way. The simulation counts in whole seconds. The numbers behind
 * them (doors, delay, acceleration, jerk) are R. Peters's worked example, rounded, except where a comment says so.
 */

/** Our choice: how far apart the floors are. */
export const FLOOR_METRES = 3
/** Metres a second, the speed of every simulated lift: two seconds a floor. Only `trip` can change it. */
export const SPEED = 1.5
/** Seconds to ride past one floor at SPEED. */
export const PER_FLOOR = 2
/** Seconds lost by starting and stopping, whatever the distance. */
export const START_STOP = 3
export const DOORS = {
  opening: 2,
  /** The least. They stay open longer when more than three people pass, at a second each. */
  open: 3,
  closing: 3,
} as const
/** A ten-person lift counts as full at eight. */
export const FULL = 8

/** Doors shut to standing still, that many floors away. */
export const runSeconds = (floors: number) => START_STOP + PER_FLOOR * floors

/**
 * The shape of one run: it stands for `delay` seconds, gathers speed for `ramp`, runs steadily, and slows for `ramp`.
 * These two make a simulated lift pass a floor exactly PER_FLOOR seconds after it has decided not to stop there, and
 * reach full speed even on a run of one floor.
 */
export interface Shape {
  delay: number
  ramp: number
}
export const SHAPE: Shape = { delay: 1, ramp: 2 }

/** The part of a ramp's speed that has been covered as distance, for 0 to 1 of its time. The speed itself follows a
 * smooth step, so neither the speed nor the acceleration jumps. */
const eased = (part: number) => part ** 3 - part ** 4 / 2

/** How many of `floors` lie behind the lift, `elapsed` seconds into a run that takes `seconds`. */
export function travelled(floors: number, seconds: number, elapsed: number, { delay, ramp }: Shape = SHAPE): number {
  const speed = floors / (seconds - delay - ramp)
  const since = Math.min(Math.max(elapsed - delay, 0), seconds - delay)
  const left = seconds - delay - since
  if (since < ramp) return speed * ramp * eased(since / ramp)
  if (left < ramp) return floors - speed * ramp * eased(left / ramp)
  return speed * (since - ramp / 2)
}
