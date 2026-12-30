import { describe, expect, it } from 'vitest'
import * as lift from '@/lib/lift'

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const SETS = range(0, 511).map((bits) => range(1, 9).filter((floor) => (bits >> (floor - 1)) & 1))
const SPEEDS = range(4, 12).map((quarters) => quarters / 4)
const EVERY = SETS.flatMap((stops) => SPEEDS.map((speed) => lift.ride(stops, speed)))

describe('a trip that can be drawn', () => {
  it('ends in the second that it prints, with the doors fully open and you still inside', () => {
    for (const { last, seconds, run, track } of EVERY) {
      expect(Math.floor(last)).toBe(seconds)
      expect(last).toBeGreaterThanOrEqual(track.at(-1)!.end - 1e-6)
      const { lifts, people } = lift.look(run, last)
      expect(lifts[0]).toMatchObject({ floor: 10, doors: expect.closeTo(1, 5) })
      expect(people).toEqual([{ stage: 'leaving', through: 1 }])
    }
    expect(Math.max(...EVERY.map(({ last }) => last))).toBeLessThan(130)
  })

  it('has its doors open at each moment, on the floor that the moment names', () => {
    for (const { moments, run, stops } of EVERY) {
      expect(moments.map(({ floor }) => floor)).toEqual([...stops, 10])
      for (const { at, floor } of moments) expect(lift.look(run, at).lifts[0]).toMatchObject({ floor, doors: expect.closeTo(1, 5) })
    }
    expect(lift.ride([8, 2, 6, 4]).moments.map(({ at, floor }) => [at, floor])).toEqual([[9, 2], [24, 4], [39, 6], [54, 8], [69, 10]])
    expect(lift.ride([2, 4]).moments.at(-1)).toMatchObject({ out: [0] })
  })

  it('climbs through the same heights whatever its stops, and never back in time', () => {
    for (const each of EVERY.filter((_, i) => i % 7 === 0)) {
      const times = lift.climb(each)
      expect(times).toHaveLength(lift.CLIMB.length)
      times.forEach((time, i) => {
        if (i) expect(time).toBeGreaterThanOrEqual(times[i - 1]!)
        expect(lift.placeAt(each.run.lifts[0]!.track, 0, time).floor).toBeCloseTo(lift.CLIMB[i]!, 3)
      })
      // At a stop the two times of its floor are the whole of the doors apart.
      for (const stop of each.stops) {
        const at = lift.CLIMB.indexOf(stop)
        expect(times[at + 1]! - times[at]!).toBeCloseTo(8)
      }
    }
  })
})
