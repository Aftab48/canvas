/**
 * The numbers essay 5 prints, worked out by the library from the exact inputs its figures use. A caption, a readout, a
 * description, an end-to-end test or a sentence may state a number only if it is pinned here. If one of these fails,
 * the words that quote it are wrong too.
 */
import { describe, expect, it } from 'vitest'
import { clock, duration } from '@/kit/format'
import * as ring from '@/lib/ring'
import { phoneRingFigure1, phoneRingFigure3 } from '@/strings/en'

const MINUTE = 60_000

/** The answer, or a failed test: no control of these figures can produce bad input. */
function must<T extends { ok: boolean }>(result: T) {
  if (!result.ok) throw new Error(JSON.stringify(result))
  return result as Extract<T, { ok: true }>
}
/** Times as the figures print them, with plain spaces so that they can be read here. */
const plain = (text: string) => text.replaceAll('\u00a0', ' ')
const time = (ms: number) => plain(duration(ms))
const spoken = (ms: number) => plain(duration(ms, { spoken: true }))
const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step)

const PLACES = ring.HANDOVERS.map(({ id }) => id)

describe('what every figure rests on', () => {
  it('is Android 17, read on 25 December 2026', () => {
    const { android, checkedOn } = ring.MODEL
    expect([android, checkedOn]).toEqual([17, '2026-12-25'])
    const day = new Date(checkedOn).toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' })
    expect(phoneRingFigure1.note(android)).toContain(`Android 17, from its documentation and published code as they stood on ${day}`)
  })

  it("has Pager's own limits, as they are printed", () => {
    expect(Object.entries(ring.TIMES).map(([id, ms]) => [id, time(ms)])).toEqual([
      ['checkMs', '30 s'],
      ['agentStartMs', '20 s'],
      ['pushLifetimeMs', '1 min'],
      ['showAnywayMs', '3 s'],
      ['ringMs', '40 s'],
      ['serverGivesUpMs', '2 min 20 s'],
      ['secondRingWaitMs', '3 min'],
      ['snoozeMs', '30 min'],
      ['longestCallMs', '5 min'],
      ['busyRetryMs', '20 s'],
    ])
    expect(ring.TIMES.pushLifetimeMs).toBe(60_000)
    expect(ring.MOST_ATTEMPTS).toBe(2)
    // The safety net comes before the deadline it guards.
    expect(ring.TIMES.showAnywayMs).toBeLessThan(ring.WINDOW_MS)
  })
})

describe('figure 1, Flip the phone’s state', () => {
  const STATES = ['locked', 'in-use', 'dnd', 'saver'] as const
  const land = (state: ring.PhoneState, modifiers?: ring.Modifiers) => {
    const { result, sound, basis } = ring.present(state, 'call', modifiers)
    return [result, sound, basis]
  }

  it('lands the same call in three ways over its four states', () => {
    expect(STATES.map((state) => land(state))).toEqual([
      ['full-screen', 'ringtone', 'documented'],
      ['banner', 'ringtone', 'documented'],
      ['silent', 'none', 'platform-source'],
      // Not a flat yes: no page promises it, and the maker has a say.
      ['full-screen', 'ringtone', 'inferred'],
    ])
    expect(new Set(STATES.map((state) => land(state)[0])).size).toBe(3)
    expect(STATES.map((state) => ring.present(state, 'call').variesByMaker)).toEqual([false, false, false, true])
  })

  it('never shows a banner with a time limit, or a result nobody knows', () => {
    expect(STATES.map((state) => ring.present(state, 'call').bannerMs)).toEqual([null, null, null, null])
    expect(STATES.map((state) => land(state)[0])).not.toContain('unknown')
  })

  it('gives each state its verdict, and says “should” where no page promises the ring', () => {
    expect(STATES.map((state) => ring.landed(ring.present(state, 'call')))).toEqual([
      { landing: 'full-screen', rings: true, basis: 'documented', verdict: 'full-screen' },
      { landing: 'banner', rings: true, basis: 'documented', verdict: 'banner' },
      { landing: 'silent', rings: false, basis: 'platform-source', verdict: 'silent' },
      { landing: 'full-screen', rings: true, basis: 'inferred', verdict: 'inferred' },
    ])
  })

  it('tells the exceptions its captions name', () => {
    expect(land('dnd', { dndAllowsApp: true })).toEqual(land('locked'))
    expect(ring.present('saver', 'call', { batteryExempt: false })).toMatchObject({ result: 'unknown', variesByMaker: true })
  })

  it('has the two settings the prose adds: a 60-second banner, and a silent call screen', () => {
    for (const state of ['locked', 'in-use', 'saver', 'dozing'] as const)
      expect(ring.present(state, 'call', { fsiDenied: true })).toMatchObject({ result: 'banner', bannerMs: 60_000 })
    // Do Not Disturb hides the banner too.
    expect(ring.present('dnd', 'call', { fsiDenied: true })).toMatchObject({ result: 'silent', bannerMs: null })
    expect(land('locked', { ringer: 'vibrate' })).toEqual(['full-screen', 'vibrate', 'inferred'])
    expect(land('locked', { ringer: 'silent' })).toEqual(['full-screen', 'none', 'inferred'])
  })
})

describe('figure 2, Follow the ring', () => {
  /** What the figure shows with the break on one handover, at the last step it can reach. */
  const broken = (id: ring.HandoverId) => {
    const { attempts, ending } = must(ring.run({ first: { fault: ring.CUTS[id] } }))
    const [first, second] = attempts
    const step = ring.STOPS.indexOf(first!.reached) + 1
    return { first: first!, second, ending, step, then: second ? time(second.startMs - first!.endMs) : 'message' }
  }

  it('has six stops and five handovers, with three of the stops on the phone', () => {
    expect(ring.STOPS).toEqual(['server', 'push-network', 'phone', 'app', 'screen', 'voice'])
    expect(PLACES).toEqual(['send', 'deliver', 'start', 'show', 'join'])
    expect(ring.STOPS.slice(2, 5)).toEqual(['phone', 'app', 'screen'])
  })

  it('goes all the way with no break, and somebody answers', () => {
    const { attempts } = must(ring.run({}))
    expect(attempts).toHaveLength(1)
    expect(attempts[0]).toMatchObject({ reached: 'voice', droppedAt: null, recorded: 'handled' })
    expect(attempts[0]!.handovers.every(({ status }) => status === 'done')).toBe(true)
  })

  it('shows these limits at the stops', () => {
    const { agentStartMs, pushLifetimeMs, ringMs, longestCallMs } = ring.TIMES
    expect([agentStartMs, pushLifetimeMs, ring.WINDOW_MS, ringMs, longestCallMs]).toEqual([20_000, 60_000, 5_000, 40_000, 300_000])
  })

  it('stops at the stop before the break, with one handover done for each stop passed', () => {
    expect(PLACES.map((id) => broken(id).step)).toEqual([1, 2, 3, 4, 5])
    for (const id of PLACES) {
      const { first, step } = broken(id)
      expect(first.handovers.filter(({ status }) => status === 'done')).toHaveLength(step - 1)
      expect(first.droppedAt).toBe(id)
    }
  })

  it('tries again after 3 min for every break but the first, which is a message at once', () => {
    expect(PLACES.map((id) => broken(id).then)).toEqual(['message', '3 min', '3 min', '3 min', '3 min'])
    expect(spoken(ring.TIMES.secondRingWaitMs)).toBe('3 minutes')
    expect(broken('send').ending).toMatchObject({ kind: 'message', atMs: 0 })
  })

  it('ends the first try after these times, in these words', () => {
    expect(PLACES.map((id) => [broken(id).first.recorded, time(broken(id).first.endMs)])).toEqual([
      ['no push', '0 s'],
      ['missed', '2 min 20 s'],
      ['failed', '0 s'],
      ['missed', '40 s'],
      // At the moment of answering, which is invented.
      ['failed', '8 s'],
    ])
  })

  it('has rung before the break only at the last two, so “rings again” is wrong for the two before', () => {
    expect(PLACES.map((id) => broken(id).first.ring?.noticed ?? null)).toEqual([null, null, null, false, true])
    // The second try copies the break, so it goes the same way.
    expect(PLACES.map((id) => broken(id).second?.ring?.noticed ?? null)).toEqual([null, null, null, false, true])
  })

  it('says these words and shows these limits as the call goes through', () => {
    expect(
      ring.STOPS.map((_, i) => {
        const { stop, done, verdict, caption, limitMs, second } = ring.relayAt(i + 1, null)
        return [stop, done, verdict, caption, limitMs === null ? null : time(limitMs), second]
      }),
    ).toEqual([
      ['server', 0, 'waiting', 'server', '20 s', 'unneeded'],
      ['push-network', 1, 'waiting', 'push-network', '1 min', 'unneeded'],
      ['phone', 2, 'waiting', 'phone', null, 'unneeded'],
      ['app', 3, 'waiting', 'app', '5 s', 'unneeded'],
      ['screen', 4, 'ringing', 'screen', '40 s', 'unneeded'],
      ['voice', 5, 'through', 'voice', '5 min', 'unneeded'],
    ])
  })

  it('stops the call at every one of the five breaks, with the words of that handover', () => {
    expect(
      PLACES.map((id) => {
        const { reach } = ring.relayAt(1, id)
        const { stop, verdict, caption, second, waitMs } = ring.relayAt(reach, id)
        return [reach, stop, verdict, caption, second, waitMs === null ? null : time(waitMs)]
      }),
    ).toEqual([
      [1, 'server', 'stopped', 'send', 'message', null],
      [2, 'push-network', 'stopped', 'deliver', 'again', '3 min'],
      [3, 'phone', 'stopped', 'start', 'again', '3 min'],
      [4, 'app', 'stopped', 'show', 'again', '3 min'],
      // It is ringing here, but the verdict is about the call that has just been lost.
      [5, 'screen', 'stopped', 'join', 'again', '3 min'],
    ])
  })
})

describe('figure 3, Should it ring at all?', () => {
  const START: ring.Controls = { list: 'none', minute: 120, ageMinutes: 2, callsToday: 0, threadRang: false, nightCalls: false }
  const ask = (over: Partial<ring.Controls> = {}) => must(ring.decide(...ring.fromControls({ ...START, ...over })))
  const { DOORS } = ring
  const doors = ({ checks }: ring.Decided) => DOORS.map((id) => checks.find(({ rule }) => rule === id)!.status)
  /** What the figure shows for these controls. */
  const shows = (over: Partial<ring.Controls> = {}) => ring.atTheDoors({ ...START, ...over })!
  /** The places of the time handle: 12:00 to 11:54 the next day, every 6 minutes. */
  const HANDLE = range(0, 1434, 6).map((step) => (720 + step) % 1440)

  it('starts at 02:00 with the second door shut and the rest never asked', () => {
    const start = ask()
    expect(start).toMatchObject({
      go: 'message',
      rule: 'quiet-hours',
      outcome: 'no call: quiet hours, held until 08:00',
      heldUntil: '08:00',
    })
    expect(clock(ring.minuteOfDay(start.now))).toBe('02:00')
    expect(clock(ring.minuteOfDay(start.at))).toBe('08:00')
    expect(doors(start)).toEqual(['clear', 'decided', 'not-reached', 'not-reached', 'not-reached'])
    const { rule, passed, gets, caption, doors: drawn } = shows()
    expect([rule, passed, gets, caption]).toEqual(['quiet-hours', 1, 'held', 'quiet'])
    expect(drawn.map(({ is }) => is)).toEqual(['open', 'shut', 'past', 'past', 'past'])
  })

  it('writes out these limits in its strings', () => {
    const { quietFrom, quietTo, callsPerDay, digestAt } = ring.DEFAULT_SETTINGS
    expect([quietFrom, quietTo, callsPerDay, digestAt]).toEqual(['23:00', '08:00', 5, '18:00'])
    expect(ring.GATE_LIMITS).toEqual({ oldestEventMs: 30 * MINUTE, sameThreadMs: 2 * 60 * MINUTE })
    const { doors: names, thread, caption } = phoneRingFigure3
    expect([names['too-old'], names['thread-rang'], names['daily-limit'], thread]).toEqual([
      '30 minutes\nold at most',
      'Thread silent\nfor 2 hours',
      'Under 5\ncalls today',
      'This thread rang in the last 2 hours',
    ])
    expect([caption['too-old'](), caption['thread-rang'](), caption['daily-limit']()].map((text) => text.match(/\d+ \w+/)![0])).toEqual([
      '30 minutes',
      '2 hours',
      '5 calls',
    ])
    // Nine quiet hours, over a third of the day.
    const quiet = range(0, 1439, 1).filter((minute) => ring.isQuiet(ring.atMinute(minute), ring.DEFAULT_SETTINGS)).length
    expect([quiet / 60, quiet / 1440]).toEqual([9, 0.375])
  })

  it('runs its handle from 12:00 to 11:54 in 240 places', () => {
    expect([HANDLE.length, clock(HANDLE[0]!), clock(HANDLE.at(-1)!)]).toEqual([240, '12:00', '11:54'])
  })

  it('refuses from 23:00 and rings from 08:00, and one step before each it does not', () => {
    const at = ['22:54', '23:00', '07:54', '08:00'].map((hour) => ask({ minute: ring.minutesOf(hour) }).rule)
    expect(at).toEqual(['all-clear', 'quiet-hours', 'quiet-hours', 'all-clear'])
  })

  it('needs a drag of 3 h 6 min back or 6 h on from 02:00 before the phone rings', () => {
    const rings = (minutes: number) => ask({ minute: (START.minute + minutes + 1440) % 1440 }).rule === 'all-clear'
    const back = range(6, 1434, 6).find((minutes) => rings(-minutes))!
    const on = range(6, 1434, 6).find((minutes) => rings(minutes))!
    expect([back, on].map((minutes) => time(minutes * MINUTE))).toEqual(['3 h 6 min', '6 h'])
  })

  it('rings at 30 minutes old and not at 31, and for the fifth call and not the sixth', () => {
    const day = { minute: 630 }
    expect([30, 31].map((ageMinutes) => ask({ ...day, ageMinutes }).rule)).toEqual(['all-clear', 'too-old'])
    expect([4, 5].map((callsToday) => ask({ ...day, callsToday }).rule)).toEqual(['all-clear', 'daily-limit'])
  })

  it('does what its end-to-end test says: 22:00 rings, and then the thread stops it', () => {
    const minute = (START.minute - 4 * 60 + 1440) % 1440
    expect(clock(minute)).toBe('22:00')
    expect(ask({ minute }).rule).toBe('all-clear')
    expect(ask({ minute, threadRang: true })).toMatchObject({
      rule: 'thread-rang',
      outcome: 'no call: this thread rang in the last 2 hours',
      heldUntil: null,
    })
  })

  it('starts with no calls made, because by its own rules nothing rings between midnight and 08:00', () => {
    expect(START.callsToday).toBe(0)
    const rung = range(0, 474, 6).filter((minute) =>
      (['none', 'always', 'never'] as const).some((list) => ask({ list, minute, callsToday: 0 }).go === 'call'),
    )
    expect(rung).toEqual([])
  })

  it('leaves ten of the fifteen rules undrawn', () => {
    expect(ring.RULES).toHaveLength(15)
    expect(ring.RULES.filter(({ id }) => !(DOORS as readonly string[]).includes(id))).toHaveLength(10)
  })

  it('does not support “most of the ways a call can die are Pager’s own rules”: 5 gates against 10 breaks', () => {
    const gates = ring.RULES.filter(({ id, stage }) => stage === 'gate' && id !== 'all-clear' && id !== 'not-a-call')
    expect([gates.length, Object.keys(ring.FAULTS).length]).toEqual([5, 10])
  })

  // The whole space of the figure: 3 lists, 240 times, 61 ages, 0 to 5 calls, both switches. A thread that rang counts as
  // a call, so the reducer never lets the two contradict each other.
  it('keeps every promise of its captions for all 966,240 settings', () => {
    const wrong = new Set<string>()
    const seen = { rules: new Set<string>(), goes: new Set<string>(), outcomes: new Set<string>(), captions: new Set<string>() }
    const LISTS = ['never', 'none', 'always'] as const
    let count = 0
    const check = (holds: boolean, promise: string) => void (holds || wrong.add(promise))
    for (const minute of HANDLE)
      for (const ageMinutes of range(0, 60, 1))
        for (const callsToday of range(0, 5, 1))
          for (const threadRang of callsToday ? [false, true] : [false])
            for (const nightCalls of [false, true]) {
              const answers = LISTS.map((list) =>
                ask({ list, minute, ageMinutes, callsToday, threadRang, nightCalls }),
              )
              const [never, none, always] = answers as [ring.Decided, ring.Decided, ring.Decided]
              count += 3
              check(never.outcome === 'digest' && never.checks.slice(1).every(({ status }) => status === 'not-reached'), 'never-call')
              check(nightCalls || (none.outcome === always.outcome && none.at === always.at), 'always-call needs night calls')
              check(!nightCalls || always.rule !== 'quiet-hours', 'captionQuietAlways')
              for (const answer of answers) {
                const { go, rule, at, now, heldUntil, outcome } = answer
                const shown = doors(answer)
                const shut = shown.indexOf('decided')
                check((rule === 'all-clear') === (go === 'call') && (shut === -1) === (go === 'call'), 'rings when every door is open')
                check(shut === -1 || shown.lastIndexOf('decided') === shut, 'one shut door')
                check(shown.every((status, i) => (status === 'not-reached') === (shut !== -1 && i > shut)), 'the first shut door decides')
                check(callsToday < 5 || go !== 'call', 'nothing rings after 5 calls')
                check(ageMinutes <= 30 || go !== 'call', 'nothing rings over 30 minutes old')
                check(!threadRang || go !== 'call', 'no second call for a thread')
                check(!heldUntil || shown[1] === 'waived' || rule === 'quiet-hours', 'heldTail')
                const picture = ring.atTheDoors({ list: LISTS[answers.indexOf(answer)]!, minute, ageMinutes, callsToday, threadRang, nightCalls })!
                const { caption } = picture
                check(picture.rule === rule && picture.passed === (shut === -1 ? 5 : shut), 'the email stops at the shut door')
                check(picture.gets === (heldUntil ? 'held' : go), 'what you get')
                check(
                  caption ===
                    (rule === 'never-list'
                      ? 'never-list'
                      : rule === 'quiet-hours'
                        ? answer === always
                          ? 'quiet-always'
                          : nightCalls
                            ? 'quiet-night'
                            : 'quiet'
                        : go === 'call'
                          ? ring.isQuiet(now, ring.DEFAULT_SETTINGS)
                            ? 'waived'
                            : 'clear'
                          : ring.isQuiet(now, ring.DEFAULT_SETTINGS)
                            ? `${rule}-held`
                            : rule),
                  'the caption that fits',
                )
                seen.captions.add(caption)
                const goes = at > now ? `${go} at ${clock(ring.minuteOfDay(at))}` : `${go} now`
                seen.rules.add(rule)
                seen.goes.add(goes)
                seen.outcomes.add(outcome)
              }
            }
    expect(count).toBe(966_240)
    expect([...wrong]).toEqual([])
    expect([...seen.rules].sort()).toEqual([...DOORS, 'all-clear'].sort())
    expect([...seen.goes].sort()).toEqual(['call now', 'digest at 18:00', 'message at 08:00', 'message now'])
    expect([...seen.captions].sort()).toEqual(Object.keys(phoneRingFigure3.caption).sort())
    expect([...seen.outcomes].sort((a, b) => b.length - a.length)[0]).toBe(
      'no call: this thread rang in the last 2 hours, held until 08:00',
    )
  })

  it('never lets the thread and the count contradict each other', () => {
    expect(ring.adjust(START, { threadRang: true })).toMatchObject({ threadRang: true, callsToday: 1 })
    expect(ring.adjust({ ...START, callsToday: 4 }, { threadRang: true }).callsToday).toBe(4)
    expect(ring.adjust({ ...START, callsToday: 2, threadRang: true }, { callsToday: 0 })).toMatchObject({ threadRang: false, callsToday: 0 })
    expect(ring.adjust({ ...START, callsToday: 2, threadRang: true }, { minute: 630 })).toMatchObject({ threadRang: true, callsToday: 2 })
    expect(ring.atTheDoors({ ...START, callsToday: -1 })).toBeNull()
  })

  it('puts quiet hours and the handle at these places on its day line', () => {
    const places = (from: number, width: number) =>
      [1380, 480, 120].map((minute) => (from + (((minute - 720 + 1440) % 1440) / 1440) * width).toFixed(1))
    expect(places(28, 304)).toEqual(['167.3', '281.3', '205.3'])
    expect(places(60, 760)).toEqual(['408.3', '693.3', '503.3'])
  })
})

describe('figure 4, Wake a sleeping phone', () => {
  const END = 480 * MINUTE
  const phone = { dozesFromMs: 0, wakesMs: END }
  const line = { untilMs: END }
  const ordinary = (minute: number) => must(ring.deliver({ ...ring.PUSHES.ordinary, sentMs: minute * MINUTE }, phone, line))
  const call = (minute: number, downgraded = false) =>
    must(ring.deliver({ ...ring.PUSHES.call, sentMs: minute * MINUTE, downgraded }, phone, line))
  /** The places of both handles: 00:00 to 07:54, every 6 minutes. */
  const HANDLE = range(0, 474, 6)
  const at = (minutes: number[]) => minutes.map(clock)

  it('sends both at 01:30: one waits 1 h 35 min for the window at 03:05, the other does not wait', () => {
    expect(ordinary(90)).toMatchObject({
      status: 'delivered',
      atMs: 185 * MINUTE,
      waitMs: 95 * MINUTE,
      via: 'maintenance-window',
      heldBy: 'push-network',
    })
    expect(call(90)).toMatchObject({ status: 'delivered', atMs: 90 * MINUTE, waitMs: 0, via: 'high-priority' })
    expect([clock(90), clock(185), time(95 * MINUTE), spoken(95 * MINUTE)]).toEqual(['01:30', '03:05', '1 h 35 min', '1 hour 35 minutes'])
  })

  it('opens three windows on this night, 5, 10 and 10 minutes at most, after sleeps of 1, 2 and 4 hours', () => {
    const { windows } = ordinary(90)
    expect(windows.map(({ startMs, endMs }) => at([startMs / MINUTE, endMs / MINUTE]))).toEqual([
      ['01:00', '01:05'],
      ['03:05', '03:15'],
      ['07:15', '07:25'],
    ])
    expect(windows.map(({ sleepStartMs, startMs }) => (startMs - sleepStartMs) / (60 * MINUTE))).toEqual([1, 2, 4])
    // Undisturbed, the next sleeps are 6 hours, and stay there.
    const later = ring.dozeWindows(0, 48 * 60 * MINUTE).slice(3)
    expect(new Set(later.map(({ sleepStartMs, startMs }) => (startMs - sleepStartMs) / (60 * MINUTE)))).toEqual(new Set([6]))
    expect(new Set(later.map(({ startMs, endMs }) => (endMs - startMs) / MINUTE))).toEqual(new Set([10]))
  })

  it('has 80 places for each handle, ending at 07:54', () => {
    expect([HANDLE.length, clock(HANDLE.at(-1)!)]).toEqual([80, '07:54'])
  })

  it('never leaves an alert waiting, and never sends one to a phone that is awake', () => {
    for (const minute of HANDLE)
      for (const { status, via } of [ordinary(minute), call(minute), call(minute, true)]) {
        expect(status).not.toBe('waiting')
        expect(via).not.toBe('awake')
      }
  })

  it('lets an ordinary alert straight through at five places, and holds it until 08:00 from 07:30', () => {
    expect(at(HANDLE.filter((minute) => ordinary(minute).waitMs === 0))).toEqual(['01:00', '03:06', '03:12', '07:18', '07:24'])
    const morning = HANDLE.filter((minute) => ordinary(minute).via === 'phone-woke')
    expect(at(morning)).toEqual(['07:30', '07:36', '07:42', '07:48', '07:54'])
    expect(new Set(morning.map((minute) => ordinary(minute).atMs))).toEqual(new Set([END]))
    // To the minute, the last window lets the alert in until 07:24, and from 07:25 it waits for you.
    expect([444, 445].map((minute) => ordinary(minute).via)).toEqual(['maintenance-window', 'phone-woke'])
  })

  it('has its longest wait at 03:18, three minutes after a window closed: 3 h 57 min', () => {
    const longest = Math.max(...HANDLE.map((minute) => ordinary(minute).waitMs))
    expect(at(HANDLE.filter((minute) => ordinary(minute).waitMs === longest))).toEqual(['03:18'])
    expect(time(longest)).toBe('3 h 57 min')
    expect(clock(ordinary(198).atMs / MINUTE)).toBe('07:15')
  })

  it('does what its end-to-end test and the prose say: sent at 03:30, it waits 3 h 45 min, until 07:15', () => {
    const { atMs, waitMs } = ordinary(90 + 2 * 60)
    expect([clock(210), time(waitMs), clock(atMs / MINUTE)]).toEqual(['03:30', '3 h 45 min', '07:15'])
  })

  it('rings at once wherever the call is sent, and says nothing of the phone afterwards', () => {
    for (const minute of HANDLE)
      expect(call(minute)).toMatchObject({ waitMs: 0, via: 'high-priority', treatedAs: 'high', phoneAfter: 'unstated' })
  })

  it('drops a call treated as ordinary after 1 min, except at the five places where a window is open', () => {
    const open = HANDLE.filter((minute) => ordinary(minute).waitMs === 0)
    for (const minute of HANDLE)
      expect(call(minute, true)).toMatchObject(
        open.includes(minute) ? { status: 'delivered', waitMs: 0 } : { status: 'expired', waitMs: 60_000, phoneAfter: null },
      )
    expect(time(call(90, true).waitMs)).toBe('1 min')
    // For the last five places there is no window left to wait for, only the morning.
    expect(HANDLE.filter((minute) => call(minute, true).status === 'expired' && ordinary(minute).via === 'phone-woke')).toHaveLength(5)
  })

  it('cannot start the call even then, by the rule for an app with no battery exemption', () => {
    const lowered = (batteryExempt: boolean) => ring.present('locked', 'call', { downgraded: true, batteryExempt })
    expect(lowered(false)).toMatchObject({ result: 'no-call', basis: 'documented', fault: 'start-refused' })
    // Pager has the exemption, and asleep nobody says what it changes: hence the second note.
    expect(ring.present('dozing', 'call', { downgraded: true }).result).toBe('unknown')
  })

  it('puts the handles and windows at these places on its clock', () => {
    const narrow = (minutes: number) => 44 + (minutes / 480) * 288
    const wide = (minutes: number) => 184 + (minutes / 480) * 648
    expect([narrow(90), wide(90), narrow(60) - narrow(0), wide(60) - wide(0)]).toEqual([98, 305.5, 36, 81])
    expect([5, 10].map((minutes) => (narrow(minutes) - narrow(0)).toFixed(1))).toEqual(['3.0', '6.0'])
  })
})

describe('figure 5, Beat the deadline', () => {
  const race = (over: Partial<Record<ring.StartupStep, number>> = {}, order: ring.StartupOrder = 'show-first') =>
    must(ring.budget({ ...ring.EXAMPLE_STEPS, ...over }, order))
  const LONGEST = ring.LONGEST_STEP_MS
  const SCALE = ring.RACE_SCALE_MS

  it('starts in time, 0.4 s in, with 4.6 s to spare', () => {
    expect(ring.EXAMPLE_STEPS).toEqual({ wake: 700, show: 400, ringtone: 900, voice: 4_200 })
    const start = race()
    expect(start).toMatchObject({ verdict: 'in-time', usedMs: 400, spareMs: 4_600, window: { startMs: 700, endMs: 5_700 } })
    expect([time(ring.WINDOW_MS), time(start.usedMs), time(start.spareMs), spoken(4_200)]).toEqual(['5 s', '0.4 s', '4.6 s', '4.2 seconds'])
    expect(start.steps.map(({ id, counts }) => [id, counts])).toEqual([['wake', false], ['show', true], ['ringtone', false], ['voice', false]])
    // The call is up at 1.1 s, and the voice goes on until 5.3 s.
    expect([start.steps[1]!.endMs, start.steps[3]!.endMs]).toEqual([1_100, 5_300])
  })

  it('misses by 0.5 s with the same lengths and the call shown last, while the voice connects', () => {
    const last = race({}, 'connect-first')
    expect(last).toMatchObject({ verdict: 'too-late', usedMs: 5_500, spareMs: -500, brokenBy: 'voice' })
    expect(last.steps.map(({ id }) => id)).toEqual(['wake', 'ringtone', 'voice', 'show'])
    // The window closes at 5.7 s, the voice is ready at 5.8 s, and the call would show at 6.2 s.
    expect([last.window.endMs, last.steps[2]!.endMs, last.steps[3]!.endMs]).toEqual([5_700, 5_800, 6_200])
  })

  it('has nothing to spare when the voice is cut to 3.7 s, as its end-to-end test says', () => {
    expect(race({ voice: 4_200 - 5 * 100 }, 'connect-first')).toMatchObject({ verdict: 'in-time', usedMs: 5_000, spareMs: 0 })
  })

  // Every length of the three steps after waking, by tenths of a second from 0 to 6 s, with waking at its default and all
  // four together at most 12 s. Both orders.
  it('keeps every promise of its captions for every length the reader can set', () => {
    const wrong = new Set<string>()
    const check = (holds: boolean, promise: string) => void (holds || wrong.add(promise))
    const broke = new Set<string | null>()
    const latest = { 'show-first': 0, 'connect-first': 0 }
    for (const show of range(0, LONGEST, 100))
      for (const ringtone of range(0, LONGEST, 100))
        for (const voice of range(0, Math.min(LONGEST, SCALE - 700 - show - ringtone), 100)) {
          const first = race({ show, ringtone, voice })
          const last = race({ show, ringtone, voice }, 'connect-first')
          check(first.usedMs === show && (first.verdict === 'in-time') === show <= 5_000, 'shown first, only showing the call counts')
          check(last.usedMs === show + ringtone + voice, 'shown last, every tenth comes out of the window')
          check(first.brokenBy === null || first.brokenBy === 'show', 'captionShowLate')
          for (const { verdict, spareMs, steps, usedMs } of [first, last]) {
            check((verdict === 'in-time') === spareMs >= 0 && spareMs === 5_000 - usedMs, 'five seconds')
            check(steps.every(({ endMs }) => endMs <= SCALE), 'the 12 s scale')
          }
          broke.add(last.brokenBy)
          latest['show-first'] = Math.min(latest['show-first'], first.spareMs)
          latest['connect-first'] = Math.min(latest['connect-first'], last.spareMs)
        }
    expect([...wrong]).toEqual([])
    expect(broke).toEqual(new Set([null, 'ringtone', 'voice', 'show']))
    expect(latest).toEqual({ 'show-first': -1_000, 'connect-first': -6_300 })
  })

  it('moves the window with the waking and changes nothing else', () => {
    for (const order of ['show-first', 'connect-first'] as const)
      for (const wake of range(0, LONGEST, 100)) {
        const { usedMs, spareMs, brokenBy } = race({}, order)
        expect(race({ wake }, order)).toMatchObject({ window: { startMs: wake, endMs: wake + 5_000 }, usedMs, spareMs, brokenBy })
      }
  })
})

describe('figure 6, Miss the call', () => {
  const REPLIES = ['ignore', 'decline', 'hang-up-early', 'hear-it', 'snooze'] as const
  type Reply = (typeof REPLIES)[number]
  interface State {
    first: Reply
    second: Reply
    cut: ring.HandoverId | null
    rules: Partial<ring.Controls>
    phone: ring.PhoneState
    lowered: boolean
    order: ring.StartupOrder
  }
  const DAY: ring.Controls = { list: 'none', minute: 630, ageMinutes: 2, callsToday: 1, threadRang: false, nightCalls: false }
  const START: State = { first: 'ignore', second: 'ignore', cut: null, rules: {}, phone: 'locked', lowered: false, order: 'show-first' }

  const play = (over: Partial<State> = {}) => {
    const state = { ...START, ...over }
    const decision = must(ring.decide(...ring.fromControls({ ...DAY, ...state.rules })))
    const shown = ring.present(state.phone, 'call', { downgraded: state.lowered })
    const fault = [state.cut && ring.CUTS[state.cut], must(ring.budget(ring.EXAMPLE_STEPS, state.order)).fault]
    const run = must(
      ring.run({ decision, phone: shown, first: { fault, response: state.first }, second: { fault, response: state.second } }),
    )
    return { state, decision, shown, ...run }
  }
  type Played = ReturnType<typeof play>
  const noticed = ({ attempts }: Played) => attempts.filter(({ ring: rang }) => rang?.noticed).length
  const recorded = ({ attempts }: Played) => attempts.map((attempt) => attempt.recorded)

  /** The moment of the second ring, when it falls in quiet hours and the first did not. */
  const nightClock = ({ attempts, decision }: Played) => {
    const at = decision.now + (attempts[1]?.startMs ?? 0)
    const quiet = (now: number) => ring.isQuiet(now, ring.DEFAULT_SETTINGS)
    return attempts[1] && quiet(at) && !quiet(decision.now) ? clock(ring.minuteOfDay(at)) : null
  }

  /** The verdict table of the plan, 6.7: first match. */
  function verdict(played: Played) {
    const { ending, refusedBy, attempts } = played
    const words = recorded(played)
    if (ending.kind === 'digest') return 'digest'
    if (refusedBy) return 'refused'
    if (ending.kind === 'unknown') return 'unknown'
    if (ending.kind === 'handled') return attempts.length === 1 ? 'handledFirst' : 'handledSecond'
    if (ending.kind === 'snoozed') return 'snoozed'
    if (words.at(-1) === 'no push') return 'noPush'
    if (words.at(-1) === 'declined') return 'declined'
    if (words.at(-1) === 'hung up') return 'hungUp'
    if (words.every((word) => word === 'missed')) return noticed(played) === 2 ? 'missedTwice' : noticed(played) === 0 ? 'unnoticed' : '?'
    return 'failed'
  }

  /** The caption table of the plan, 6.7: first match. */
  function caption(played: Played) {
    const { ending, refusedBy, attempts, state } = played
    if (ending.kind === 'digest') return 'digest'
    if (refusedBy) return 'refused'
    if (ending.kind === 'unknown') return 'unknown'
    const [first, second] = attempts.map(({ fault }) => fault)
    if (first === 'not-noticed') return state.phone === 'dnd' ? 'dnd' : 'hidden'
    if (first) return first
    if (nightClock(played)) return 'night'
    if (second === 'cannot-join') return 'cannotJoinSecond'
    return second === undefined ? `first.${state.first}` : `second.${state.second}`
  }

  it('starts with rings from 0:00 to 0:40 and 3:40 to 4:20, and then the message', () => {
    const start = play()
    expect(clock(ring.minuteOfDay(start.decision.now))).toBe('10:30')
    expect(start.attempts.map(({ ring: rang }) => rang)).toEqual([
      { startMs: 0, endMs: 40_000, noticed: true },
      { startMs: 220_000, endMs: 260_000, noticed: true },
    ])
    expect(start.ending).toEqual({ kind: 'message', atMs: 260_000, label: 'You haven’t heard this yet' })
    expect([time(260_000), spoken(260_000), noticed(start), verdict(start), caption(start)]).toEqual([
      '4 min 20 s',
      '4 minutes 20 seconds',
      2,
      'missedTwice',
      'second.ignore',
    ])
    // The relay is done up to the screen, and nobody picked up.
    expect(start.attempts.at(-1)!.handovers.map(({ status }) => status)).toEqual(['done', 'done', 'done', 'done', 'unanswered'])
  })

  it('does what its end-to-end test says: declining leaves one ring, and Do Not Disturb none', () => {
    const declined = play({ first: 'decline' })
    expect([verdict(declined), declined.attempts.length, noticed(declined)]).toEqual(['declined', 1, 1])
    const hidden = play({ first: 'decline', phone: 'dnd' })
    expect([verdict(hidden), noticed(hidden)]).toEqual(['unnoticed', 0])
  })

  it('ends like this for every pair of responses', () => {
    const end = (first: Reply, second: Reply) => {
      const played = play({ first, second })
      return [played.attempts.length, played.ending.kind, time(played.ending.atMs)]
    }
    expect(REPLIES.map((second) => end('ignore', second))).toEqual([
      [2, 'message', '4 min 20 s'],
      [2, 'message', '3 min 48 s'],
      [2, 'message', '3 min 48 s'],
      [2, 'handled', '3 min 48 s'],
      [2, 'snoozed', '33 min 48 s'],
    ])
    // After one attempt the 8 seconds are invented, so no figure prints them.
    for (const second of REPLIES)
      expect(REPLIES.slice(1).map((first) => end(first, second))).toEqual([
        [1, 'message', '8 s'],
        [1, 'message', '8 s'],
        [1, 'handled', '8 s'],
        [1, 'snoozed', '30 min 8 s'],
      ])
  })

  it('snoozes for 30 minutes from the answer', () => {
    for (const over of [{ first: 'snooze' }, { second: 'snooze' }] as const) {
      const { attempts, ending } = play(over)
      expect(time(ending.atMs - attempts.at(-1)!.endMs)).toBe('30 min')
    }
  })

  it('ends like this for every break, for somebody who answers both times', () => {
    const end = (over: Partial<State>) => {
      const played = play({ first: 'hear-it', second: 'hear-it', ...over })
      return [recorded(played).join(', '), noticed(played), time(played.ending.atMs)]
    }
    expect(PLACES.map((cut) => end({ cut }))).toEqual([
      ['no push', 0, '0 s'],
      ['missed, missed', 0, '7 min 40 s'],
      ['failed, failed', 0, '3 min'],
      ['missed, missed', 0, '4 min 20 s'],
      ['failed, failed', 2, '3 min 16 s'],
    ])
    expect(end({ order: 'connect-first' })).toEqual(['missed, missed', 0, '7 min 40 s'])
    expect(end({ phone: 'dnd' })).toEqual(['missed, missed', 0, '4 min 20 s'])
  })

  it('ends at 3 min 48 s too when the break is at the voice and one of the two rings is ignored', () => {
    const end = (first: Reply, second: Reply) => {
      const played = play({ cut: 'join', first, second })
      return [recorded(played).join(', '), time(played.ending.atMs)]
    }
    expect(end('hear-it', 'ignore')).toEqual(['failed, missed', '3 min 48 s'])
    expect(end('ignore', 'hear-it')).toEqual(['missed, failed', '3 min 48 s'])
    expect(end('hear-it', 'decline')).toEqual(['failed, declined', '3 min 16 s'])
  })

  it('breaks nothing at the voice for somebody who never answers', () => {
    for (const [first, second] of [['ignore', 'ignore'], ['ignore', 'decline'], ['decline', 'ignore']] as const)
      for (const { handovers } of play({ cut: 'join', first, second }).attempts) expect(handovers.at(-1)!.status).toBe('unanswered')
  })

  it('is not documented for a sleeping phone whose push was lowered, and rings on one whose push was not', () => {
    const unknown = play({ phone: 'dozing', lowered: true })
    expect([verdict(unknown), unknown.attempts.length, noticed(unknown)]).toEqual(['unknown', 1, 0])
    expect(play({ phone: 'dozing' }).shown).toMatchObject({ result: 'full-screen', basis: 'documented' })
  })

  it('changes nothing for a lowered push on a phone that is awake, and marks it as inferred', () => {
    for (const phone of ['locked', 'in-use', 'dnd', 'saver'] as const)
      for (const first of REPLIES) {
        const [kept, lowered] = [play({ phone, first }), play({ phone, first, lowered: true })]
        expect(lowered.attempts).toEqual(kept.attempts)
        expect(lowered.shown).toMatchObject({ result: kept.shown.result, basis: 'inferred' })
      }
    // So “the call still rings” is not true of Do Not Disturb, where it was silent before.
    expect(noticed(play({ phone: 'dnd', lowered: true }))).toBe(0)
  })

  it('makes no difference to Do Not Disturb what the owner chose', () => {
    const outcomes = REPLIES.flatMap((first) => REPLIES.map((second) => play({ phone: 'dnd', first, second })))
    expect(new Set(outcomes.map(({ attempts, ending }) => JSON.stringify([attempts, ending]))).size).toBe(1)
  })

  describe('with the day of the email', () => {
    /** The places of the time slider: 0 to 1438 in steps of 2, from noon. */
    const TIMES_OF_DAY = range(0, 1438, 2).map((value) => (720 + value) % 1440)

    it('has its default, 10:30, at 1350 on the slider and 22:58 at 658', () => {
      expect([TIMES_OF_DAY.length, clock(720 + 1350), clock(720 + 658), clock(720 + 1438)]).toEqual([720, '10:30', '22:58', '11:58'])
    })

    it('has a second ring in quiet hours at one time only: rung at 22:58, it rings again at 23:01', () => {
      const late = TIMES_OF_DAY.map((minute) => nightClock(play({ rules: { minute } }))).map((at, i) => [clock(TIMES_OF_DAY[i]!), at])
      expect(late.filter(([, at]) => at)).toEqual([['22:58', '23:01']])
      expect((play({ rules: { minute: 1378 } }).decision.now + 220_000 - ring.atMinute(0)) / MINUTE).toBeCloseTo(1381.67, 2)
    })

    it('sends a message at 08:00 or a digest at 18:00, on the 8-minute clock only from 07:52 and 17:52', () => {
      const near = (list: 'never' | 'none', kind: string) =>
        TIMES_OF_DAY.filter((minute) => {
          const { ending, attempts } = play({ rules: { list, minute } })
          return !attempts.length && ending.kind === kind && ending.atMs > 0 && ending.atMs <= 8 * MINUTE
        }).map(clock)
      expect(near('none', 'message')).toEqual(['07:52', '07:54', '07:56', '07:58'])
      expect(near('never', 'digest')).toEqual(['17:52', '17:54', '17:56', '17:58'])
    })
  })

  it('has a way to a message that never rang in every group of controls but “You”', () => {
    const silent: Partial<State>[] = [
      { rules: { ageMinutes: 31 } },
      { rules: { minute: 120 } },
      { phone: 'dnd' },
      { order: 'connect-first' },
    ]
    for (const over of silent) {
      const played = play(over)
      expect([played.ending.kind, noticed(played)]).toEqual(['message', 0])
    }
    for (const first of REPLIES) for (const second of REPLIES) expect(noticed(play({ first, second }))).toBeGreaterThan(0)
  })

  // Every combination of 5 phone states, a lowered push or not, 6 places for the break, the call shown first or last and
  // both responses, for each set of rules. Only the rules and the step lengths are samples: one set for each caption
  // they can cause, and the example lengths.
  describe('over all 3,000 combinations of phone, push, break, order and responses', () => {
    const PHONES = ['locked', 'in-use', 'dnd', 'saver', 'dozing'] as const
    const all = (rules: Partial<ring.Controls>) =>
      PHONES.flatMap((phone) =>
        [false, true].flatMap((lowered) =>
          [null, ...PLACES].flatMap((cut) =>
            (['show-first', 'connect-first'] as const).flatMap((order) =>
              REPLIES.flatMap((first) => REPLIES.map((second) => play({ rules, phone, lowered, cut, order, first, second }))),
            ),
          ),
        ),
      )
    const byDay = all({})

    it('has 19 different outcomes at 10:30', () => {
      expect(byDay).toHaveLength(3_000)
      expect(new Set(byDay.map(({ attempts, ending }) => JSON.stringify([attempts, ending]))).size).toBe(19)
    })

    it('waits 3 min between two tries, and ends on the 8-minute clock unless it is snoozed', () => {
      const after = new Set<string>()
      for (const { attempts, ending } of byDay) {
        if (attempts[1]) expect(attempts[1].startMs - attempts[0]!.endMs).toBe(180_000)
        if (ending.kind !== 'snoozed') expect(ending.atMs).toBeLessThanOrEqual(8 * MINUTE)
        if (attempts[1] && ending.kind === 'message') after.add(time(ending.atMs))
      }
      // Every value “Message after” can take.
      expect([...after].sort()).toEqual(['3 min', '3 min 16 s', '3 min 48 s', '4 min 20 s', '7 min 40 s'])
    })

    const RULE_SETS: Partial<ring.Controls>[] = [
      {},
      { minute: 1378 },
      { minute: 120 },
      { minute: 120, list: 'always', nightCalls: true },
      { list: 'never' },
      { ageMinutes: 31 },
      { threadRang: true },
      { callsToday: 5 },
    ]

    it('gives every one a verdict and a caption that agree', () => {
      const pairs: Record<string, Set<string>> = {}
      for (const played of RULE_SETS.flatMap(all)) (pairs[caption(played)] ??= new Set()).add(verdict(played))
      expect(Object.fromEntries(Object.entries(pairs).map(([id, verdicts]) => [id, [...verdicts].sort().join(' ')]))).toEqual({
        digest: 'digest',
        refused: 'refused',
        unknown: 'unknown',
        'send-failed': 'noPush',
        'phone-offline': 'unnoticed',
        'start-refused': 'failed',
        'window-missed': 'unnoticed',
        dnd: 'unnoticed',
        hidden: 'unnoticed',
        'cannot-join': 'declined failed',
        cannotJoinSecond: 'failed',
        night: 'declined failed handledSecond hungUp missedTwice snoozed',
        'first.decline': 'declined',
        'first.hang-up-early': 'hungUp',
        'first.hear-it': 'handledFirst',
        'first.snooze': 'snoozed',
        'second.ignore': 'missedTwice',
        'second.decline': 'declined',
        'second.hang-up-early': 'hungUp',
        'second.hear-it': 'handledSecond',
        'second.snooze': 'snoozed',
      })
    })

    it('has every caption say something true', () => {
      const lengths = ({ attempts }: Played) => attempts.map(({ startMs, endMs }) => time(endMs - startMs)).join(' and ')
      const missedFirst = (played: Played) => recorded(played)[0] === 'missed' && played.attempts[0]!.ring?.noticed === true
      const truth: Record<string, (played: Played) => boolean> = {
        digest: ({ attempts, decision }) => !attempts.length && clock(ring.minuteOfDay(decision.at)) === '18:00',
        refused: ({ attempts, ending, decision }) => !attempts.length && (decision.heldUntil === '08:00' || ending.atMs === 0),
        unknown: ({ state }) => state.lowered && state.phone === 'dozing',
        'send-failed': ({ attempts, ending }) => attempts.length === 1 && ending.atMs === 0,
        'phone-offline': (played) => lengths(played) === '2 min 20 s and 2 min 20 s',
        'start-refused': (played) => lengths(played) === '0 s and 0 s',
        'window-missed': (played) => lengths(played) === '2 min 20 s and 2 min 20 s',
        dnd: (played) => played.attempts.length === 2 && noticed(played) === 0,
        hidden: (played) => played.attempts.length === 2 && noticed(played) === 0,
        'cannot-join': ({ attempts }) => attempts.length === 2 && attempts[0]!.answeredMs !== null,
        cannotJoinSecond: ({ attempts }) => attempts.length === 2 && attempts[1]!.answeredMs !== null,
        night: (played) => nightClock(played) === '23:01',
        'second.ignore': ({ ending }) => ending.atMs === 260_000 && ending.label === 'You haven’t heard this yet',
      }
      const wrong = RULE_SETS.flatMap(all)
        .filter((played) => {
          const id = caption(played)
          const holds = truth[id] ?? (id.startsWith('second.') ? missedFirst : (one: Played) => one.attempts.length === 1)
          return !holds(played) || (id === 'second.ignore' && !missedFirst(played))
        })
        .map(caption)
      expect(new Set(wrong)).toEqual(new Set())
    })
  })
})
