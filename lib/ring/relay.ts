/**
 * What figure 2 shows once a call has got to one of the six stops, with the reader's break on one of the five handovers
 * or on none. Which words, which lines and which numbers go with that is settled here.
 */
import { WINDOW_MS } from './budget'
import { CUTS, HANDOVERS, run, STOPS, TIMES, type HandoverId, type Run, type StopId } from './run'

/** How long the call may take over what comes next at each stop, in ms. Android publishes no number for starting an app. */
const LIMITS: Record<StopId, number | null> = {
  server: TIMES.agentStartMs,
  'push-network': TIMES.pushLifetimeMs,
  phone: null,
  app: WINDOW_MS,
  screen: TIMES.ringMs,
  voice: TIMES.longestCallMs,
}

export interface Relay {
  /** Where the call is. */
  stop: StopId
  /** The last step the reader can go to: the stop before the break, or the last one. */
  reach: number
  /** `never` is a stop past the break. */
  stops: ('passed' | 'here' | 'ahead' | 'never')[]
  handovers: ('done' | 'ahead' | 'broken' | 'never')[]
  /** How many handovers the call has behind it. */
  done: number
  limitMs: number | null
  verdict: 'waiting' | 'ringing' | 'through' | 'stopped'
  /** The stop's own words, or those of the handover that has just lost the call. */
  caption: StopId | HandoverId
  /** What Pager does about a lost call: another try after `waitMs`, or a message and no other try. */
  second: 'unneeded' | 'again' | 'message'
  waitMs: number | null
}

/** `step` counts the stops from 1. One past the break is taken back to the stop before it. */
export function relayAt(step: number, cut: HandoverId | null): Relay {
  // Nothing in this input can be bad, so there is always an answer.
  const { attempts } = run(cut ? { first: { fault: CUTS[cut] } } : {}) as Run
  const [first, second] = attempts
  const reach = STOPS.indexOf(first!.reached) + 1
  const at = Math.min(Math.max(step, 1), reach)
  const stop = STOPS[at - 1]!
  const lost = cut && at === reach ? cut : null
  return {
    stop,
    reach,
    stops: STOPS.map((_, i) => (i >= reach ? 'never' : i < at - 1 ? 'passed' : i === at - 1 ? 'here' : 'ahead')),
    handovers: first!.handovers.map(({ status }, i) =>
      status === 'dropped' ? 'broken' : status === 'not-reached' ? 'never' : i < at - 1 ? 'done' : 'ahead',
    ),
    done: at - 1,
    limitMs: LIMITS[stop],
    verdict: lost ? 'stopped' : stop === 'voice' ? 'through' : stop === 'screen' ? 'ringing' : 'waiting',
    caption: lost ?? stop,
    second: !lost ? 'unneeded' : second ? 'again' : 'message',
    waitMs: lost && second ? second.startMs - first!.endMs : null,
  }
}

/** The places of figure 2's break: out of use, then on each handover in order. */
export const BREAKS: readonly (HandoverId | null)[] = [null, ...HANDOVERS.map(({ id }) => id)]
