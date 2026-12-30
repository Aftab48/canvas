import type { Assignment } from './assign'
import type { TimeOfDay } from './crowd'
import type { Rule, Run } from './simulate'
import { FULL, SPEED } from './time'
import { trip, type Trip } from './trip'

/**
 * Which moments a run is stepped through, and which words a state gets. The words themselves are in strings/en.ts,
 * under the keys that come from here.
 */

/** How many times faster than life each figure's clock runs, in the order of the figures. */
export const PACE = { press: 6, callers: 8, stream: 60, trip: 8, answer: 8, queue: 12, building: 60 } as const

export type Moment = { at: number; lift: number; floor: number } & (
  /** Doors fully open. */
  | { kind: 'open'; out: number[]; in: number[] }
  /** The lift is level with somebody and goes on, because it is full or they want the other way. */
  | { kind: 'pass'; who: number[] }
)

export function moments(run: Run): Moment[] {
  return run.events
    .flatMap((event): Moment[] => {
      if (event.kind === 'open') {
        const { at, kind, lift, floor, out } = event
        return [{ at, kind, lift, floor, out, in: event.in }]
      }
      if (event.kind !== 'pass' || (event.why !== 'other-way' && event.why !== 'full')) return []
      const { level: at, kind, lift, floor, going } = event
      const who = run.people.filter(
        (person) => person.from === floor && person.at <= at && at < person.boarded && Math.sign(person.to - floor) === going,
      )
      return [{ at, kind, lift, floor, who: who.map(({ id }) => id) }]
    })
    .sort((a, b) => a.at - b.at)
}

/** When the doors are fully open on each floor of a trip, the last one included. The times are not whole. */
export const tripMoments = ({ track }: Trip) => track.filter(({ phase }) => phase === 'opening').map(({ end }) => end)

/** Where Next goes from a time: to the first of these times after it, and from the last one round to the first. */
export const nextTime = (times: readonly number[], now: number) => times.find((time) => time > now) ?? times[0] ?? 0

/** The second in which the last person has gone through the doors. A clock can stop there. */
export const lastOut = ({ people }: Run) => Math.max(0, ...people.map(({ steppedOut }) => steppedOut + 1))

/** How many people are on the landings, waiting for doors to open. */
export const waitingAt = ({ people }: Run, time: number) =>
  people.filter(({ at, boarded }) => at <= time && time < boarded).length

/** Figure 1. `done` says that this way has been seen to its end, and `both` that the two ways up have. */
export function tellPress(to: number | null, rule: Rule, done: boolean, both: boolean) {
  if (to === null) return 'start'
  if (!done) return 'running'
  if (to === 0) return 'down'
  return both ? 'same' : rule === 'collective' ? 'passed' : 'stopped'
}

/** Figure 3, where the first of the people is the one on the top floor and everybody else makes a short trip. */
export function tellStream({ rule, people }: Run) {
  if (rule === 'collective') return 'ahead'
  const [her, ...others] = people
  const later = others.filter(({ at }) => at > her!.at)
  if (later.every(({ boarded }) => boarded < her!.boarded)) return 'stuck'
  return later.some(({ boarded }) => boarded < her!.boarded) ? 'slips' : 'steady'
}

/** Figure 4: whether the stops together or the ride itself takes longer. */
export const tellTrip = ({ lost, direct }: Trip) => (lost === 0 ? 'none' : lost < direct ? 'ride' : 'stops')

/** Figure 4's caption, for a trip from the ground to floor 10. `last` is what the reader changed last. */
export function sayTrip(last: 'stop' | 'speed' | null, stops: readonly number[], speed: number) {
  if (last === null) return 'start'
  if (last === 'speed' && speed !== SPEED) {
    return trip(0, 10, stops, speed).seconds === trip(0, 10, stops).seconds ? 'speed-same' : 'speed'
  }
  return stops.length === 0 ? 'none' : stops.length === 1 ? 'one' : 'some'
}

/**
 * Figure 5. Two lifts can be equally close or equally soon, so `near` is the soonest of the closest ones, and it only
 * loses to a lift that is really sooner. `soon` is the lift it is compared with.
 */
export function tellAnswer({ answers, soonest }: Assignment) {
  const least = Math.min(...answers.map(({ floors }) => floors))
  const closest = answers.map(({ floors, seconds }) => (floors === least ? seconds : Infinity))
  const near = closest.indexOf(Math.min(...closest))
  const wait = answers[near]!.seconds
  if (wait === answers[soonest]!.seconds) return { key: 'closest', near, soon: near } as const
  const isLast = answers.every(({ seconds }, i) => i === near || seconds < wait)
  return { key: isLast ? 'last' : 'not-closest', near, soon: soonest } as const
}

/** Figure 5: whether no other lift would come sooner than the one the reader picked. */
export const isSoonest = ({ answers, soonest }: Assignment, guess: number) =>
  answers[guess]!.seconds === answers[soonest]!.seconds

/** Figure 6. */
export const tellQueue = (when: Exclude<TimeOfDay, 'evening'>, rule: 'collective' | 'grouped') =>
  `${when}-${rule === 'grouped' ? 'floors' : 'buttons'}` as const

/** Figure 7, whose people come during the first `until` seconds. `swamped`: more are left waiting then than fit in. */
export function tellBuilding(run: Run, until = 1200) {
  if (run.averageWait <= 30) return 'keeps-up'
  return waitingAt(run, until) > FULL * run.lifts.length ? 'swamped' : 'slow'
}

/** Figure 7, after a setting other than the crowd has changed: whether the average wait still prints the same. */
export const sayChange = (before: Run, now: Run) =>
  Math.round(before.averageWait) === Math.round(now.averageWait) ? 'same' : 'changed'
