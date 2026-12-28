import { describe, expect, it } from 'vitest'
import * as ring from '@/lib/ring'
import { phoneRingFigure6 as words } from '@/strings/en'

const START: ring.Choices = {
  first: 'ignore',
  second: 'ignore',
  cut: null,
  rules: { list: 'none', minute: 630, ageMinutes: 2, callsToday: 1, threadRang: false },
  phone: 'locked',
  lowered: false,
  lengths: ring.EXAMPLE_STEPS,
  order: 'show-first',
}
const play = (change: Partial<ring.Choices> = {}) => ring.playOut({ ...START, ...change })!
const rule = (change: Partial<ring.Controls>) => play({ rules: { ...START.rules, ...change } })

describe('playOut', () => {
  it('leaves the voice waiting when nobody answers, and reaches it when somebody does', () => {
    expect(play().stops).toEqual(['reached', 'reached', 'reached', 'reached', 'reached', 'waiting'])
    expect(play({ second: 'hear-it' }).stops).toEqual(Array(6).fill('reached'))
  })

  it('never reaches the stops past a break, nor any of them after a refusal', () => {
    expect(play({ cut: 'deliver' }).stops).toEqual(['reached', 'reached', 'never', 'never', 'never', 'never'])
    expect(rule({ minute: 120 }).stops).toEqual(Array(6).fill('never'))
    // The break at the voice cuts nothing for somebody who never picks up.
    expect(play({ cut: 'join' }).stops.at(-1)).toBe('waiting')
    expect(play({ cut: 'join', first: 'hear-it' }).stops.at(-1)).toBe('waiting')
    expect(play({ cut: 'join', first: 'hear-it', second: 'hear-it' }).stops.at(-1)).toBe('never')
  })

  it('counts the rings that could be noticed, and gives no count where no page says', () => {
    expect([play(), play({ first: 'decline' }), play({ phone: 'dnd' }), rule({ ageMinutes: 31 })].map(({ rings }) => rings)).toEqual([2, 1, 0, 0])
    expect(play({ phone: 'dozing', lowered: true })).toMatchObject({ rings: null, landing: null, when: { is: 'unknown' } })
  })

  it('tells a call that never rang from one that rang where nobody could know', () => {
    for (const cut of ['send', 'deliver', 'start'] as const) expect(play({ cut }).verdict).toBe('neverRang')
    expect(play({ order: 'connect-first' }).verdict).toBe('neverRang')
    for (const hidden of [{ cut: 'show' }, { phone: 'dnd' }] as const) expect(play(hidden).verdict).toBe('unnoticed')
    expect(play({ cut: 'join', first: 'hear-it' }).verdict).toBe('failed')
  })

  it('says when, without printing the invented 8 seconds of a single try', () => {
    expect(play().when).toEqual({ is: 'after', ms: 260_000 })
    expect(play({ first: 'decline' }).when).toEqual({ is: 'now' })
    expect(play({ cut: 'send' }).when).toEqual({ is: 'now' })
    expect(play({ first: 'snooze' }).when).toEqual({ is: 'in', ms: 1_800_000 })
    expect(play({ second: 'snooze' }).when).toEqual({ is: 'in', ms: 1_800_000 })
    expect(rule({ ageMinutes: 31 }).when).toEqual({ is: 'now' })
    expect(rule({ minute: 120 }).when).toEqual({ is: 'at', minute: 480 })
    expect(rule({ list: 'never' }).when).toEqual({ is: 'at', minute: 1080 })
  })

  it('shows on the screen what figure 1 shows for the same phone', () => {
    for (const phone of ['locked', 'in-use', 'dnd', 'saver', 'dozing'] as const)
      expect(play({ phone }).landing).toBe(ring.landed(ring.present(phone, 'call'))!.landing)
  })

  it('has no answer for a time or a length that no control can give', () => {
    expect(ring.playOut({ ...START, rules: { ...START.rules, minute: NaN } })).toBeNull()
    expect(ring.playOut({ ...START, lengths: { ...START.lengths, show: -1 } })).toBeNull()
  })

  it('misses both rings or neither, whatever was cut, so that two misses have one verdict', () => {
    for (const cut of [null, ...ring.HANDOVERS.map(({ id }) => id)])
      for (const phone of ['locked', 'dnd'] as const)
        for (const order of ['show-first', 'connect-first'] as const) {
          const { attempts, rings } = play({ cut, phone, order })
          if (attempts.length === 2 && attempts.every(({ recorded }) => recorded === 'missed')) expect([0, 2]).toContain(rings)
        }
  })
})

it('refuses for no rule that figure 6 has no words for', () => {
  const [ages, counts] = [[0, 30, 31, 60], [0, 1, 4, 5]]
  const refused = new Set<string | null>()
  for (let minute = 0; minute < 1440; minute += 2)
    for (const list of ['always', 'never', 'none'] as const)
      for (const nightCalls of [false, true])
        for (const ageMinutes of ages)
          for (const callsToday of counts)
            for (const threadRang of callsToday ? [false, true] : [false]) {
              const played = rule({ minute, list, nightCalls, ageMinutes, callsToday, threadRang })
              if (played.ending.kind !== 'digest') refused.add(played.refusedBy)
            }
  expect([...refused].filter(Boolean).sort()).toEqual(Object.keys(words.because).sort())
})
