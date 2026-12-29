import type { Run, Traveller } from './simulate'
import { lastOut } from './tell'

/** Figure 3: one person's wait, beside everybody else's. */

/** How long everybody else waits, on average. */
export function waitOfOthers({ people }: Run, id: number) {
  const others = people.filter((person) => person.id !== id)
  return others.reduce((sum, { wait }) => sum + wait, 0) / others.length
}

/** Where Next goes: to every whole minute of a run, and to the second in which the doors open for one of its people. */
export function minutesOf(run: Run, { boarded }: Traveller) {
  const minutes = Array.from({ length: Math.floor(lastOut(run) / 60) }, (_, i) => (i + 1) * 60)
  return [...new Set([...minutes, boarded])].sort((a, b) => a - b)
}

/** How it stands with somebody at a time: whether the doors have still to open, are opening for them, or have done. */
export const tellWait = ({ boarded }: Traveller, time: number) => (time < boarded ? 'waiting' : time === boarded ? 'open' : 'gone')
