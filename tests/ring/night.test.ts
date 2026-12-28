import { describe, expect, it } from 'vitest'
import { clock, duration } from '@/kit/format'
import * as ring from '@/lib/ring'
import { phoneRingFigure4 } from '@/strings/en'

const START: ring.NightInput = { ordinary: 90, call: 90, lowered: false, last: null }
const at = (change: Partial<ring.NightInput>) => ring.night({ ...START, ...change })
/** Every place of a handle. */
const PLACES = Array.from({ length: ring.NIGHT.lastSend / ring.NIGHT.step + 1 }, (_, i) => i * ring.NIGHT.step)
const WINDOWS = [
  { from: 60, to: 65 },
  { from: 185, to: 195 },
  { from: 435, to: 445 },
]

describe('the night of figure 4', () => {
  it('starts with an alert that waits from 01:30 to 03:05 and a call that rings at 01:30', () => {
    expect(at({})).toEqual({
      ordinary: { sent: 90, arrives: 185, waitMs: 95 * 60_000, windows: WINDOWS, ends: 'waits' },
      call: { sent: 90, arrives: 90, waitMs: 0, windows: WINDOWS.slice(0, 1), ends: 'rings' },
      caption: 'start',
    })
  })

  it('drops a call treated as ordinary unless a window is open, and then it can’t start', () => {
    expect(at({ lowered: true, last: 'lowered' })).toMatchObject({
      call: { arrives: null, waitMs: 60_000, windows: WINDOWS, ends: 'dropped' },
      caption: 'dropped',
    })
    expect(at({ lowered: true, call: 186, last: 'call' })).toMatchObject({
      call: { arrives: 186, waitMs: 0, windows: WINDOWS.slice(0, 2), ends: 'no-right' },
      caption: 'no-right',
    })
  })

  it('says of every place of both handles only what is true there', () => {
    for (const minute of PLACES) {
      const { ordinary, caption } = at({ ordinary: minute, last: 'ordinary' })
      const { arrives } = ordinary
      const open = WINDOWS.some(({ from, to }) => from <= minute && minute < to)
      expect(caption, clock(minute)).toBe(open ? 'open' : arrives === ring.NIGHT.wakes ? 'morning' : 'window')
      expect(ordinary.ends).toBe(open ? 'through' : 'waits')
      if (caption === 'window') expect(WINDOWS.map(({ from }) => from)).toContain(arrives)

      // At any time of night an urgent call rings, whichever of the two the reader changed last.
      for (const last of ['call', 'lowered'] as const) {
        expect(at({ call: minute, last })).toMatchObject({ call: { ends: 'rings', arrives: minute, waitMs: 0 }, caption: 'call' })
        const lowered = at({ call: minute, lowered: true, last })
        expect(lowered.caption).toBe(open ? 'no-right' : 'dropped')
        expect(lowered.call.ends).toBe(lowered.caption)
        // “Dropped after 1 min”, and “worthless after a minute” in the caption.
        if (!open) expect(lowered.call.waitMs).toBe(ring.TIMES.pushLifetimeMs)
      }
    }
  })

  it('knows its longest wait, whose room the readout keeps', () => {
    expect(Math.max(...PLACES.map((minute) => at({ ordinary: minute }).ordinary.waitMs))).toBe(ring.NIGHT.longestWaitMs)
  })

  it('refuses a time that no handle can give', () => {
    expect(() => at({ call: -6 })).toThrow(RangeError)
  })

  it('has the times its words write out', () => {
    const { ordinary, call } = at({})
    const { caption, description, note } = phoneRingFigure4
    const { windows } = ordinary
    expect(caption.start()).toContain(`sent at ${clock(ordinary.sent)}`)
    expect(caption.start()).toContain(`at ${clock(ordinary.arrives!)}.`)
    expect(call.sent).toBe(ordinary.sent)
    expect([caption.morning(), note(17)].every((words) => words.includes(clock(ring.NIGHT.wakes)))).toBe(true)
    const said = description({ sent: '', arrives: '', wait: null }, { sent: '', ends: 'dropped' })
    expect(said).toContain(`${windows.map(({ from }) => clock(from)).slice(0, -1).join(', ')} and ${clock(windows.at(-1)!.from)}`)
    expect(said).toContain(`from 00:00 to ${clock(ring.NIGHT.wakes)}`)
    expect(said).toContain('drop it after a minute')
    expect(duration(ring.TIMES.pushLifetimeMs)).toBe('1\u00a0min')
  })
})
