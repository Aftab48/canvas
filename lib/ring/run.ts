/**
 * Pager's relay from the server to a voice, and what follows when nobody takes the call. Ported from
 * github.com/Aftab48/Pager at commit 47d6f341346f406304a558d6bee39b742c254c71: `ring`, `checkCall` and `finish` in
 * server/pager.ts lines 645-723, server/phone.ts, and the phone's side in PushService.kt and CallService.kt. Recorded
 * outcomes and message labels are the app's own words.
 */
import type { Decision, RuleId, Undecided } from './decide'
import type { Presentation } from './present'

/** Every time limit in Pager's path, in ms. The first is how often it looks for email; the rest are along the way. */
export const TIMES = {
  /** How often the server checks for new email. */
  checkMs: 30_000,
  /** How long the server waits for the voice agent before giving up. */
  agentStartMs: 20_000,
  /** How long a call push is worth delivering. After this Firebase drops it, and so does the app. */
  pushLifetimeMs: 60_000,
  /** The app shows the call after this long even if Android's call registration is slow. */
  showAnywayMs: 3_000,
  /** How long the phone rings. */
  ringMs: 40_000,
  /** When the server calls it missed if the phone never reports, counted from the start of the attempt. */
  serverGivesUpMs: 140_000,
  /** The wait before the second ring. */
  secondRingWaitMs: 180_000,
  /** How long a snooze lasts unless the owner says otherwise. */
  snoozeMs: 1_800_000,
  /** The longest a call may last. */
  longestCallMs: 300_000,
  /** When another call is in progress, how long until the server tries again. */
  busyRetryMs: 20_000,
} as const

/** A call rings at most this many times. */
export const MOST_ATTEMPTS = 2

/** The six stops of the relay, in order. */
export const STOPS = ['server', 'push-network', 'phone', 'app', 'screen', 'voice'] as const
export type StopId = (typeof STOPS)[number]

/** The five handovers between the stops, in order. Figure 2 steps through these. */
export const HANDOVERS = [
  { id: 'send', from: 'server', to: 'push-network' },
  { id: 'deliver', from: 'push-network', to: 'phone' },
  { id: 'start', from: 'phone', to: 'app' },
  { id: 'show', from: 'app', to: 'screen' },
  { id: 'join', from: 'screen', to: 'voice' },
] as const satisfies readonly { id: string; from: StopId; to: StopId }[]
export type HandoverId = (typeof HANDOVERS)[number]['id']

/** What the server writes down when an attempt ends. The app's own words. */
export type Recorded =
  | 'handled'
  | 'snoozed'
  | 'missed'
  | 'failed'
  | 'declined'
  | 'hung up'
  | 'ended'
  | 'no phone'
  | 'no agent'
  | 'no push'

/** One way a call can be dropped. */
export interface Fault {
  /** The handover it breaks. 'prepare' is before the first one: the server getting the voice agent ready. */
  at: 'prepare' | HandoverId
  recorded: Recorded
  /**
   * Who finds out.
   * - `server`: at once, or after waiting for the voice agent.
   * - `app`: the app tells the server.
   * - `timeout`: nobody says anything, so the server gives up after `TIMES.serverGivesUpMs`.
   */
  noticedBy: 'server' | 'app' | 'timeout'
  /** How long into the attempt it ends, in ms. For `cannot-join` it is counted from the answer. */
  afterMs: number
}

/** Every way the relay can break, in relay order: of two breaks, the one listed first is the one that counts. */
export const FAULTS = {
  /** No phone is registered with the server. */
  'no-phone': { at: 'prepare', recorded: 'no phone', noticedBy: 'server', afterMs: 0 },
  /** The voice agent was not ready in 20 s, so the phone is never rung. */
  'agent-not-ready': { at: 'prepare', recorded: 'no agent', noticedBy: 'server', afterMs: TIMES.agentStartMs },
  /** Firebase refused the push, or the phone's push address is dead. */
  'send-failed': { at: 'send', recorded: 'no push', noticedBy: 'server', afterMs: 0 },
  /** The phone has no connection until after the push has expired. */
  'phone-offline': { at: 'deliver', recorded: 'missed', noticedBy: 'timeout', afterMs: TIMES.serverGivesUpMs },
  /** The push was held back past its 60 s lifetime, for example by Doze after a downgrade. */
  'push-expired': { at: 'deliver', recorded: 'missed', noticedBy: 'timeout', afterMs: TIMES.serverGivesUpMs },
  /** The owner force-stopped the app, so Android does not hand it the push. */
  'app-stopped': { at: 'start', recorded: 'missed', noticedBy: 'timeout', afterMs: TIMES.serverGivesUpMs },
  /** Android refused to let the app start its call service. */
  'start-refused': { at: 'start', recorded: 'failed', noticedBy: 'app', afterMs: 0 },
  /** The service missed the documented window and Android closed the app (figure 5). Inferred: a closed app cannot report. */
  'window-missed': { at: 'show', recorded: 'missed', noticedBy: 'timeout', afterMs: TIMES.serverGivesUpMs },
  /** The call never became visible or audible, for example under Do Not Disturb. The app still waits its 40 s. */
  'not-noticed': { at: 'show', recorded: 'missed', noticedBy: 'app', afterMs: TIMES.ringMs },
  /** The owner answered, but the phone could not join the voice. */
  'cannot-join': { at: 'join', recorded: 'failed', noticedBy: 'app', afterMs: 0 },
} as const satisfies Record<string, Fault>
export type FaultId = keyof typeof FAULTS
const FAULT_IDS = Object.keys(FAULTS) as FaultId[]

/** What goes wrong when the reader drops the break of figures 2 and 6 on a handover. */
export const CUTS = {
  send: 'send-failed',
  deliver: 'phone-offline',
  start: 'start-refused',
  show: 'not-noticed',
  join: 'cannot-join',
} as const satisfies Record<HandoverId, FaultId>

/** One way the owner, or the line, can end a call that rang. */
export interface Response {
  answers: boolean
  /** Whether the owner had heard the email by the end. */
  heard: boolean
  recorded: Recorded
}

/** Every way a ringing call can go. The first six are the owner's choices; the last two happen to the line. */
export const RESPONSES = {
  /** Lets it ring for the full 40 s. */
  ignore: { answers: false, heard: false, recorded: 'missed' },
  decline: { answers: false, heard: false, recorded: 'declined' },
  /** Answers and hangs up before hearing the email. */
  'hang-up-early': { answers: true, heard: false, recorded: 'hung up' },
  /** Answers, hears it and hangs up. */
  'hear-it': { answers: true, heard: true, recorded: 'handled' },
  /** Answers and says "got it". */
  'got-it': { answers: true, heard: true, recorded: 'handled' },
  snooze: { answers: true, heard: true, recorded: 'snoozed' },
  /** The line drops before the email is heard. */
  'drop-early': { answers: true, heard: false, recorded: 'ended' },
  /** The line drops after the email is heard. */
  'drop-late': { answers: true, heard: true, recorded: 'ended' },
} as const satisfies Record<string, Response>
export type ResponseId = keyof typeof RESPONSES

/** What follows an attempt: nothing more, a new call later, a second ring, or a message in the app. */
export type FollowUp = 'done' | 'snooze' | 'ring-again' | 'message'

/**
 * Pager's rule for what follows an attempt. Only a missed or failed first attempt rings again. Declining does not.
 * `run` applies it; it is exported so a figure can draw it as a table.
 */
export function followUp(recorded: Recorded, attempt: 1 | 2): FollowUp {
  if (recorded === 'handled') return 'done'
  if (recorded === 'snoozed') return 'snooze'
  return attempt < MOST_ATTEMPTS && (recorded === 'missed' || recorded === 'failed') ? 'ring-again' : 'message'
}

/** What happens in one attempt. */
export interface AttemptInput {
  /**
   * The break in the relay, or null for none. Default null. Figure 6 can pass a list, such as the reader's own cut and
   * the `fault` from `budget`: whichever comes first along the relay counts.
   */
  fault?: FaultId | null | readonly (FaultId | null)[]
  /** What the owner does if the call is noticed. Default 'hear-it'. */
  response?: ResponseId
  /**
   * How long it rings before the owner responds, in ms. At 40,000 or more the ringing is over and the call is missed.
   * Ignored for 'ignore'. The default of 8,000 is made up, to give the drawing a length.
   */
  afterMs?: number
}

/** Everything `run` can be told. Every part is optional: `run({})` is a call that goes right. */
export interface Scenario {
  /** What `decide` returned. Unless it says 'call', the relay never starts. Left out: a call already allowed. */
  decision?: Decision
  /** What `present(state, 'call', modifiers)` returned. Its fault applies to both attempts. */
  phone?: Presentation
  first?: AttemptInput
  /** The second attempt, if there is one. Default: the same as the first. */
  second?: AttemptInput
  /** How long a snooze lasts, in ms. Default 30 minutes. */
  snoozeMs?: number
}

/**
 * What became of one handover.
 * - `done`: passed on.
 * - `dropped`: the call was lost here.
 * - `unanswered`: it got this far, but the owner did not pick up. Only ever on 'join'.
 * - `not-reached`: the call was lost earlier.
 * - `unknown`: no official page says whether it gets through.
 */
export type HandoverStatus = 'done' | 'dropped' | 'unanswered' | 'not-reached' | 'unknown'

export interface Attempt {
  number: 1 | 2
  /** When the server starts this attempt. */
  startMs: number
  /** The five handovers in order, for stepping through. */
  handovers: { id: HandoverId; from: StopId; to: StopId; status: HandoverStatus }[]
  /** The furthest stop the call reached. */
  reached: StopId
  /** Where it was lost, or null when the relay itself worked. */
  droppedAt: Fault['at'] | null
  fault: FaultId | null
  /** When the app was ringing, or null when it never got that far. `noticed` is false when nothing showed or sounded. */
  ring: { startMs: number; endMs: number; noticed: boolean } | null
  answeredMs: number | null
  /** The server's word for how it ended, or null when that is unknown. */
  recorded: Recorded | null
  /** When it ended. After an answer this is the moment of answering, because the talk itself is not timed. */
  endMs: number
}

/** How the whole thing ends. */
export interface Ending {
  /**
   * - `handled`: the owner dealt with it.
   * - `message`: it waits in the app as a message.
   * - `snoozed`: a new call follows at `atMs`, which counts as a first attempt and can itself ring twice.
   * - `digest`, `ignore`, `silent`: `decide` never let it ring.
   * - `unknown`: no official page says whether the call gets through.
   */
  kind: 'handled' | 'message' | 'snoozed' | 'digest' | 'ignore' | 'silent' | 'unknown'
  /** When it happens. For a refused call held by quiet hours, this can be hours later. */
  atMs: number
  /** The label on the message, in the app's own words. Null unless `kind` is 'message'. */
  label: 'Urgent' | 'For today' | 'Not checked' | 'You haven’t heard this yet' | 'The call dropped' | null
}

/**
 * All times are ms from the moment the server starts the first attempt. The relay's own delays are left out, because
 * nobody publishes them: a push that gets through takes no time here.
 */
export interface Run {
  ok: true
  /** Zero attempts when `decide` refused, otherwise one or two. */
  attempts: Attempt[]
  ending: Ending
  /** The rule from `decide` that refused the call, or null when it was allowed. */
  refusedBy: RuleId | null
}

export type RunResult = Run | { ok: false; problem: Undecided['problem'] | 'not-a-call' }

const orderOf = (at: Fault['at']) => HANDOVERS.findIndex(({ id }) => id === at)

function attempt(number: 1 | 2, startMs: number, input: AttemptInput, phone: Presentation | undefined): Attempt {
  // The break that comes first along the relay is the one that counts.
  const found = [input.fault, phone?.fault].flat()
  const wanted = FAULT_IDS.find((id) => found.includes(id)) ?? null
  const breaksAt = wanted ? orderOf(FAULTS[wanted].at) : HANDOVERS.length
  const unknownAt = phone?.result === 'unknown' ? orderOf('deliver') : HANDOVERS.length
  const isUnknown = unknownAt < breaksAt

  const afterMs = input.afterMs ?? 8_000
  const late = afterMs >= TIMES.ringMs
  const response: Response = RESPONSES[late ? 'ignore' : (input.response ?? 'hear-it')]
  // The last handover can only break for somebody who picks up.
  const fault = isUnknown || (wanted === 'cannot-join' && !response.answers) ? null : wanted
  const broken: Fault | null = fault && FAULTS[fault]

  const stop = isUnknown ? unknownAt : fault ? breaksAt : response.answers ? HANDOVERS.length : HANDOVERS.length - 1
  const stopped: HandoverStatus = isUnknown ? 'unknown' : fault ? 'dropped' : 'unanswered'

  const noticed = !isUnknown && (!fault || fault === 'cannot-join')
  const ringsForMs = noticed && response.recorded !== 'missed' ? afterMs : TIMES.ringMs
  const rang = noticed || fault === 'not-noticed'
  const endMs = startMs + (rang ? ringsForMs : (broken?.afterMs ?? 0))

  return {
    number,
    startMs,
    handovers: HANDOVERS.map((handover, index) => ({
      ...handover,
      status: index < stop ? 'done' : index === stop ? stopped : 'not-reached',
    })),
    reached: STOPS[Math.max(stop, 0)]!,
    droppedAt: broken?.at ?? null,
    fault,
    ring: rang ? { startMs, endMs, noticed } : null,
    answeredMs: noticed && response.answers ? endMs : null,
    recorded: isUnknown ? null : (broken?.recorded ?? response.recorded),
    endMs,
  }
}

/**
 * Follows one call from the server to a voice, or to whatever it becomes instead. Figure 2 draws
 * `attempts[0].handovers`; figure 6 draws every attempt's `ring` on a timeline and then `ending`.
 *
 * A second ring does not pass through `decide` again, so it can fall in quiet hours. Pure and instant. Bad input
 * returns `{ ok: false, problem }`, including whatever problem `decide` had.
 */
export function run(scenario: Scenario): RunResult {
  const { decision, phone, first = {}, second = first, snoozeMs = TIMES.snoozeMs } = scenario
  if (decision && !decision.ok) return decision
  if (phone && phone.alert !== 'call') return { ok: false, problem: 'not-a-call' }
  const waits = [first.afterMs ?? 0, second.afterMs ?? 0, snoozeMs]
  if (!waits.every((ms) => Number.isFinite(ms) && ms >= 0)) return { ok: false, problem: 'bad-time' }

  if (decision && decision.go !== 'call') {
    const ending = { kind: decision.go, atMs: decision.at - decision.now, label: decision.messageLabel }
    return { ok: true, attempts: [], ending, refusedBy: decision.rule }
  }

  const attempts = [attempt(1, 0, first, phone)]
  if (attempts[0]!.recorded && followUp(attempts[0]!.recorded, 1) === 'ring-again')
    attempts.push(attempt(2, attempts[0]!.endMs + TIMES.secondRingWaitMs, second, phone))

  const last = attempts.at(-1)!
  const input = last.number === 1 ? first : second
  const next = last.recorded && followUp(last.recorded, last.number)
  const heard = last.answeredMs !== null && !last.fault && RESPONSES[input.response ?? 'hear-it'].heard
  const ending: Ending =
    next === null
      ? { kind: 'unknown', atMs: last.endMs, label: null }
      : next === 'done'
        ? { kind: 'handled', atMs: last.endMs, label: null }
        : next === 'snooze'
          ? { kind: 'snoozed', atMs: last.endMs + snoozeMs, label: null }
          : { kind: 'message', atMs: last.endMs, label: heard ? 'The call dropped' : 'You haven’t heard this yet' }
  return { ok: true, attempts, ending, refusedBy: null }
}
