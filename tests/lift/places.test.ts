import { describe, expect, it } from 'vitest'
import * as lift from '@/lib/lift'

const { look, outBefore, queueOf, seatsOf, simulate } = lift

/** 60 people in five minutes and three lifts, under two buttons and under one's own floor. */
const busy = (['collective', 'grouped'] as const).map((rule) =>
  simulate({ top: 10 }, [{ floor: 0 }, { floor: 0 }, { floor: 0 }], rule, lift.crowd({ top: 10, when: 'lunch', perMinute: 12, minutes: 5, seed: 7 })),
)
const press = simulate({ top: 8 }, [{ floor: 8, riders: [0] }], 'nearest', [{ at: 0, from: 3, to: 7 }])

describe('seatsOf', () => {
  it('gives whoever is inside already the first place, and the next one in the second', () => {
    expect(seatsOf(press)).toEqual([1, 0])
  })

  it('uses a place again once it is free, and never puts two people on one', () => {
    for (const run of busy) {
      const seats = seatsOf(run)
      expect(Math.max(...seats)).toBeLessThan(lift.FULL)
      for (const a of run.people)
        for (const b of run.people)
          if (a.id < b.id && a.lift === b.lift && seats[a.id] === seats[b.id])
            expect(a.steppedOut < b.steppedIn || b.steppedOut < a.steppedIn).toBe(true)
    }
  })
})

describe('queueOf', () => {
  it('moves the second up as the first walks in', () => {
    const run = simulate({ top: 4 }, [{ floor: 0 }], 'collective', [{ at: 0, from: 1, to: 4 }, { at: 1, from: 1, to: 3 }])
    const { steppedIn } = run.people[0]!
    expect([0, 0.25, 1].map((part) => queueOf(run, look(run, steppedIn + part)))).toEqual([[0, 1], [0, 0.75], [, 0]])
  })

  it('never sends anybody back, and keeps a whole place between two who stand still', () => {
    for (const run of busy) {
      let before: number[] = []
      for (let time = 0; time <= run.end; time += 0.1) {
        const sight = look(run, time)
        const places = queueOf(run, sight)
        places.forEach((place, id) => {
          if (before[id] !== undefined) expect(place).toBeLessThanOrEqual(before[id] + 1e-9)
        })
        if (sight.people.every(({ through }) => through === 0 || through === 1))
          for (const place of places) if (place !== undefined) expect(place).toBe(Math.round(place))
        before = places
      }
    }
  })
})

it('outBefore counts who got out first on the same floor', () => {
  const down = simulate({ top: 8 }, [{ floor: 8, riders: [0] }], 'collective', [{ at: 0, from: 3, to: 0 }])
  expect(outBefore(down)).toEqual([1, 0])
  expect(outBefore(press)).toEqual([0, 0])
})

it('nextTime goes on to the next moment, and round again after the last', () => {
  const times = [12, 21, 38, 57]
  expect([0, 11.9, 12, 40, 57, 58].map((now) => lift.nextTime(times, now))).toEqual([12, 12, 21, 57, 12, 12])
})
