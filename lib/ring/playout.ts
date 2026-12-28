/**
 * Figure 6: a call played out to its end with every control of the essay in the reader's hands. What the relay and the
 * clock show, and which verdict, readouts and caption go with that.
 */
import { budget, type StartupOrder, type StartupStep } from './budget'
import { DEFAULT_SETTINGS, decide, fromControls, isQuiet, minuteOfDay, type Controls, type Decided } from './decide'
import { present, type PhoneState } from './present'
import { CUTS, run, STOPS, type Attempt, type Ending, type FaultId, type HandoverId, type ResponseId, type Run } from './run'
import { landed, type Landing } from './words'

/** What the owner can do when the phone rings, in the order of the control. */
export const REPLIES = ['ignore', 'decline', 'hang-up-early', 'hear-it', 'snooze'] as const satisfies readonly ResponseId[]
export type Reply = (typeof REPLIES)[number]

/** How much of what happens the figure's clock can show, in ms. */
export const CLOCK_MS = 480_000

export interface Choices {
  first: Reply
  second: Reply
  cut: HandoverId | null
  rules: Controls
  phone: PhoneState
  /** Google treats Pager's calls as ordinary alerts. */
  lowered: boolean
  lengths: Readonly<Record<StartupStep, number>>
  order: StartupOrder
}

export type PlayedVerdict =
  | 'digest'
  | 'refused'
  | 'unknown'
  | 'handledFirst'
  | 'handledSecond'
  | 'snoozed'
  | 'neverRang'
  | 'declined'
  | 'hungUp'
  | 'missedTwice'
  | 'unnoticed'
  | 'failed'

export type PlayedCaption =
  | 'digest'
  | 'refused'
  | 'unknown'
  | Extract<FaultId, 'send-failed' | 'phone-offline' | 'start-refused' | 'window-missed' | 'cannot-join'>
  | 'dnd'
  | 'hidden'
  | 'night'
  | 'cannotJoinSecond'
  | `first.${Exclude<Reply, 'ignore'>}`
  | `second.${Reply}`

/** When the reader gets what comes of it. `after` counts from the first try, and `at` is a time of day in minutes. */
export type PlayedWhen =
  | { is: 'now' | 'unknown' }
  | { is: 'after' | 'in'; ms: number }
  | { is: 'at'; minute: number }

export interface PlayedOut {
  decided: Decided
  refusedBy: Run['refusedBy']
  attempts: Attempt[]
  ending: Ending
  /** The stops as the last try left them. `waiting` is a voice that nobody picked up for. */
  stops: ('reached' | 'waiting' | 'never')[]
  /** What the screen shows, or null when no page says. */
  landing: Landing | null
  /** Rings the owner could notice, or null when no page says. */
  rings: number | null
  /** The time of a second ring that falls in quiet hours when the first did not, in minutes. */
  nightMinute: number | null
  when: PlayedWhen
  verdict: PlayedVerdict
  caption: PlayedCaption
}

/** First match. */
function verdictOf({ attempts, ending, refusedBy }: Run, rings: number | null): PlayedVerdict {
  if (ending.kind === 'digest') return 'digest'
  if (refusedBy) return 'refused'
  if (ending.kind === 'unknown') return 'unknown'
  if (ending.kind === 'handled') return attempts.length === 1 ? 'handledFirst' : 'handledSecond'
  if (ending.kind === 'snoozed') return 'snoozed'
  if (!attempts.some(({ ring }) => ring)) return 'neverRang'
  const last = attempts.at(-1)!.recorded
  if (last === 'declined') return 'declined'
  if (last === 'hung up') return 'hungUp'
  // Both tries have the same breaks, so two misses that rang were both noticed or neither was.
  if (attempts.every(({ recorded }) => recorded === 'missed')) return rings ? 'missedTwice' : 'unnoticed'
  return 'failed'
}

/** First match. */
function captionOf({ first, second, phone }: Choices, { attempts, ending, refusedBy }: Run, isAtNight: boolean): PlayedCaption {
  if (ending.kind === 'digest') return 'digest'
  if (refusedBy) return 'refused'
  if (ending.kind === 'unknown') return 'unknown'
  const [one, two] = attempts
  if (one!.fault === 'not-noticed') return phone === 'dnd' ? 'dnd' : 'hidden'
  // The controls can cause no other fault: CUTS has five, and `budget` one.
  if (one!.fault) return one!.fault as PlayedCaption
  if (isAtNight) return 'night'
  if (two?.fault === 'cannot-join') return 'cannotJoinSecond'
  // Only a first ring that was missed gets this far with a second one.
  return two || first === 'ignore' ? `second.${second}` : `first.${first}`
}

function whenOf({ attempts, ending }: Run, decided: Decided): PlayedWhen {
  if (ending.kind === 'unknown') return { is: 'unknown' }
  if (ending.kind === 'snoozed') return { is: 'in', ms: ending.atMs - attempts.at(-1)!.endMs }
  if (decided.heldUntil || ending.kind === 'digest') return { is: 'at', minute: minuteOfDay(decided.at) }
  // After a single try the only time on the clock is the invented one that somebody takes to respond.
  return attempts.length === 2 ? { is: 'after', ms: ending.atMs } : { is: 'now' }
}

/** Null for a time, a count or a length that no control can give. */
export function playOut(choices: Choices): PlayedOut | null {
  const { first, second, cut, rules, phone, lowered, lengths, order } = choices
  const decision = decide(...fromControls(rules))
  const start = budget(lengths, order)
  if (!decision.ok || !start.ok) return null
  const shown = present(phone, 'call', { downgraded: lowered })
  const fault = [cut && CUTS[cut], start.fault]
  const played = run({ decision, phone: shown, first: { fault, response: first }, second: { fault, response: second } })
  if (!played.ok) return null

  const { attempts, ending, refusedBy } = played
  const last = attempts.at(-1)
  const reached = last ? STOPS.indexOf(last.reached) : -1
  const isWaiting = last?.handovers.at(-1)!.status === 'unanswered'
  const rings = ending.kind === 'unknown' ? null : attempts.filter(({ ring }) => ring?.noticed).length
  const secondAt = attempts[1] && decision.now + attempts[1].startMs
  const isAtNight = !!secondAt && isQuiet(secondAt, DEFAULT_SETTINGS) && !isQuiet(decision.now, DEFAULT_SETTINGS)
  return {
    decided: decision,
    refusedBy,
    attempts,
    ending,
    stops: STOPS.map((_, i) => (i <= reached ? 'reached' : isWaiting ? 'waiting' : 'never')),
    landing: landed(shown)?.landing ?? null,
    rings,
    nightMinute: isAtNight ? minuteOfDay(secondAt!) : null,
    when: whenOf(played, decision),
    verdict: verdictOf(played, rings),
    caption: captionOf(choices, played, isAtNight),
  }
}
