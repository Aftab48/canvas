import { describe, expect, it } from 'vitest'
import * as ring from '@/lib/ring'

const SECOND = 1_000
const go = (scenario: ring.Scenario) => {
  const result = ring.run(scenario)
  if (!result.ok) throw new Error(result.problem)
  return result
}
const statuses = (attempt: ring.Attempt | undefined) => attempt?.handovers.map(({ status }) => status)

it("keeps Pager's constants", () => {
  expect(ring.TIMES).toEqual({
    checkMs: 30 * SECOND,
    agentStartMs: 20 * SECOND,
    pushLifetimeMs: 60 * SECOND,
    showAnywayMs: 3 * SECOND,
    ringMs: 40 * SECOND,
    serverGivesUpMs: 140 * SECOND,
    secondRingWaitMs: 180 * SECOND,
    snoozeMs: 30 * 60 * SECOND,
    longestCallMs: 5 * 60 * SECOND,
    busyRetryMs: 20 * SECOND,
  })
  expect(ring.MOST_ATTEMPTS).toBe(2)
})

describe('the relay', () => {
  it('has five handovers between six stops', () => {
    expect(ring.STOPS).toHaveLength(6)
    expect(ring.HANDOVERS.map(({ from, to }) => [from, to])).toEqual(
      ring.STOPS.slice(0, 5).map((stop, index) => [stop, ring.STOPS[index + 1]]),
    )
  })

  it('carries a call all the way to a voice by default', () => {
    const { attempts, ending } = go({})
    expect(attempts).toHaveLength(1)
    expect(statuses(attempts[0])).toEqual(['done', 'done', 'done', 'done', 'done'])
    expect(attempts[0]).toMatchObject({ reached: 'voice', droppedAt: null, recorded: 'handled', answeredMs: 8_000 })
    expect(ending).toEqual({ kind: 'handled', atMs: 8_000, label: null })
  })

  // Fault, statuses of the five handovers, furthest stop, recorded outcome, when the attempt ends, whether it rings again.
  it.each([
    ['no-phone', 'not-reached not-reached not-reached not-reached not-reached', 'server', 'no phone', 0, false],
    ['agent-not-ready', 'not-reached not-reached not-reached not-reached not-reached', 'server', 'no agent', 20, false],
    ['send-failed', 'dropped not-reached not-reached not-reached not-reached', 'server', 'no push', 0, false],
    ['phone-offline', 'done dropped not-reached not-reached not-reached', 'push-network', 'missed', 140, true],
    ['push-expired', 'done dropped not-reached not-reached not-reached', 'push-network', 'missed', 140, true],
    ['app-stopped', 'done done dropped not-reached not-reached', 'phone', 'missed', 140, true],
    ['start-refused', 'done done dropped not-reached not-reached', 'phone', 'failed', 0, true],
    ['window-missed', 'done done done dropped not-reached', 'app', 'missed', 140, true],
    ['not-noticed', 'done done done dropped not-reached', 'app', 'missed', 40, true],
    ['cannot-join', 'done done done done dropped', 'screen', 'failed', 8, true],
  ] as const)('drops the call at %s', (fault, expected, reached, recorded, seconds, ringsAgain) => {
    const { attempts, ending } = go({ first: { fault } })
    expect(statuses(attempts[0])!.join(' ')).toBe(expected)
    expect(attempts[0]).toMatchObject({ reached, recorded, fault, endMs: seconds * SECOND, droppedAt: ring.FAULTS[fault].at })
    expect(attempts).toHaveLength(ringsAgain ? 2 : 1)
    if (ringsAgain) expect(attempts[1]!.startMs).toBe((seconds + 180) * SECOND)
    expect(ending).toEqual({ kind: 'message', atMs: attempts.at(-1)!.endMs, label: 'You haven’t heard this yet' })
  })

  it('says who finds out about each break', () => {
    const by = (who: ring.Fault['noticedBy']) =>
      Object.entries(ring.FAULTS).filter(([, { noticedBy }]) => noticedBy === who).map(([id]) => id)
    expect(by('server')).toEqual(['no-phone', 'agent-not-ready', 'send-failed'])
    expect(by('app')).toEqual(['start-refused', 'not-noticed', 'cannot-join'])
    // Nobody reports these, so the server waits out its 140 s.
    expect(by('timeout')).toEqual(['phone-offline', 'push-expired', 'app-stopped', 'window-missed'])
  })

  it('covers every fault, and any handover can drop the call', () => {
    const broken = new Set(Object.values(ring.FAULTS).map(({ at }) => at))
    expect(broken).toEqual(new Set(['prepare', ...ring.HANDOVERS.map(({ id }) => id)]))
  })

  it('can recover on the second ring', () => {
    const { attempts, ending } = go({ first: { fault: 'phone-offline' }, second: { response: 'got-it', afterMs: 5_000 } })
    expect(attempts.map(({ recorded }) => recorded)).toEqual(['missed', 'handled'])
    // 140 s waiting, 180 s until the second ring, 5 s to answer.
    expect(ending).toEqual({ kind: 'handled', atMs: 325 * SECOND, label: null })
  })

  it('only fails to join for somebody who picks up', () => {
    const { attempts } = go({ first: { fault: 'cannot-join', response: 'decline' } })
    expect(attempts).toHaveLength(1)
    expect(attempts[0]).toMatchObject({ recorded: 'declined', fault: null, droppedAt: null })
    expect(statuses(attempts[0])!.at(-1)).toBe('unanswered')
  })
})

describe('a missed call', () => {
  it('rings at 0:00, stops at 0:40, rings at 3:40, and is a message at 4:20', () => {
    const { attempts, ending } = go({ first: { response: 'ignore' } })
    expect(attempts.map((attempt) => attempt.ring)).toEqual([
      { startMs: 0, endMs: 40 * SECOND, noticed: true },
      { startMs: 220 * SECOND, endMs: 260 * SECOND, noticed: true },
    ])
    expect(attempts.map(({ number, recorded }) => [number, recorded])).toEqual([[1, 'missed'], [2, 'missed']])
    expect(statuses(attempts[0])).toEqual(['done', 'done', 'done', 'done', 'unanswered'])
    expect(ending).toEqual({ kind: 'message', atMs: 260 * SECOND, label: 'You haven’t heard this yet' })
  })

  it('counts an answer after 40 seconds as missed', () => {
    expect(go({ first: { response: 'hear-it', afterMs: 39_999 } }).ending.kind).toBe('handled')
    const late = go({ first: { response: 'hear-it', afterMs: 40_000 } })
    expect(late.attempts.map(({ recorded, endMs }) => [recorded, endMs])).toEqual([['missed', 40_000], ['missed', 260_000]])
  })
})

describe('what the owner does', () => {
  const missedFirst = { response: 'ignore' } as const
  // Response, recorded outcome, what follows a first attempt, what follows a second, and the label on any message.
  it.each([
    ['ignore', 'missed', 'ring-again', 'message', 'You haven’t heard this yet'],
    ['decline', 'declined', 'message', 'message', 'You haven’t heard this yet'],
    ['hang-up-early', 'hung up', 'message', 'message', 'You haven’t heard this yet'],
    ['hear-it', 'handled', 'done', 'done', null],
    ['got-it', 'handled', 'done', 'done', null],
    ['snooze', 'snoozed', 'snooze', 'snooze', null],
    ['drop-late', 'ended', 'message', 'message', 'The call dropped'],
    ['drop-early', 'ended', 'message', 'message', 'You haven’t heard this yet'],
  ] as const)('%s', (response, recorded, first, second, label) => {
    expect(ring.RESPONSES[response].recorded).toBe(recorded)
    expect([ring.followUp(recorded, 1), ring.followUp(recorded, 2)]).toEqual([first, second])
    const kinds = { done: 'handled', snooze: 'snoozed', message: 'message' } as const
    if (first !== 'ring-again') {
      const run = go({ first: { response } })
      expect(run.attempts).toHaveLength(1)
      expect(run.ending).toMatchObject({ kind: kinds[first], label })
    }
    const again = go({ first: missedFirst, second: { response } })
    expect(again.attempts).toHaveLength(2)
    expect(again.ending).toMatchObject({ kind: kinds[second], label })
  })

  it('a call that failed rings once more, and the server-side failures never do', () => {
    expect([ring.followUp('failed', 1), ring.followUp('failed', 2)]).toEqual(['ring-again', 'message'])
    for (const recorded of ['no phone', 'no agent', 'no push'] as const)
      expect([ring.followUp(recorded, 1), ring.followUp(recorded, 2)]).toEqual(['message', 'message'])
  })

  it('snoozes for 30 minutes unless told otherwise', () => {
    expect(go({ first: { response: 'snooze', afterMs: 0 } }).ending).toEqual({ kind: 'snoozed', atMs: 1_800_000, label: null })
    expect(go({ first: { response: 'snooze', afterMs: 0 }, snoozeMs: 60_000 }).ending.atMs).toBe(60_000)
  })
})

describe('with the earlier controls', () => {
  const controls: ring.Controls = { list: 'none', minute: 14 * 60, ageMinutes: 0, callsToday: 0, threadRang: false }
  const decision = (over: Partial<ring.Controls> = {}) => ring.decide(...ring.fromControls({ ...controls, ...over }))

  it('does not start the relay when the rules refuse', () => {
    expect(go({ decision: decision({ minute: 23 * 60 }) })).toEqual({
      ok: true,
      attempts: [],
      // Held for the nine hours from 23:00 to 08:00.
      ending: { kind: 'message', atMs: 9 * 60 * 60 * SECOND, label: 'Urgent' },
      refusedBy: 'quiet-hours',
    })
    expect(go({ decision: decision({ list: 'never' }) })).toMatchObject({ ending: { kind: 'digest' }, refusedBy: 'never-list' })
    expect(go({ decision: decision() })).toMatchObject({ refusedBy: null, ending: { kind: 'handled' } })
  })

  it('lets a second ring fall in quiet hours, because the rules are not asked again', () => {
    const late = decision({ minute: 22 * 60 + 58 })
    const { attempts } = go({ decision: late, first: { response: 'ignore' } })
    expect(attempts).toHaveLength(2)
    if (!late.ok) throw new Error()
    expect(attempts.map(({ startMs }) => ring.isQuiet(late.now + startMs, ring.DEFAULT_SETTINGS))).toEqual([false, true])
  })

  it('loses both rings to Do Not Disturb, whatever the owner meant to do', () => {
    const { attempts, ending } = go({ phone: ring.present('dnd', 'call'), first: { response: 'hear-it' } })
    expect(attempts.map((attempt) => attempt.ring?.noticed)).toEqual([false, false])
    expect(attempts.map(({ droppedAt }) => droppedAt)).toEqual(['show', 'show'])
    expect(ending).toMatchObject({ kind: 'message', atMs: 260 * SECOND })
  })

  it('says so when nobody knows whether the call gets through', () => {
    const phone = ring.present('saver', 'call', { batteryExempt: false })
    const { attempts, ending } = go({ phone })
    expect(statuses(attempts[0])).toEqual(['done', 'unknown', 'not-reached', 'not-reached', 'not-reached'])
    expect(attempts[0]).toMatchObject({ recorded: null, ring: null, reached: 'push-network' })
    expect(ending).toEqual({ kind: 'unknown', atMs: 0, label: null })
    // A break the reader made earlier along the relay, or at the same handover, is certain.
    expect(go({ phone, first: { fault: 'send-failed' } }).ending.kind).toBe('message')
    expect(go({ phone, first: { fault: 'phone-offline' } }).ending.kind).toBe('message')
    expect(go({ phone, first: { fault: 'cannot-join' } }).ending.kind).toBe('unknown')
  })

  it('uses whichever break comes first', () => {
    const phone = ring.present('dnd', 'call')
    expect(go({ phone, first: { fault: 'start-refused' } }).attempts[0]!.fault).toBe('start-refused')
    expect(go({ phone, first: { fault: 'cannot-join' } }).attempts[0]!.fault).toBe('not-noticed')
  })

  it('takes several breaks at once and counts the first along the relay', () => {
    const drop = (fault: ring.AttemptInput['fault'], phone?: ring.Presentation) => go({ phone, first: { fault } }).attempts[0]!.fault
    expect(drop(['cannot-join', 'window-missed'])).toBe('window-missed')
    expect(drop(['window-missed', 'send-failed', null])).toBe('send-failed')
    expect(drop([null, null])).toBe(null)
    expect(drop([])).toBe(null)
    // Two at the same handover: a stopped app never gets as far as being refused, nor a closed one as going unnoticed.
    expect(drop('start-refused', ring.present('locked', 'call', { stopped: true }))).toBe('app-stopped')
    expect(drop('window-missed', ring.present('dnd', 'call'))).toBe('window-missed')
  })

  it('lists the breaks in relay order', () => {
    const order = Object.values(ring.FAULTS).map(({ at }) => ['prepare', ...ring.HANDOVERS.map(({ id }) => id)].indexOf(at))
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  it('takes a missed start-up window', () => {
    const late = ring.budget(ring.EXAMPLE_STEPS, 'connect-first')
    if (!late.ok) throw new Error()
    expect(go({ first: { fault: late.fault } }).attempts[0]).toMatchObject({ droppedAt: 'show', recorded: 'missed', ring: null })
  })
})

describe('bad input', () => {
  it.each([
    ['bad-time', { first: { afterMs: NaN } }],
    ['bad-time', { first: {}, second: { afterMs: -1 } }],
    ['bad-time', { snoozeMs: Infinity }],
    ['bad-count', { decision: { ok: false, problem: 'bad-count' } }],
    ['not-a-call', { phone: ring.present('locked', 'ordinary') }],
  ] as const)('%s', (problem, scenario) => expect(ring.run(scenario)).toEqual({ ok: false, problem }))
})
