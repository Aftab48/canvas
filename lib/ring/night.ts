/**
 * Figure 4: a night on which one ordinary alert and one call go to a sleeping phone, and which words that state gets.
 * Each alert has a night of its own, because no page says whether a phone sleeps on after a call has lit its screen.
 * Times here are minutes after midnight.
 */
import { deliver, PUSHES, type Push } from './deliver'
import { present } from './present'

const MINUTE = 60_000

/**
 * The phone falls asleep at 0 and is picked up at `wakes`. The reader can send an alert every `step` minutes until
 * `lastSend`, so none ever goes to a phone that is awake. `longestWaitMs` is the most that an ordinary alert waits.
 */
export const NIGHT = { wakes: 480, step: 6, lastSend: 474, longestWaitMs: 237 * MINUTE } as const

/** What the reader sets. */
export interface NightInput {
  /** When each of the two is sent. */
  ordinary: number
  call: number
  /** Google treats the app's calls as ordinary alerts. */
  lowered: boolean
  /** What the reader changed last, or null at rest. */
  last: 'ordinary' | 'call' | 'lowered' | null
}

export interface NightAlert {
  sent: number
  /** When it reaches the phone, or null when Google's servers drop it first. */
  arrives: number | null
  /** How long Google's servers hold it, until it arrives or is dropped. */
  waitMs: number
  /** The maintenance windows to draw on this alert's phone. */
  windows: { from: number; to: number }[]
}

export type NightCaption = 'start' | 'window' | 'open' | 'morning' | 'call' | 'dropped' | 'no-right'

export interface Night {
  ordinary: NightAlert & { ends: 'waits' | 'through' }
  /** 'no-right': the push arrives, but Android won't let the app start a call. */
  call: NightAlert & { ends: 'rings' | 'dropped' | 'no-right' }
  /** By what the reader changed last. */
  caption: NightCaption
}

function send(alert: Omit<Push, 'sentMs'>, sent: number) {
  const untilMs = NIGHT.wakes * MINUTE
  const result = deliver({ ...alert, sentMs: sent * MINUTE }, { dozesFromMs: 0, wakesMs: untilMs }, { untilMs })
  if (!result.ok) throw new RangeError(`No alert can be sent ${sent} minutes after midnight.`)
  const { status, atMs, waitMs, phoneAfter, windows } = result
  return {
    sent,
    arrives: status === 'delivered' ? atMs / MINUTE : null,
    waitMs,
    windows: windows
      // No page says what the phone does once a call has lit its screen, so nothing is drawn after that.
      .filter(({ startMs }) => phoneAfter !== 'unstated' || startMs < atMs)
      .map(({ startMs, endMs }) => ({ from: startMs / MINUTE, to: endMs / MINUTE })),
  }
}

/** The whole of figure 4 for one state. */
export function night({ ordinary, call, lowered, last }: NightInput): Night {
  const waiting = send(PUSHES.ordinary, ordinary)
  const urgent = send({ ...PUSHES.call, downgraded: lowered }, call)
  // Documented for an app that isn't exempt from battery limits: the lost priority was its right to start a call.
  const mayRing = present('locked', 'call', { downgraded: lowered, batteryExempt: false }).result !== 'no-call'
  const callEnds = urgent.arrives === null ? 'dropped' : mayRing ? 'rings' : 'no-right'
  const caption =
    last === null
      ? 'start'
      : last === 'ordinary'
        ? waiting.waitMs === 0
          ? 'open'
          : waiting.arrives === NIGHT.wakes
            ? 'morning'
            : 'window'
        : callEnds === 'rings'
          ? 'call'
          : callEnds
  return {
    ordinary: { ...waiting, ends: waiting.waitMs > 0 ? 'waits' : 'through' },
    call: { ...urgent, ends: callEnds },
    caption,
  }
}
