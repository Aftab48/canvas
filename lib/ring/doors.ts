/**
 * Figure 3: the five rules its controls can reach, drawn as doors that an email has to get through. What each door does
 * for a setting, what the reader gets in the end, and which caption says so.
 */
import { decide, fromControls, type Controls, type Decided } from './decide'

/** The doors in the order Pager asks. Its other ten rules are not drawn. */
export const DOORS = ['never-list', 'quiet-hours', 'too-old', 'thread-rang', 'daily-limit'] as const
export type DoorId = (typeof DOORS)[number]

export interface DoorState {
  id: DoorId
  /** 'past' is a door that was never asked, because one before it is shut. */
  is: 'open' | 'shut' | 'past'
  /** The rule matched, but night calls set it aside, so its condition doesn't hold although the door is open. */
  isWaived: boolean
}

/** Rules that may also turn an email away at night, when an always-call sender has been let through quiet hours. */
type Late = 'too-old' | 'thread-rang' | 'daily-limit'

/** `-held` is for a message that waits for the end of quiet hours. */
export type DoorCaption = 'never-list' | 'quiet' | 'quiet-always' | 'quiet-night' | Late | `${Late}-held` | 'waived' | 'clear'

export interface AtTheDoors {
  /** The one door that is shut, or 'all-clear'. The verdict goes by it. */
  rule: DoorId | 'all-clear'
  doors: DoorState[]
  /** How many doors the email gets through. 5 when Pager calls. */
  passed: number
  /** What comes of the email. 'held' is a message that waits for the end of quiet hours. */
  gets: 'call' | 'message' | 'held' | 'digest'
  caption: DoorCaption
  /** All that `decide` said. Its `outcome` is Pager's own words. */
  decided: Decided
}

function captionOf({ list, nightCalls }: Controls, { rule, heldUntil }: Decided, isWaived: boolean): DoorCaption {
  if (rule === 'quiet-hours') return list === 'always' ? 'quiet-always' : nightCalls ? 'quiet-night' : 'quiet'
  if (rule === 'all-clear') return isWaived ? 'waived' : 'clear'
  if (rule === 'never-list') return rule
  return heldUntil ? `${rule as Late}-held` : (rule as Late)
}

/** An email with these settings, taken through the doors. Null for a time or a count that no control can give. */
export function atTheDoors(controls: Controls): AtTheDoors | null {
  const decided = decide(...fromControls(controls))
  if (!decided.ok) return null
  const statusOf = (id: DoorId) => decided.checks.find(({ rule }) => rule === id)!.status
  const doors = DOORS.map((id): DoorState => {
    const status = statusOf(id)
    return { id, is: status === 'decided' ? 'shut' : status === 'not-reached' ? 'past' : 'open', isWaived: status === 'waived' }
  })
  return {
    // The essay test proves that `fromControls` can reach no other rule, and no other way to go.
    rule: decided.rule as AtTheDoors['rule'],
    doors,
    passed: doors.filter(({ is }) => is === 'open').length,
    gets: decided.heldUntil ? 'held' : (decided.go as AtTheDoors['gets']),
    caption: captionOf(controls, decided, doors[1]!.isWaived),
    decided,
  }
}

/** The controls after a change to one of them. A thread that rang counts as a call, so those two never disagree. */
export function adjust(controls: Controls, change: Partial<Controls>): Controls {
  const next = { ...controls, ...change }
  if (change.threadRang) next.callsToday = Math.max(next.callsToday, 1)
  if (change.callsToday === 0) next.threadRang = false
  return next
}
