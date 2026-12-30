import type { Start } from './simulate'

/** Figure 5's panel: the most floors that can be pressed in one lift. */
const MOST = 4

/**
 * Presses a floor inside a lift, or takes the press back. All the floors lie on one side of the lift, so a floor on the
 * other side clears the ones there are, and a fifth takes the place of the one pressed first.
 */
export function pressFloor(start: Start, floor: number): Start {
  const { riders = [] } = start
  if (floor === start.floor) return start
  if (riders.includes(floor)) return { ...start, riders: riders.filter((each) => each !== floor) }
  const beside = riders.filter((each) => each > start.floor === floor > start.floor)
  return { ...start, riders: [...beside.slice(1 - MOST), floor] }
}

/**
 * Puts a lift on another floor. Pressed floors that it would have passed on the way are dropped. During a drag, start
 * from the lift as it was when it was taken hold of, or a finger that goes too far and comes back empties it.
 */
export function moveLift(start: Start, floor: number): Start {
  const riders = (start.riders ?? []).filter((each) => each !== floor && each > floor === each > start.floor)
  return { ...start, floor, riders }
}
