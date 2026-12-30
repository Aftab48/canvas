import { DOORS, FLOOR_METRES, SPEED } from './time'
import type { Stretch } from './track'

/** Metres a second squared, metres a second cubed, seconds. The delay is Peters's 0.5 s and the eighth of a second by
 * which the simulation rounds a run up, so that a trip at SPEED takes as long as the same trip in `simulate`. */
const ACCELERATION = 0.8
const JERK = 1.6
const DELAY = 0.625

/** One run at any speed. A run too short to reach the speed is ridden at the highest one it can reach. */
function runAt(floors: number, speed: number) {
  const metres = floors * FLOOR_METRES
  const lag = ACCELERATION / JERK
  // Gathering speed v and losing it again takes v squared / a + v times lag metres.
  const highest = (ACCELERATION * (Math.sqrt(lag ** 2 + (4 * metres) / ACCELERATION) - lag)) / 2
  const reached = Math.min(speed, highest)
  const ramp = reached / ACCELERATION + lag
  return { seconds: DELAY + metres / reached + ramp, shape: { delay: DELAY, ramp } }
}

export interface Trip {
  /** From the doors shutting on the first floor to the doors fully open on the last, in whole seconds. */
  seconds: number
  /** The same trip without a stop on the way. */
  direct: number
  /** What the stops cost together: the difference between the two. */
  lost: number
  /** What one stop costs at this speed, halfway along a long run, in seconds to a tenth. */
  stop: number
  /** How many floors the lift rides past in that time, to a tenth. */
  worth: number
  /** For `placeAt` and for a time axis. The times are not whole. */
  track: Stretch[]
}

/** One lift, one trip, with nobody else about. `stops` may be in any order, and those not on the way don't count. */
export function trip(from: number, to: number, stops: readonly number[], speed: number = SPEED): Trip {
  const going = to > from ? 1 : -1
  const low = Math.min(from, to)
  const high = Math.max(from, to)
  const between = [...new Set(stops)].filter((stop) => stop > low && stop < high)
  const floors = [from, ...between.sort((a, b) => (a - b) * going), to]
  const track: Stretch[] = []
  let time = 0
  const add = (phase: Stretch['phase'], seconds: number, start: number, end = start, shape?: Stretch['shape']) =>
    track.push({ phase, start: time, end: (time += seconds), from: start, to: end, going, shape })
  for (let i = 1; i < floors.length; i++) {
    const [here, there] = [floors[i - 1]!, floors[i]!]
    if (i > 1) {
      add('open', DOORS.open, here)
      add('closing', DOORS.closing, here)
    }
    const { seconds, shape } = runAt(Math.abs(there - here), speed)
    add('moving', seconds, here, there, shape)
    add('opening', DOORS.opening, there)
  }
  const seconds = Math.round(time)
  const direct = Math.round(runAt(high - low, speed).seconds + DOORS.opening)
  const doors = DOORS.opening + DOORS.open + DOORS.closing
  const stop = doors + DELAY + speed / ACCELERATION + ACCELERATION / JERK
  const tenth = (value: number) => Math.round(value * 10) / 10
  return {
    seconds, direct, lost: seconds - direct, track,
    stop: tenth(stop), worth: tenth((stop * speed) / FLOOR_METRES),
  }
}
