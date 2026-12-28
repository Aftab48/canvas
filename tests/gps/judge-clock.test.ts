import { describe, expect, it } from 'vitest'
import { LAST, reduce, START, STEPS } from '@/content/phone-location/figures/clock-state'
import * as gps from '@/lib/gps'

const phone = { x: 20, y: -30 }
const satellites = [
  { x: 0, y: -1000 },
  { x: 866, y: 500 },
  { x: -866, y: 500 },
] as const
/** What a phone measures whose clock is this many billionths of a second fast. */
const puzzle = (fast: number): gps.ClockPuzzle => {
  const measured = (i: 0 | 1 | 2) => gps.measuredRange(satellites[i], phone, { clockError: fast * gps.NANOSECOND })
  return { satellites, phone, ranges: [measured(0), measured(1), measured(2)] }
}

describe('a clock correction', () => {
  it('leaves every circle past the phone, on it or short of it by the time that is still wrong', () => {
    for (const fast of [300, -200])
      for (const off of [-400, -200, 0, 300, 900]) {
        const { miss, radii, state } = gps.readClock(puzzle(fast), off)
        expect(miss).toBeCloseTo((fast - off) * 0.299792458, 6)
        radii.forEach((radius, i) => expect(radius - gps.distance(satellites[i]!, phone)).toBeCloseTo(miss, 6))
        expect(state).toBe(off < fast ? 'too-big' : off > fast ? 'too-small' : 'meet')
      }
  })
})

describe('the steps of a solver that show', () => {
  it('are the start and every step of a metre or more, also when there is no answer', () => {
    const fix = gps.solve(satellites, puzzle(300).ranges, { start: { x: -500, y: 400, bias: 0 } })
    const steps = gps.stepsInSight(fix)
    expect(steps[0]).toBe(fix.iterations[0])
    expect(steps.length).toBeGreaterThan(2)
    expect(steps.length).toBeLessThan(fix.iterations.length)
    expect(steps.slice(1).every(({ moved }) => moved >= 1)).toBe(true)
    expect(gps.stepsInSight(gps.solve(satellites, [null, null, null]))).toEqual([])
  })
})

describe('the caption of figure 5', () => {
  const caption = (fast: number, off: number, step: number | null = null) => gps.clockCaption(gps.readClock(puzzle(fast), off), off, step, 4)

  it('speaks of the circles while the reader has the slider', () => {
    expect([0, 100, 300, 500].map((off) => caption(300, off))).toEqual(['start', 'too-big', 'meet', 'too-small'])
  })

  it('speaks of the step while the phone solves, whatever the circles do', () => {
    expect([0, 1, 2, 3, 4].map((step) => caption(300, 100, step))).toEqual(['guess', 'first-try', 'next-try', 'next-try', 'solved'])
  })
})

describe('the state of figure 5', () => {
  const solving = reduce(reduce(START, { type: 'slide', to: 700 }), { type: 'solve' })

  it('starts solving from the uncorrected clock, wherever the slider stood', () => {
    expect(solving).toEqual({ correction: 0, step: 0, running: true, solves: 1 })
  })

  it('takes the correction of each step, and keeps it when the run is cut short', () => {
    const first = reduce(solving, { type: 'step', to: 1 })
    expect(first).toEqual({ ...solving, correction: STEPS[1]!.correction, step: 1 })
    expect(reduce(first, { type: 'stop' })).toEqual({ ...first, running: false })
  })

  it('gives the slider back to the reader, and comes back from Reset as the very same state', () => {
    const solved = reduce(solving, { type: 'step', to: LAST })
    expect(reduce(solved, { type: 'slide', to: 520 })).toMatchObject({ correction: 520, step: null, running: false })
    expect(reduce(solved, { type: 'reset' })).toBe(START)
  })
})
