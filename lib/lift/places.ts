import type { Look } from './look'
import type { Run, Traveller } from './simulate'

/**
 * Where people stand, counted in places and not in drawing units, so that a queue moves up and a lift fills by the
 * simulation's own time.
 */

/** A lift has eight places. Each person takes the lowest free one as they get in and keeps it until they are out. */
export function seatsOf({ people }: Run): number[] {
  const seats: number[] = []
  for (const { id, lift, steppedIn } of [...people].sort((a, b) => a.steppedIn - b.steppedIn || a.id - b.id)) {
    const taken = people.filter((other) => other.id in seats && other.lift === lift && steppedIn <= other.steppedOut)
    const free = [...taken, null].findIndex((_, seat) => !taken.some((other) => seats[other.id] === seat))
    seats[id] = free
  }
  return seats
}

const byArrival = (a: Traveller, b: Traveller) => a.at - b.at || a.id - b.id

/**
 * How many people stand between the doors and each one who is waiting. Somebody on their way in counts for the part of
 * them that is still on the landing, so the rest move up in the same second. Nothing for whoever isn't in a queue.
 */
export function queueOf(run: Run, { people }: Look): number[] {
  const standing: number[] = []
  const places: number[] = []
  for (const { id, from } of [...run.people].sort(byArrival)) {
    const { stage, through } = people[id]!
    if (stage !== 'waiting' && stage !== 'entering') continue
    places[id] = standing[from] ?? 0
    standing[from] = places[id]! + 1 - through
  }
  return places
}

/** How many got out on the same floor before each person, for a drawing in which they stay on the landing. */
export const outBefore = ({ people }: Run): number[] =>
  people.map(({ to, steppedOut }) => people.filter((other) => other.to === to && other.steppedOut < steppedOut).length)
