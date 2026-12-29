import { assign, type Assignment } from './assign'
import { simulate, type Run, type Start } from './simulate'
import { tellAnswer } from './tell'
import { DOORS } from './time'

/** Figure 5: the floor on which you wait for a lift down, and the highest floor of its building. */
export const WAIT_ON = 4
export const ANSWER_TOP = 9

export interface Coming {
  /** This lift with nobody but you to answer, which is the only way to watch one that wouldn't have been sent. */
  run: Run
  /** Its doors are fully open for you. */
  seconds: number
  /** Where it opens its doors before that: from the second they start to open to the one in which they have shut. */
  stops: { floor: number; start: number; end: number }[]
}

export interface Asked extends Assignment {
  lifts: Coming[]
  /** When the last of them is there. */
  last: number
}

/** Asks every lift when it would get to you, and lets each of them come by itself. */
export function ask(starts: readonly Start[]): Asked {
  const assignment = assign(starts, WAIT_ON, -1)
  const lifts = starts.map((start, i) => {
    const run = simulate({ top: ANSWER_TOP }, [start], 'collective', [{ at: 0, from: WAIT_ON, to: 0 }])
    const { seconds } = assignment.answers[i]!
    const opened = run.lifts[0]!.track.filter(({ phase, end }) => phase === 'opening' && end < seconds)
    // Nobody is in the doorway for longer than the doors stay open, because at most four are inside and one gets out.
    const stops = opened.map(({ start, to }) => ({ floor: to, start, end: start + DOORS.opening + DOORS.open + DOORS.closing }))
    return { run, seconds, stops }
  })
  return { ...assignment, lifts, last: Math.max(...lifts.map(({ seconds }) => seconds)) }
}

/**
 * Figure 5's caption. `known` says that the lifts have been seen to come, and `asSet` that they are three or more and stand
 * where they stood at first, which is what the first caption is about.
 */
export function sayAnswer(known: boolean, asSet: boolean, assignment: Assignment) {
  if (!known) return asSet ? 'start' : 'unsent'
  return tellAnswer(assignment).key === 'closest' ? 'closest' : 'loses'
}

/** What the drawing says of one lift: the soonest has a tick, and a guess that another lift beat has a cross. */
export function markAnswer({ answers, soonest }: Assignment, lift: number, guess: number | null) {
  if (answers[lift]!.seconds === answers[soonest]!.seconds) return 'soonest'
  return lift === guess ? 'beaten' : null
}
