import { describe, expect, it } from 'vitest'
import * as ring from '@/lib/ring'

const MINUTE = 60_000
const at = (hours: number, minutes = 0) => (hours * 60 + minutes) * MINUTE
const asleep = { dozesFromMs: 0 }
const day = { untilMs: at(24) }

const send = (alert: ring.Push, phone: ring.SleepingPhone = asleep, timeline = day) => {
  const result = ring.deliver(alert, phone, timeline)
  if (!result.ok) throw new Error(result.problem)
  return result
}

describe('maintenance windows', () => {
  it("has Android 17's default values", () => {
    // config_device_idle.xml, android17-release.
    expect(ring.DOZE_DEFAULTS).toEqual({
      firstSleepMs: 3_600_000,
      sleepFactor: 2,
      longestSleepMs: 21_600_000,
      firstWindowMs: 300_000,
      windowFactor: 2,
      longestWindowMs: 600_000,
    })
  })

  it('opens at 1:00, 3:05, 7:15, 13:25 and then every 6 hours 10', () => {
    expect(ring.dozeWindows(0, at(24)).map(({ startMs, endMs }) => [startMs, endMs])).toEqual([
      [at(1), at(1, 5)],
      [at(3, 5), at(3, 15)],
      [at(7, 15), at(7, 25)],
      [at(13, 25), at(13, 35)],
      [at(19, 35), at(19, 45)],
    ])
  })

  it('counts from when the phone fell asleep, and joins sleeps to windows', () => {
    const windows = ring.dozeWindows(at(2), at(12))
    expect(windows.map(({ startMs }) => startMs)).toEqual([at(3), at(5, 5), at(9, 15)])
    expect(windows.map(({ sleepStartMs }) => sleepStartMs)).toEqual([at(2), at(3, 5), at(5, 15)])
  })

  it('leaves out a window that opens as the drawing ends, and survives any end', () => {
    expect(ring.dozeWindows(0, at(1))).toEqual([])
    expect(ring.dozeWindows(0, at(1) + 1)).toHaveLength(1)
    expect(ring.dozeWindows(0, NaN)).toEqual([])
    expect(ring.dozeWindows(0, Infinity).length).toBeLessThan(250)
  })
})

describe('a normal alert to a dozing phone', () => {
  const ordinary = (sentMs: number) => ({ ...ring.PUSHES.ordinary, sentMs })

  it.each([
    // The two examples in the notes, with sleep starting at midnight.
    ['sent at 0:10', at(0, 10), at(1), 0],
    ['sent at 3:30', at(3, 30), at(7, 15), 2],
    // The edges of a window: open at its start, shut at its end.
    ['sent as a window opens', at(1), at(1), 0],
    ['sent inside a window', at(1, 4), at(1, 4), 0],
    ['sent as a window closes', at(1, 5), at(3, 5), 1],
  ])('%s', (_, sentMs, atMs, window) => {
    expect(send(ordinary(sentMs))).toMatchObject({ status: 'delivered', atMs, window, via: 'maintenance-window', waitMs: atMs - sentMs })
  })

  it('waits on the push network, and leaves the phone dozing', () => {
    expect(send(ordinary(at(0, 10)))).toMatchObject({ heldBy: 'push-network', phoneAfter: 'dozing', treatedAs: 'normal' })
  })

  it('arrives as soon as the phone wakes', () => {
    const woken = send(ordinary(at(0, 10)), { dozesFromMs: 0, wakesMs: at(0, 40) })
    expect(woken).toMatchObject({ status: 'delivered', atMs: at(0, 40), via: 'phone-woke', window: null, phoneAfter: 'awake', windows: [] })
  })

  it('arrives at once before and after the sleep', () => {
    const phone = { dozesFromMs: at(1), wakesMs: at(5) }
    for (const sentMs of [at(0, 59), at(5)])
      expect(send(ordinary(sentMs), phone)).toMatchObject({ atMs: sentMs, waitMs: 0, via: 'awake', heldBy: null, phoneAfter: 'awake' })
    expect(send(ordinary(at(1)), phone).via).toBe('maintenance-window')
  })

  it('is still waiting if the drawing ends first', () => {
    expect(send(ordinary(at(0, 10)), asleep, { untilMs: at(0, 30) })).toMatchObject({ status: 'waiting', atMs: at(1) })
    expect(send(ordinary(at(0, 10)), asleep, { untilMs: at(1) }).status).toBe('delivered')
  })

  it('only names a window that is on the drawing', () => {
    const until = (untilMs: number) => {
      const { status, window, windows, phoneAfter } = send(ordinary(at(0, 10)), asleep, { untilMs })
      return [status, window, windows.map(({ startMs, endMs }) => [startMs, endMs]), phoneAfter]
    }
    expect(until(at(1) - 1)).toEqual(['waiting', null, [], null])
    expect(until(at(1))).toEqual(['delivered', 0, [[at(1), at(1)]], 'dozing'])
    // The window is still open when the drawing ends, so its bar is cut short.
    expect(until(at(1, 2))).toEqual(['delivered', 0, [[at(1), at(1, 2)]], 'dozing'])
  })

  it('says while waiting whether it will be delivered or dropped', () => {
    const early = { untilMs: at(0, 20) }
    expect(send(ordinary(at(0, 10)), asleep, early)).toMatchObject({ status: 'waiting', via: 'maintenance-window', atMs: at(1) })
    const doomed = send({ priority: 'normal', sentMs: at(0, 10), lifetimeMs: 15 * MINUTE }, asleep, early)
    expect(doomed).toMatchObject({ status: 'waiting', via: null, atMs: at(0, 25) })
  })

  it('is dropped, never late, when its lifetime runs out', () => {
    const short = (lifetimeMs: number) => send({ priority: 'normal', sentMs: at(0, 10), lifetimeMs })
    expect(short(50 * MINUTE)).toMatchObject({ status: 'delivered', atMs: at(1) })
    expect(short(50 * MINUTE - 1)).toMatchObject({ status: 'expired', atMs: at(1) - 1, via: null, window: null, phoneAfter: null })
    expect(short(0)).toMatchObject({ status: 'expired', waitMs: 0 })
  })
})

describe('a high-priority alert to a dozing phone', () => {
  const call = { ...ring.PUSHES.call, sentMs: at(0, 10) }

  it('goes through at once', () => {
    expect(send(call)).toMatchObject({ status: 'delivered', atMs: at(0, 10), waitMs: 0, via: 'high-priority', heldBy: null })
  })

  it('leaves the phone dozing for a plain notification, and unstated for a call that lights the screen', () => {
    expect(send({ ...call, shows: 'notification' }).phoneAfter).toBe('dozing')
    expect(send(call).phoneAfter).toBe('unstated')
  })

  it('waits like any other once downgraded, so a Pager call expires after a minute', () => {
    expect(send({ ...call, downgraded: true })).toMatchObject({ status: 'expired', atMs: at(0, 11), treatedAs: 'normal' })
    expect(send({ priority: 'high', sentMs: at(0, 10), downgraded: true })).toMatchObject({ status: 'delivered', atMs: at(1) })
  })
})

it('keeps the lifetimes from the notes', () => {
  expect(ring.LONGEST_LIFETIME_MS).toBe(2_419_200_000)
  expect(ring.PUSHES.call.lifetimeMs).toBe(60_000)
})

it('stops the drawn windows when the phone wakes', () => {
  const { windows } = send({ priority: 'normal', sentMs: 0 }, { dozesFromMs: 0, wakesMs: at(3, 10) })
  expect(windows.map(({ endMs }) => endMs)).toEqual([at(1, 5), at(3, 10)])
})

describe('bad input', () => {
  it.each([
    ['a time that is no number', { sentMs: NaN }, asleep, day],
    ['a negative time', { sentMs: -1 }, asleep, day],
    ['a time past four weeks', { sentMs: ring.LONGEST_LIFETIME_MS + 1 }, asleep, day],
    ['a lifetime past four weeks', { sentMs: 0, lifetimeMs: Infinity }, asleep, day],
    ['waking before sleeping', { sentMs: 0 }, { dozesFromMs: 2, wakesMs: 1 }, day],
    ['an endless drawing', { sentMs: 0 }, asleep, { untilMs: Infinity }],
  ])('%s', (_, alert, phone, timeline) => {
    expect(ring.deliver({ priority: 'normal', ...alert }, phone, timeline)).toEqual({ ok: false, problem: 'bad-time' })
  })
})
