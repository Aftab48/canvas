import { DOORS, SPEED } from './time'
import { placeAt, type Stretch } from './track'
import { simulate, type Run } from './simulate'
import { tripMoments, type Moment } from './tell'
import { trip, type Trip } from './trip'

/** The top floor of figure 4, which its trip goes to from the ground. */
export const RIDE_TO = 10

/** Heights between two floors, close together where a lift is slow. In parts of a floor. */
const BETWEEN = [0.01, 0.04, 0.09, 0.16, 0.25, 0.36, 0.5, 0.64, 0.75, 0.84, 0.91, 0.96, 0.99]

export interface Ride extends Trip {
  stops: readonly number[]
  speed: number
  /** Where a clock stops: the doors are fully open on the last floor. In tenths, and in the second that `seconds` prints. */
  last: number
  /** The doors fully open on each floor, the last one included, in whole seconds, by which they have been open less than one. */
  moments: Moment[]
  /** The trip as a run with you aboard, for `look`. At the end the doors stay open. */
  run: Run
}

/** Figure 4: a trip from the ground to the tenth floor with you inside, as something that can be drawn and stepped through. */
export function ride(stops: readonly number[], speed = SPEED): Ride {
  const way = trip(0, RIDE_TO, stops, speed)
  const { end } = way.track.at(-1)!
  // A millionth less, because a sum of fractions can come out a hair over the number that is meant.
  const last = Math.max(way.seconds, Math.ceil((end - 1e-6) * 10) / 10)
  const track: Stretch[] = [...way.track, { phase: 'open', start: end, end: last + DOORS.open, from: RIDE_TO, to: RIDE_TO, going: 0 }]
  const run = simulate({ top: RIDE_TO }, [{ floor: 0, riders: [RIDE_TO] }], 'collective', [])
  const floors = [...stops].sort((a, b) => a - b).concat(RIDE_TO)
  return {
    ...way,
    stops,
    speed,
    last,
    moments: tripMoments(way).map((time, i) => {
      const isLast = i === floors.length - 1
      return { at: isLast ? last : Math.ceil(time - 1e-6), kind: 'open', lift: 0, floor: floors[i]!, out: isLast ? [0] : [], in: [] }
    }),
    run: { ...run, end: last, lifts: [{ floor: 0, track, stops: floors.length }], people: [{ ...run.people[0]!, home: last, steppedOut: last }] },
  }
}

/** The heights at which `climb` gives a time: every floor twice, as the lift comes and as it goes, and some between them. */
export const CLIMB = Array.from({ length: RIDE_TO }, (_, floor) => [floor, floor, ...BETWEEN.map((part) => floor + part)])
  .flat()
  .concat(RIDE_TO, RIDE_TO)

/**
 * When a lift that goes up from the ground is at each of the heights of CLIMB. Two trips have the same heights, so that one
 * line can become the other: a new stop opens as a step and pushes everything after it along.
 */
export function climb({ track, last }: Ride): number[] {
  const moves = track.filter(({ phase }) => phase === 'moving')
  /** `moves` go up without a gap, so the first that ends high enough passes a height. */
  const passes = (height: number) => {
    const move = moves.find(({ to }) => to >= height)!
    if (height === move.to) return move.end
    let [low, high] = [move.start, move.end]
    for (let i = 0; i < 20; i++) {
      const middle = (low + high) / 2
      if (placeAt([move], 0, middle).floor < height) low = middle
      else high = middle
    }
    return high
  }
  return CLIMB.map((height, i) => {
    if (height !== CLIMB[i - 1]) return height ? passes(height) : 0
    return height === RIDE_TO ? last : (moves.find(({ from }) => from === height)?.start ?? passes(height))
  })
}
