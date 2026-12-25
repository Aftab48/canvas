import { describe, expect, it } from 'vitest'
import * as ring from '@/lib/ring'

const MINUTE = 60_000
const clock = (time: string) => ring.atMinute(ring.minutesOf(time))
const on = { ...ring.DEFAULT_SETTINGS, on: true }
const nights = { ...on, nightCalls: true }
const listed = (type: 'always' | 'never', match = 'asha@example.com'): ring.ListRule[] => [{ match, type }]

const decided = (
  now: number,
  over: Partial<ring.RingEvent> = {},
  settings: ring.Settings = on,
  context: Partial<ring.Context> = {},
) => {
  const answer = ring.decide(
    { sender: 'asha@example.com', receivedAt: now, judgement: { decision: 'call', confidence: 0.9 }, ...over },
    settings,
    { now, rules: [], callsToday: 0, threadRang: false, ...context },
  )
  if (!answer.ok) throw new Error(answer.problem)
  return answer
}

describe('the gate, on the cases run against the real function', () => {
  const two = clock('14:00')
  const HELD = ', held until 08:00'
  type Case = [string, number, Partial<ring.RingEvent>, ring.Settings, Partial<ring.Context>, string, ring.RuleId]
  const cases: Case[] = [
    ['nothing in the way', two, {}, on, {}, 'call', 'all-clear'],
    ['switched off', two, {}, ring.DEFAULT_SETTINGS, {}, 'silent, would call', 'switched-off'],
    ['not a call', two, { judgement: { decision: 'message', confidence: 1 } }, on, {}, 'message', 'not-a-call'],
    ['not a call, at night', clock('03:00'), { judgement: { decision: 'message', confidence: 1 } }, on, {}, `message${HELD}`, 'not-a-call'],
    ['exactly 30 minutes old', two, { receivedAt: two - 30 * MINUTE }, on, {}, 'call', 'all-clear'],
    ['30 minutes and 1 ms old', two, { receivedAt: two - 30 * MINUTE - 1 }, on, {}, 'no call: over 30 minutes old', 'too-old'],
    ['22:59:59', clock('23:00') - 1000, {}, on, {}, 'call', 'all-clear'],
    ['23:00', clock('23:00'), {}, on, {}, `no call: quiet hours${HELD}`, 'quiet-hours'],
    ['midnight', clock('00:00'), {}, on, {}, `no call: quiet hours${HELD}`, 'quiet-hours'],
    ['07:59:59', clock('08:00') - 1000, {}, on, {}, `no call: quiet hours${HELD}`, 'quiet-hours'],
    ['08:00', clock('08:00'), {}, on, {}, 'call', 'all-clear'],
    ['the thread rang', two, {}, on, { threadRang: true }, 'no call: this thread rang in the last 2 hours', 'thread-rang'],
    ['the 5th call', two, {}, on, { callsToday: 4 }, 'call', 'all-clear'],
    ['the 6th call', two, {}, on, { callsToday: 5 }, 'no call: reached 5 calls today', 'daily-limit'],
    ['a limit of none', two, {}, { ...on, callsPerDay: 0 }, {}, 'no call: reached 0 calls today', 'daily-limit'],
    ['always-call at night', clock('03:00'), {}, on, { rules: listed('always') }, `no call: quiet hours${HELD}`, 'quiet-hours'],
    ['always-call at night, nights on', clock('03:00'), {}, nights, { rules: listed('always') }, 'call', 'all-clear'],
    ['nights on, sender not listed', clock('03:00'), {}, nights, {}, `no call: quiet hours${HELD}`, 'quiet-hours'],
    ['nights on, always-call, too old', clock('03:00'), { receivedAt: clock('03:00') - 31 * MINUTE }, nights, { rules: listed('always') }, `no call: over 30 minutes old${HELD}`, 'too-old'],
    ['quiet hours that end where they start', clock('08:00'), {}, { ...on, quietFrom: '08:00' }, {}, 'call', 'all-clear'],
    ['an afternoon nap', two, {}, { ...on, quietFrom: '13:00', quietTo: '15:00' }, {}, 'no call: quiet hours, held until 15:00', 'quiet-hours'],
    ['the end of the nap', clock('15:00'), {}, { ...on, quietFrom: '13:00', quietTo: '15:00' }, {}, 'call', 'all-clear'],
  ]

  it('has all 22', () => expect(cases).toHaveLength(22))
  it.each(cases)('%s', (_, now, event, settings, context, outcome, rule) => {
    const answer = decided(now, event, settings, context)
    expect([answer.outcome, answer.rule]).toEqual([outcome, rule])
  })
})

it("keeps the gate's two fixed limits", () => {
  expect(ring.GATE_LIMITS).toEqual({ oldestEventMs: 1_800_000, sameThreadMs: 7_200_000 })
})

describe('the order of the gate', () => {
  // Everything is wrong at once. Mending one thing at a time must uncover the rules in Pager's order.
  it('stops at the first rule that matches', () => {
    const night = clock('03:00')
    const day = clock('14:00')
    const old = (now: number) => ({ receivedAt: now - 40 * MINUTE })
    const worst = { threadRang: true, callsToday: 9 }
    const message = { judgement: { decision: 'message', confidence: 1 } } as const
    expect([
      decided(night, { ...old(night), ...message }, ring.DEFAULT_SETTINGS, worst).rule,
      decided(night, { ...old(night), ...message }, on, worst).rule,
      decided(night, old(night), on, worst).rule,
      decided(day, old(day), on, worst).rule,
      decided(day, {}, on, worst).rule,
      decided(day, {}, on, { callsToday: 9 }).rule,
      decided(day).rule,
    ]).toEqual(ring.RULES.filter(({ stage }) => stage === 'gate').map(({ id }) => id))
  })

  it('gives an always-call sender no way round the later rules', () => {
    const rules = listed('always')
    const day = clock('14:00')
    expect(decided(day, { receivedAt: day - 31 * MINUTE }, nights, { rules }).rule).toBe('too-old')
    expect(decided(day, {}, nights, { rules, threadRang: true }).rule).toBe('thread-rang')
    expect(decided(day, {}, nights, { rules, callsToday: 5 }).rule).toBe('daily-limit')
  })
})

describe('what the email deserves', () => {
  const day = clock('14:00')
  const verdict = (event: Partial<ring.RingEvent>, rules: ring.ListRule[] = []) => decided(day, event, on, { rules }).verdict

  it('puts a never-call sender in the digest, which goes out at 18:00', () => {
    const answer = decided(day, {}, on, { rules: listed('never') })
    expect(answer).toMatchObject({ go: 'digest', outcome: 'digest', rule: 'never-list', at: clock('18:00'), messageLabel: null })
    expect(answer.verdict.reason).toBe('asha@example.com is on your never-call list')
    // At 18:00 today's has gone.
    expect(decided(clock('18:00'), {}, on, { rules: listed('never') }).at).toBe(clock('18:00') + 24 * 60 * MINUTE)
  })

  it('lets an always-call sender skip every other check', () => {
    const junk = { labels: ['CATEGORY_PROMOTIONS', 'CATEGORY_SOCIAL'], unsubscribe: true, judgement: 'failed' } as const
    expect(verdict(junk, listed('always'))).toEqual({
      decision: 'call',
      rule: 'always-list',
      decidedBy: 'list',
      reason: 'asha@example.com is on your always-call list',
    })
  })

  it('checks bulk mail in order', () => {
    const labels = ['CATEGORY_PROMOTIONS', 'CATEGORY_SOCIAL']
    expect(verdict({ labels, unsubscribe: true })).toMatchObject({ rule: 'promotions', reason: 'Gmail filed it under Promotions' })
    expect(verdict({ labels: ['CATEGORY_SOCIAL'], unsubscribe: true })).toMatchObject({ rule: 'social', reason: 'Gmail filed it under Social' })
    expect(verdict({ unsubscribe: true })).toMatchObject({ rule: 'unsubscribe', decision: 'digest', reason: 'It has an unsubscribe header' })
  })

  it('lets an exact address beat its domain, whichever list each is on', () => {
    const domain = (type: 'always' | 'never') => listed(type, 'example.com')
    expect(verdict({}, domain('always')).rule).toBe('always-list')
    expect(verdict({}, [...domain('always'), ...listed('never')]).rule).toBe('never-list')
    expect(verdict({}, [...domain('never'), ...listed('always')]).rule).toBe('always-list')
    expect(verdict({ sender: 'asha@notexample.com' }, domain('never')).rule).toBe('model')
  })

  it('gives a forged always-call address no special treatment', () => {
    const forged = decided(day, { forged: true, unsubscribe: true }, on, { rules: listed('always') })
    expect(forged).toMatchObject({ outcome: 'digest', rule: 'unsubscribe' })
    expect(forged.checks[1]).toEqual({ rule: 'always-list', stage: 'verdict', status: 'waived' })
    expect(verdict({ forged: true }, listed('never')).rule).toBe('never-list')
  })

  it('calls at a confidence of 0.8 and not at 0.79', () => {
    expect(verdict({ judgement: { decision: 'call', confidence: 0.8 } })).toMatchObject({ decision: 'call', rule: 'model' })
    expect(verdict({ judgement: { decision: 'call', confidence: 0.79, reason: 'x' } })).toEqual({
      decision: 'message',
      rule: 'unsure',
      decidedBy: 'model',
      reason: 'x',
    })
  })

  it('turns a failed or broken check into a message', () => {
    const failed = { decision: 'message', rule: 'check-failed', decidedBy: 'error', reason: 'Not checked: the urgency check failed twice' }
    expect(verdict({ judgement: 'failed' })).toEqual(failed)
    expect(verdict({ judgement: { decision: 'call', confidence: 7 } })).toEqual(failed)
    expect(verdict({ judgement: { decision: 'shout' as 'call', confidence: 1 } })).toEqual(failed)
  })

  it('records what it would have done when switched off', () => {
    const off = (decision: ring.DecisionWord) =>
      decided(clock('03:00'), { judgement: { decision, confidence: 1 } }, ring.DEFAULT_SETTINGS)
    expect(off('digest')).toMatchObject({ go: 'silent', outcome: 'silent, would digest', rule: 'switched-off', heldUntil: null })
    expect(off('ignore').outcome).toBe('silent, would ignore')
    expect(off('message').outcome).toBe('silent, would message')
  })

  it('does nothing about an email to ignore', () => {
    const answer = decided(clock('03:00'), { judgement: { decision: 'ignore', confidence: 0.1 } })
    expect(answer).toMatchObject({ go: 'ignore', outcome: 'ignore', rule: 'model', heldUntil: null, messageLabel: null })
  })
})

describe('what comes with the answer', () => {
  it('holds a message until the next end of quiet hours', () => {
    const late = decided(clock('23:30'))
    expect(late).toMatchObject({ go: 'message', heldUntil: '08:00', at: clock('08:00') + 24 * 60 * MINUTE })
    expect(decided(clock('03:00')).at).toBe(clock('08:00'))
    expect(decided(clock('14:00'), {}, on, { threadRang: true })).toMatchObject({ heldUntil: null, at: clock('14:00') })
  })

  it('labels the message as Pager does', () => {
    const day = clock('14:00')
    expect(decided(day, {}, on, { threadRang: true }).messageLabel).toBe('Urgent')
    expect(decided(day, { judgement: { decision: 'message', confidence: 1 } }).messageLabel).toBe('For today')
    expect(decided(day, { judgement: 'failed' }).messageLabel).toBe('Not checked')
    expect(decided(day).messageLabel).toBe(null)
  })

  it('says what became of every rule', () => {
    const { checks } = decided(clock('03:00'), {}, nights, { rules: listed('always'), callsToday: 5 })
    expect(checks.map(({ rule, status }) => `${rule} ${status}`)).toEqual([
      'never-list clear',
      'always-list set-verdict',
      'promotions not-reached',
      'social not-reached',
      'unsubscribe not-reached',
      'check-failed not-reached',
      'unsure not-reached',
      'model not-reached',
      'switched-off clear',
      'not-a-call clear',
      'quiet-hours waived',
      'too-old clear',
      'thread-rang clear',
      'daily-limit decided',
      'all-clear not-reached',
    ])
  })

  it('never asks the gate about an email that waits for the digest', () => {
    const { checks } = decided(clock('14:00'), {}, on, { rules: listed('never') })
    expect(checks[0]!.status).toBe('decided')
    expect(checks.slice(1).every(({ status }) => status === 'not-reached')).toBe(true)
  })
})

describe('the clock', () => {
  it('reads India time from a moment', () => {
    // 5 January 2027, 14:00 in India is 08:30 in UTC.
    expect(ring.minuteOfDay(Date.UTC(2027, 0, 5, 8, 30))).toBe(14 * 60)
    expect(ring.minuteOfDay(Date.UTC(2027, 0, 5, 18, 30))).toBe(0)
    expect(ring.minutesOf('08:05')).toBe(485)
    for (const minute of [0, 1, 599.5, 1439]) expect(ring.minuteOfDay(ring.atMinute(minute))).toBe(minute)
  })

  it('finds nine quiet hours in a default day', () => {
    const quiet = Array.from({ length: 1440 }, (_, minute) => ring.isQuiet(ring.atMinute(minute), on))
    expect(quiet.filter(Boolean)).toHaveLength(540)
    expect([quiet[479], quiet[480], quiet[1379], quiet[1380]]).toEqual([true, false, false, true])
  })
})

describe('the controls of figure 3', () => {
  const base: ring.Controls = { list: 'none', minute: 14 * 60, ageMinutes: 0, callsToday: 0, threadRang: false }
  const outcome = (over: Partial<ring.Controls>) => {
    const answer = ring.decide(...ring.fromControls({ ...base, ...over }))
    return answer.ok && answer.outcome
  }

  it('reach every refusal', () => {
    expect(outcome({})).toBe('call')
    expect(outcome({ list: 'never' })).toBe('digest')
    expect(outcome({ minute: 23 * 60 })).toBe('no call: quiet hours, held until 08:00')
    expect(outcome({ minute: 23 * 60, list: 'always' })).toBe('no call: quiet hours, held until 08:00')
    expect(outcome({ minute: 23 * 60, list: 'always', nightCalls: true })).toBe('call')
    expect(outcome({ ageMinutes: 30 })).toBe('call')
    expect(outcome({ ageMinutes: 31 })).toBe('no call: over 30 minutes old')
    expect(outcome({ threadRang: true })).toBe('no call: this thread rang in the last 2 hours')
    expect(outcome({ callsToday: 4 })).toBe('call')
    expect(outcome({ callsToday: 5 })).toBe('no call: reached 5 calls today')
  })
})

describe('bad input', () => {
  const [event, settings, context] = ring.fromControls({ list: 'none', minute: 0, ageMinutes: 0, callsToday: 0, threadRang: false })
  const cases: [string, ...Parameters<typeof ring.decide>][] = [
    ['bad-time', event, settings, { ...context, now: NaN }],
    ['bad-time', event, settings, { ...context, now: Infinity }],
    ['bad-time', { ...event, receivedAt: NaN }, settings, context],
    ['bad-count', event, settings, { ...context, callsToday: -1 }],
    ['bad-count', event, settings, { ...context, callsToday: 1.5 }],
    ['bad-settings', event, { ...settings, quietFrom: '24:00' }, context],
    ['bad-settings', event, { ...settings, quietTo: '8:00' }, context],
    ['bad-settings', event, { ...settings, callsPerDay: 51 }, context],
    ['bad-settings', event, { ...settings, callsPerDay: 2.5 }, context],
    ['bad-settings', event, { ...settings, minConfidence: 1.1 }, context],
  ]
  it.each(cases)('%s', (problem, ...input) => expect(ring.decide(...input)).toEqual({ ok: false, problem }))

  it('lets an email from the future ring, as Pager does', () => {
    expect(decided(clock('14:00'), { receivedAt: clock('15:00') }).outcome).toBe('call')
  })
})
