import { MAIN_HOPS, type HopId, type MainHopId } from './hops'
import type { AppShows, Money, Run, Snapshot, Step } from './run'

// What a figure says about a moment of a payment. Each of these returns a key, and the words stand in strings/en.ts
// under it, so that the tests cover the choice of words as well as the numbers.

/** Everything true just after a step, by its position in `steps`, and before the first one at -1. */
export const after = ({ steps, start }: Run, at: number): Snapshot => steps[at] ?? start

/** How many messages have gone between two parties by a step. A scan, a PIN and a screen are not messages. */
export const messagesBy = ({ steps }: Run, at: number) => steps.slice(0, at + 1).filter(({ message }) => message).length

/** The four things on the party map that show a state. When two change in one step, the first of them is the one to mark. */
const SHOWN = ['yourChangePaise', 'shopChangePaise', 'shopShows', 'appShows'] as const
export type Shown = (typeof SHOWN)[number]

/** Which of those four differ between two moments, the one to mark first. */
export const changedBetween = (before: Snapshot, now: Snapshot): Shown[] => SHOWN.filter((key) => before[key] !== now[key])

/** How an account has changed: the key of what its strip on the map prints. */
export const changeOf = (paise: number | null) =>
  paise === null ? 'unknown' : paise === 0 ? 'none' : paise < 0 ? 'taken' : 'added'

/**
 * The key of what the sender of a hop says, in the reader's words. It is the hop's id, unless the answer was no, or
 * nothing arrived, or the same hop can say two things.
 */
export function sayingOf({ id, outcome, code, appShows }: Step): HopId | 'refused' | 'silent' | 'unreachable' | 'lost' | 'neverTaken' | 'moneyBack' {
  if (outcome === 'refused') return 'refused'
  if (outcome === 'silent') return id === 'creditRequest' ? 'unreachable' : id === 'payResult' ? 'lost' : 'silent'
  if (code === 'ND') return 'neverTaken'
  return id === 'updatedScreen' && appShows === 'returned' ? 'moneyBack' : id
}

/** The key of the words for a step's official message name, or for its not having one. */
export const officialName = (step?: Step) => (!step ? 'notYet' : !step.message ? 'noMessage' : step.type ? 'typed' : 'plain')

/**
 * Figure 1's verdict on a moment, for a payment without a fault: what your phone shows, or, while it is waiting, where
 * the money is.
 */
export const followVerdict = ({ appShows, money }: Snapshot) =>
  // The test walks through all 18 moments of that payment and finds no other key.
  (appShows === 'waiting' ? money : appShows) as Exclude<AppShows, 'waiting' | 'failed' | 'pending' | 'returned'> | Exclude<Money, 'unknown' | 'returned'>

/** Figure 1's caption: the step on show, unless a replay is running or has just run to its end. */
export const followCaption = (at: number, replay: 'no' | 'running' | 'over'): MainHopId | 'start' | 'replaying' | 'replayed' =>
  replay === 'running' ? 'replaying' : replay === 'over' ? 'replayed' : (MAIN_HOPS[at] ?? 'start')
