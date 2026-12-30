import { createRandom, type Random } from '../random'
import type { Person } from './simulate'

export type TimeOfDay = 'morning' | 'lunch' | 'evening'

/**
 * Of a hundred people: up from the ground, down to it, and between two other floors. Morning and lunch are the
 * British Council for Offices' guide of 2014. It gives no evening here, so ours is the morning turned round.
 */
export const MIX: Record<TimeOfDay, { up: number; down: number; between: number }> = {
  morning: { up: 85, down: 10, between: 5 },
  lunch: { up: 45, down: 45, between: 10 },
  evening: { up: 10, down: 85, between: 5 },
}

export interface Crowd {
  top: number
  when: TimeOfDay
  perMinute: number
  minutes: number
  seed: number
}

/**
 * People who come at random moments. Exactly `perMinute * minutes` of them, and a bigger crowd is the smaller one
 * with more people added, so that a slider changes the crowd and doesn't deal a new one.
 */
export function crowd({ top, when, perMinute, minutes, seed }: Crowd): Person[] {
  const random = createRandom(seed)
  const people = Array.from({ length: Math.round(perMinute * minutes) }, () => comer(random, top, when, minutes * 60))
  return people.sort((a, b) => a.at - b.at)
}

function comer(random: Random, top: number, when: TimeOfDay, seconds: number): Person {
  const { up, down } = MIX[when]
  const at = random.int(0, seconds - 1)
  const kind = random.float(0, 100)
  const floor = random.int(1, top)
  // Between floors: any upper floor but the one they are on. A building of one upper floor has no such trips.
  const other = top > 1 ? 1 + ((floor + random.int(0, top - 2)) % top) : 0
  if (kind < up) return { at, from: 0, to: floor }
  return { at, from: floor, to: kind < up + down ? 0 : other }
}

/** Figure 3's stream: every `every` seconds until `until` somebody comes, first from 0 to 2, then from 1 to 0. */
export function stream(every: number, until: number): Person[] {
  return Array.from({ length: Math.ceil(until / every) }, (_, i) =>
    i % 2 ? { at: i * every, from: 1, to: 0 } : { at: i * every, from: 0, to: 2 },
  )
}
