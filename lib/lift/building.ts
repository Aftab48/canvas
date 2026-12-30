import type { Look } from './look'
import type { Run } from './simulate'
import { sayChange, tellBuilding } from './tell'

/** Figure 7: how many people stand on each landing, from the ground up. Whoever is in the doorway already isn't one of them. */
export function queuesAt(run: Run, { people }: Look): number[] {
  const waiting = Array.from({ length: run.building.top + 1 }, () => 0)
  people.forEach(({ stage, through }, id) => {
    if (stage === 'waiting' || (stage === 'entering' && !through)) waiting[run.people[id]!.from]! += 1
  })
  return waiting
}

/**
 * Figure 7's caption. `last` is what the reader changed last, and `before` the run with the setting as it was, for the same
 * crowd. A change of the crowd is told by what the lifts do, and any other by what became of the average wait.
 */
export function sayBuilding(last: 'crowd' | 'setting' | null, now: Run, before: Run | null) {
  if (last === null) return 'start'
  return last === 'setting' && before ? sayChange(before, now) : tellBuilding(now)
}
