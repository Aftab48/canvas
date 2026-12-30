import type { Run } from './simulate'
import { waitingAt } from './tell'

/** Where Next stops in a run with too many moments to go through: every `step` seconds from the start, and at its end. */
export const stepsTo = (end: number, step: number) => [...Array.from({ length: Math.ceil(end / step) }, (_, i) => i * step), end]

/** What is said about such a stop: how many people wait on the landings, and how many are in the lifts, up to the second in which they step out. */
export const peopleAt = (run: Run, time: number) => ({
  waiting: waitingAt(run, time),
  inside: run.people.filter(({ boarded, steppedOut }) => boarded <= time && time < steppedOut).length,
})
