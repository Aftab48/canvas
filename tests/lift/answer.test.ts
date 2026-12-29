import { describe, expect, it } from 'vitest'
import * as lift from '@/lib/lift'

const START: lift.Start[] = [{ floor: 9 }, { floor: 7, riders: [6] }, { floor: 3, riders: [5, 8] }, { floor: 0, riders: [2, 6] }]
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
/** Every lift that the panel can make: ten floors, and at most four pressed, all on one side. */
const STATES = range(0, 9).flatMap((floor): lift.Start[] =>
  range(0, 1023)
    .map((bits) => range(0, 9).filter((each) => (bits >> each) & 1))
    .filter((riders) => riders.length <= 4 && (riders.every((each) => each > floor) || riders.every((each) => each < floor)))
    .map((riders) => ({ floor, riders })),
)

describe('lifts that are asked when they would come', () => {
  it('has the times and the stops of the figure at rest', () => {
    const { lifts, last } = lift.ask(START)
    expect(lifts.map(({ seconds }) => seconds)).toEqual([15, 22, 45, 43])
    expect(lifts.map(({ stops }) => stops)).toEqual([
      [],
      [{ floor: 6, start: 5, end: 13 }],
      [{ floor: 5, start: 7, end: 15 }, { floor: 8, start: 24, end: 32 }],
      [{ floor: 2, start: 7, end: 15 }, { floor: 6, start: 26, end: 34 }],
    ])
    expect(last).toBe(45)
  })

  it('has every lift stand open on your floor in its second, and stop before that only where the forecast said', () => {
    expect(STATES).toHaveLength(1264)
    for (const state of STATES) {
      const { answers, lifts } = lift.ask([state])
      const { run, seconds, stops } = lifts[0]!
      expect(lift.look(run, seconds).lifts[0]).toMatchObject({ floor: lift.WAIT_ON, doors: 1 })
      expect(stops.map(({ floor }) => floor)).toEqual(answers[0]!.stops)
      for (const { floor, start, end } of stops) {
        expect(lift.look(run, start + 2).lifts[0]).toMatchObject({ floor, doors: 1 })
        expect(lift.look(run, end).lifts[0]).toMatchObject({ floor, doors: 0 })
        expect(lift.look(run, end - 0.1).lifts[0]!.doors).toBeGreaterThan(0)
      }
    }
  })

  it('picks the caption, and says what the drawing marks', () => {
    const three = lift.ask(START.slice(0, 3))
    expect([lift.sayAnswer(false, true, three), lift.sayAnswer(false, false, three), lift.sayAnswer(true, true, three)]).toEqual(['start', 'unsent', 'loses'])
    expect(lift.sayAnswer(true, false, lift.ask([{ floor: 4 }, { floor: 9 }]))).toBe('closest')
    expect([0, 1, 2].map((each) => lift.markAnswer(three, each, 2))).toEqual(['soonest', null, 'beaten'])
    expect([0, 1, 2].map((each) => lift.markAnswer(three, each, null))).toEqual(['soonest', null, null])
    // Two that come in the same second are both the soonest, whichever was guessed.
    const equal = lift.ask([{ floor: 6 }, { floor: 2 }])
    expect([0, 1].map((each) => lift.markAnswer(equal, each, 1))).toEqual(['soonest', 'soonest'])
  })
})
