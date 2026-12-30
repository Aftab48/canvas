import { forecast } from './car'
import { lowest, makeCar, type Start } from './simulate'

export interface Answer {
  /** Seconds until its doors are fully open for you. */
  seconds: number
  /** The floors where it opens its doors before that, in order. */
  stops: number[]
  /** How many floors lie between it and you. */
  floors: number
}

export interface Assignment {
  /** One for each lift, in the order given. */
  answers: Answer[]
  /** The lift that gets the call: the soonest, and the first of equals. */
  soonest: number
  /** The one with the fewest floors to go, and the first of equals. */
  closest: number
}

/**
 * Which lift should answer somebody on `floor` who has just pressed up (1) or down (-1)? The same forecast that
 * `simulate` sends its lifts by, so a run with these lifts and that one person takes the soonest one's seconds. The
 * seconds of any other lift are those of a run with that lift alone. With all of them there, somebody whom 'closest'
 * has given to a slow one may get into another that happens to open there first.
 */
export function assign(lifts: readonly Start[], floor: number, going: 1 | -1): Assignment {
  const answers = lifts.map((start) => {
    const call = { floor, going, serial: Infinity, to: null, person: -1 }
    const { opens, stops } = forecast(makeCar(start, 0), call, 0)
    return { seconds: opens, stops, floors: Math.abs(start.floor - floor) }
  })
  return {
    answers,
    soonest: lowest(answers.map(({ seconds }) => seconds)),
    closest: lowest(answers.map(({ floors }) => floors)),
  }
}
