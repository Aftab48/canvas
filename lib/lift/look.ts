import type { Run } from './simulate'
import { placeAt, type Place } from './track'

/** 'entering' and 'leaving' are the wait for the doorway and the second spent in it: see `through`. */
export type Stage = 'away' | 'waiting' | 'entering' | 'riding' | 'leaving' | 'home'

export interface Look {
  lifts: (Place & {
    /** Everybody inside, in the order they got in: 'entering' and 'riding'. */
    riders: number[]
    /** The floors pressed inside, from the lowest up. */
    pressed: number[]
  })[]
  /** One for each of `run.people`. `through` is how far they are across the doorway, from the landing (0) to the
   * lift (1) and back, and means nothing in the other stages. */
  people: { stage: Stage; through: number }[]
  /** The lit buttons on the landings. */
  lamps: Run['lamps']
}

const part = (time: number, start: number) => Math.min(Math.max(time - start, 0), 1)

/** The whole building at a time, which may be part of a second. */
export function look(run: Run, time: number): Look {
  const people = run.people.map((person) => {
    const { at, boarded, home, steppedIn, steppedOut } = person
    if (time < at) return { stage: 'away' as const, through: 0 }
    if (time < boarded) return { stage: 'waiting' as const, through: 0 }
    if (time < steppedIn + 1) return { stage: 'entering' as const, through: part(time, steppedIn) }
    if (time < home) return { stage: 'riding' as const, through: 1 }
    if (time < steppedOut + 1) return { stage: 'leaving' as const, through: 1 - part(time, steppedOut) }
    return { stage: 'home' as const, through: 0 }
  })
  const inside = run.people
    .filter(({ id }) => people[id]!.stage === 'entering' || people[id]!.stage === 'riding')
    .sort((a, b) => a.steppedIn - b.steppedIn || a.id - b.id)
  return {
    people,
    lifts: run.lifts.map(({ track, floor }, lift) => {
      const riders = inside.filter((person) => person.lift === lift)
      return {
        ...placeAt(track, floor, time),
        riders: riders.map(({ id }) => id),
        pressed: [...new Set(riders.map(({ to }) => to))].sort((a, b) => a - b),
      }
    }),
    lamps: run.lamps.filter(({ since, until }) => since <= time && time < until),
  }
}
