/**
 * Pager's own rules about ringing. Ported from github.com/Aftab48/Pager at commit
 * 47d6f341346f406304a558d6bee39b742c254c71: the lists, the confidence floor, the gate and the clock from
 * server/decide.ts lines 10-44, 97-124 and 129-177, and the outcomes for digest and ignore from server/pager.ts
 * lines 559-615. The order of the rules and the outcome strings are the app's own and must not be edited.
 */
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
// Pager works in India time, which has no daylight saving.
const OFFSET = 5.5 * 60 * MINUTE

/** What an email deserves, before the gate has its say. */
export type DecisionWord = 'call' | 'message' | 'digest' | 'ignore'

/** A line on the owner's lists. `match` is a full address or a domain, in lower case. */
export interface ListRule {
  match: string
  type: 'always' | 'never'
}

/** The AI model's answer about an email. A confidence outside 0 to 1 counts as a failed check, as it does in Pager. */
export interface Judgement {
  decision: DecisionWord
  /** How sure the model is, from 0 to 1. */
  confidence: number
  /** The model's own sentence. Only passed through. */
  reason?: string
}

/** One email that has arrived. */
export interface RingEvent {
  /** The sender's address, in lower case. Use an invented one: see `fromControls`. */
  sender: string
  /** When it arrived, in ms since 1970. */
  receivedAt: number
  /** Gmail's own labels. Promotions and Social go to the digest. */
  labels?: readonly string[]
  /** Whether the email carries an unsubscribe header. */
  unsubscribe?: boolean
  /** Whether Google says the sender's address is forged. */
  forged?: boolean
  /** What the model says, or 'failed' when it failed twice. Ignored when a list has already decided. */
  judgement: Judgement | 'failed'
}

/** The settings in Pager's app that these rules read. Times are 'HH:MM', India time. */
export interface Settings {
  /** The master switch. Off means Pager only records what it would have done. */
  on: boolean
  /** Lets always-call senders ring in quiet hours. */
  nightCalls: boolean
  quietFrom: string
  quietTo: string
  /** Whole number from 0 to 50. */
  callsPerDay: number
  /** 0 to 1. A call the model proposes with less confidence than this becomes a message. */
  minConfidence: number
  /** When the daily digest goes out. */
  digestAt: string
}

/** Pager's defaults, exactly. A new install is switched off, so a figure about ringing must set `on: true`. */
export const DEFAULT_SETTINGS: Readonly<Settings> = {
  on: false,
  nightCalls: false,
  quietFrom: '23:00',
  quietTo: '08:00',
  callsPerDay: 5,
  minConfidence: 0.8,
  digestAt: '18:00',
}

/** The two fixed limits in the gate, in ms. They are not settings: Pager has them written into its code. */
export const GATE_LIMITS = { oldestEventMs: 30 * MINUTE, sameThreadMs: 120 * MINUTE } as const

/** What the gate knows besides the email. */
export interface Context {
  /** The time now, in ms since 1970. `atMinute` turns a time of day into one. */
  now: number
  rules: readonly ListRule[]
  /** Calls so far since midnight in India. Second rings and snoozed calls do not count. */
  callsToday: number
  /** Whether a call about the same email thread was made in the last 2 hours. */
  threadRang: boolean
}

/**
 * Every rule in the order Pager checks them, for drawing the list in figure 3. The 'verdict' rules decide what the
 * email deserves. The 'gate' rules have the last word on ringing. In each stage the first match wins.
 */
export const RULES = [
  { id: 'never-list', stage: 'verdict' },
  { id: 'always-list', stage: 'verdict' },
  { id: 'promotions', stage: 'verdict' },
  { id: 'social', stage: 'verdict' },
  { id: 'unsubscribe', stage: 'verdict' },
  { id: 'check-failed', stage: 'verdict' },
  { id: 'unsure', stage: 'verdict' },
  { id: 'model', stage: 'verdict' },
  { id: 'switched-off', stage: 'gate' },
  { id: 'not-a-call', stage: 'gate' },
  { id: 'quiet-hours', stage: 'gate' },
  { id: 'too-old', stage: 'gate' },
  { id: 'thread-rang', stage: 'gate' },
  { id: 'daily-limit', stage: 'gate' },
  { id: 'all-clear', stage: 'gate' },
] as const

/** A rule. 'all-clear' is the gate's last line: nothing refused, so it rings. */
export type RuleId = (typeof RULES)[number]['id']

/**
 * What became of one rule.
 * - `decided`: the single rule behind the outcome. Exactly one rule has this.
 * - `set-verdict`: it matched and said what the email deserves, but a gate rule had the last word.
 * - `clear`: checked, and it did not match.
 * - `waived`: it matched, but an exception set it aside: night calls, or an always-call address that was forged.
 * - `not-reached`: an earlier rule had already decided.
 */
export type RuleStatus = 'decided' | 'set-verdict' | 'clear' | 'waived' | 'not-reached'

export interface RuleCheck {
  rule: RuleId
  stage: 'verdict' | 'gate'
  status: RuleStatus
}

/** What the email deserves, before the gate. */
export interface Verdict {
  decision: DecisionWord
  /** The rule that said so. */
  rule: RuleId
  decidedBy: 'list' | 'model' | 'error'
  /** Pager's own sentence, or the model's. Quoted data. */
  reason: string
}

/** A full answer from `decide`. */
export interface Decided {
  ok: true
  /** What happens. 'silent' means Pager is switched off and only writes the outcome down. */
  go: DecisionWord | 'silent'
  /** The app's own recorded words, for example `no call: quiet hours, held until 08:00`. Show it unchanged. */
  outcome: string
  /** The one rule that decided the outcome. Highlight this one in figure 3. */
  rule: RuleId
  /** Every rule in order with what became of it, for drawing the whole list. */
  checks: RuleCheck[]
  verdict: Verdict
  /** When it was decided: the `now` that was passed in. */
  now: number
  /** When the call, message or digest goes out, in ms since 1970. Later than `now` when it is held back. */
  at: number
  /** The end of quiet hours as 'HH:MM' when a message is held until then, or null. */
  heldUntil: string | null
  /** The label Pager puts on the message, or null when `go` is not 'message'. Quoted data. */
  messageLabel: 'Urgent' | 'For today' | 'Not checked' | null
}

/** Why `decide` could not answer: a time, a count or a setting outside what Pager allows. */
export interface Undecided {
  ok: false
  problem: 'bad-time' | 'bad-count' | 'bad-settings'
}

export type Decision = Decided | Undecided

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/
const WORDS: readonly string[] = ['call', 'message', 'digest', 'ignore'] satisfies DecisionWord[]
// The furthest a date can be from 1970.
const isTime = (ms: number) => Math.abs(ms) <= 8.64e15
const isShare = (n: number) => n >= 0 && n <= 1

const settingsAreValid = (s: Settings) =>
  [s.quietFrom, s.quietTo, s.digestAt].every((time) => CLOCK.test(time)) &&
  Number.isInteger(s.callsPerDay) &&
  s.callsPerDay >= 0 &&
  s.callsPerDay <= 50 &&
  isShare(s.minConfidence)

/** 'HH:MM' as minutes since midnight, for placing quiet hours on a day-long axis. */
export const minutesOf = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3))

const startOfDay = (now: number) => Math.floor((now + OFFSET) / DAY) * DAY - OFFSET

/** The time of day in India, in minutes since midnight. 1380 is 23:00. */
export const minuteOfDay = (now: number) => (now - startOfDay(now)) / MINUTE

/** A moment with this time of day in India, in ms since 1970, on a fixed made-up day. The inverse of `minuteOfDay`. */
export const atMinute = (minute: number) => minute * MINUTE - OFFSET

/** The next moment after `now` when a clock in India shows this 'HH:MM'. */
const nextAt = (clock: string, now: number) => {
  const today = startOfDay(now) + minutesOf(clock) * MINUTE
  return today > now ? today : today + DAY
}

/**
 * Whether a moment falls in quiet hours: the start is quiet, the end is not. Quiet hours may cross midnight, and
 * there are none when both ends are the same. Figure 6 can use it to show that a second ring falls at night anyway.
 */
export function isQuiet(now: number, { quietFrom, quietTo }: Pick<Settings, 'quietFrom' | 'quietTo'>): boolean {
  const [time, from, to] = [minuteOfDay(now), minutesOf(quietFrom), minutesOf(quietTo)]
  return from <= to ? time >= from && time < to : time >= from || time < to
}

function judge(event: RingEvent, settings: Settings, rules: readonly ListRule[]): Verdict & { forged: boolean } {
  // An exact address beats its domain, whichever list each is on.
  const domain = event.sender.split('@')[1] ?? ''
  const listed = [event.sender, domain].map((match) => rules.find((rule) => rule.match === match)).find(Boolean)
  const forged = listed?.type === 'always' && !!event.forged
  const say = (decision: DecisionWord, rule: RuleId, decidedBy: Verdict['decidedBy'], reason: string) => ({
    decision,
    rule,
    decidedBy,
    reason,
    forged,
  })

  if (listed?.type === 'never') return say('digest', 'never-list', 'list', `${listed.match} is on your never-call list`)
  // Anyone can type a sender's address into an email, so a forged one gets no special treatment.
  if (listed && !forged) return say('call', 'always-list', 'list', `${listed.match} is on your always-call list`)
  if (event.labels?.includes('CATEGORY_PROMOTIONS'))
    return say('digest', 'promotions', 'list', 'Gmail filed it under Promotions')
  if (event.labels?.includes('CATEGORY_SOCIAL')) return say('digest', 'social', 'list', 'Gmail filed it under Social')
  if (event.unsubscribe) return say('digest', 'unsubscribe', 'list', 'It has an unsubscribe header')

  const answer = event.judgement
  if (answer === 'failed' || !WORDS.includes(answer.decision) || !isShare(answer.confidence))
    return say('message', 'check-failed', 'error', 'Not checked: the urgency check failed twice')
  const reason = answer.reason ?? ''
  if (answer.decision === 'call' && answer.confidence < settings.minConfidence)
    return say('message', 'unsure', 'model', reason)
  return say(answer.decision, 'model', 'model', reason)
}

/**
 * Whether Pager rings about an email, and the single rule behind the answer. Figures 3 and 6.
 *
 * Runs both stages: what the email deserves, then the gate. Pure and quick enough for every pointer move. Out-of-range
 * input returns `{ ok: false, problem }`. For the controls in figure 3, build the arguments with `fromControls`.
 */
export function decide(event: RingEvent, settings: Settings, context: Context): Decision {
  const { now, callsToday } = context
  if (!isTime(now) || !isTime(event.receivedAt)) return { ok: false, problem: 'bad-time' }
  if (!Number.isInteger(callsToday) || callsToday < 0) return { ok: false, problem: 'bad-count' }
  if (!settingsAreValid(settings)) return { ok: false, problem: 'bad-settings' }

  const { forged, ...verdict } = judge(event, settings, context.rules)
  const quiet = isQuiet(now, settings)
  const waived: RuleId[] = forged ? ['always-list'] : []

  const answer = (go: Decided['go'], rule: RuleId, outcome: string, at = now): Decided => {
    const decider = RULES.findIndex(({ id }) => id === rule)
    const judged = RULES.findIndex(({ id }) => id === verdict.rule)
    const statusOf = (id: RuleId, stage: 'verdict' | 'gate', index: number): RuleStatus => {
      if (index === decider) return 'decided'
      if (index === judged) return 'set-verdict'
      if (waived.includes(id)) return 'waived'
      return index > (stage === 'verdict' ? judged : decider) ? 'not-reached' : 'clear'
    }
    const held = go === 'message' && quiet
    return {
      ok: true,
      go,
      outcome: held ? `${outcome}, held until ${settings.quietTo}` : outcome,
      rule,
      checks: RULES.map(({ id, stage }, index) => ({ rule: id, stage, status: statusOf(id, stage, index) })),
      verdict,
      now,
      at: held ? nextAt(settings.quietTo, now) : at,
      heldUntil: held ? settings.quietTo : null,
      messageLabel:
        go !== 'message'
          ? null
          : verdict.decidedBy === 'error'
            ? 'Not checked'
            : verdict.decision === 'call'
              ? 'Urgent'
              : 'For today',
    }
  }

  if (!settings.on) return answer('silent', 'switched-off', `silent, would ${verdict.decision}`)
  // These two wait for the digest or go nowhere, so the gate is never asked.
  if (verdict.decision === 'digest') return answer('digest', verdict.rule, 'digest', nextAt(settings.digestAt, now))
  if (verdict.decision === 'ignore') return answer('ignore', verdict.rule, 'ignore')

  if (verdict.decision !== 'call') return answer('message', 'not-a-call', 'message')
  if (quiet) {
    if (!(verdict.decidedBy === 'list' && settings.nightCalls))
      return answer('message', 'quiet-hours', 'no call: quiet hours')
    waived.push('quiet-hours')
  }
  if (now - event.receivedAt > GATE_LIMITS.oldestEventMs)
    return answer('message', 'too-old', 'no call: over 30 minutes old')
  if (context.threadRang) return answer('message', 'thread-rang', 'no call: this thread rang in the last 2 hours')
  if (callsToday >= settings.callsPerDay)
    return answer('message', 'daily-limit', `no call: reached ${settings.callsPerDay} calls today`)
  return answer('call', 'all-clear', 'call')
}

/** What the reader sets in figure 3, and again in figure 6. */
export interface Controls {
  /** Which of the owner's lists the sender is on. */
  list: 'always' | 'never' | 'none'
  /** Time of day in India, in minutes since midnight, 0 to 1439. */
  minute: number
  /** How long ago the event happened, in minutes. */
  ageMinutes: number
  /** Calls already made today. With `threadRang` on, show at least 1, because that call counts here too. */
  callsToday: number
  /** Whether this thread rang in the last 2 hours. */
  threadRang: boolean
  /** Whether always-call senders may ring at night. Off by default, as in Pager. */
  nightCalls?: boolean
}

/** An invented sender. example.com is reserved for examples and belongs to nobody. */
export const EXAMPLE_SENDER = 'asha@example.com'

/**
 * Turns the controls of figure 3 into the arguments of `decide`: `decide(...fromControls(state))`. The email is one
 * the model is sure deserves a call (confidence 0.9) and Pager is switched on, so what is left is the reader's choice.
 */
export function fromControls(controls: Controls): [RingEvent, Settings, Context] {
  const now = atMinute(controls.minute)
  return [
    {
      sender: EXAMPLE_SENDER,
      receivedAt: now - controls.ageMinutes * MINUTE,
      judgement: { decision: 'call', confidence: 0.9 },
    },
    { ...DEFAULT_SETTINGS, on: true, nightCalls: controls.nightCalls ?? false },
    {
      now,
      rules: controls.list === 'none' ? [] : [{ match: EXAMPLE_SENDER, type: controls.list }],
      callsToday: controls.callsToday,
      threadRang: controls.threadRang,
    },
  ]
}
