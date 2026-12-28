import { describe, expect, it } from 'vitest'
import * as blood from '@/lib/blood'
import type { BloodRequest, Simulation } from '@/lib/blood'
import { donor, NOW } from './helpers'

const donors = blood.makeDonors()
const [city, , , farTown] = blood.MAP.places
const SEEDS = Array.from({ length: 40 }, (_, i) => i)
const request = (change: Partial<BloodRequest> = {}): BloodRequest => ({
  group: 'O-',
  hospital: city!,
  radiusKm: 35,
  units: 2,
  urgency: 'high',
  ...change,
})
const run = (rate: number, seed = 1, change: Partial<BloodRequest> = {}) =>
  blood.simulate(request(change), donors, { ...blood.CLOCK, assumedResponseRate: rate, seed })

/** Every combination the reader can reach, more or less. */
function everyRun(check: (result: Simulation, seed: number, change: Partial<BloodRequest>) => void, rate: number) {
  for (const seed of SEEDS)
    for (const group of ['O-', 'O+', 'AB-'] as const)
      for (const hospital of [city!, farTown!]) {
        const change = { group, hospital }
        check(run(rate, seed, change), seed, change)
      }
}

describe('simulate', () => {
  it('gives the same run for the same seed, and another for another', () => {
    expect(run(0.3, 5)).toEqual(run(0.3, 5))
    expect(new Set(SEEDS.map((seed) => run(0.3, seed, { group: 'O+' }).endMinute)).size).toBeGreaterThan(20)
  })

  it('never confirms anybody at a rate of 0, and tries every circle', () => {
    everyRun((result, _, change) => {
      expect(result.confirmed).toBeNull()
      expect(result.funnel).toMatchObject({ sayYes: 0, confirmed: 0 })
      const search = blood.escalate(request(change), donors, blood.CLOCK)
      expect(result.steps.map((step) => step.radiusKm)).toEqual([35, 70, 100])
      expect(result.endMinute).toBe(search.endMinute)
    }, 0)
  })

  it('confirms the quickest donor of the first circle at a rate of 1, unless a wider one is quicker', () => {
    everyRun((result) => {
      const replies = result.steps.flatMap((step) => step.alerted.map((one) => one.yesMinute!))
      const first = result.steps.find((step) => step.alerted.length > 0)!
      expect(result.confirmed!.yesMinute).toBe(Math.min(...replies))
      expect(result.endMinute).toBeLessThanOrEqual(Math.min(...first.alerted.map((one) => one.yesMinute!)))
      expect(result.funnel.sayYes).toBe(result.funnel.alerted)
    }, 1)
  })

  it('stays in a well-filled first circle at a rate of 1, because production waits the whole hour there', () => {
    for (const seed of SEEDS) {
      const result = run(1, seed, { group: 'O+' })
      expect(result.steps).toHaveLength(1)
      expect(result.confirmed!.step).toBe(0)
    }
  })

  it('never makes the first yes later when the rate goes up', () => {
    for (const seed of SEEDS)
      for (const group of ['O-', 'O+'] as const) {
        const rates = [0.05, 0.1, 0.2, 0.4, 0.8, 1]
        const minutes = rates.map((rate) => run(rate, seed, { group }).confirmed?.yesMinute ?? Infinity)
        expect(minutes).toEqual([...minutes].sort((a, b) => b - a))
      }
  })

  it('keeps the people who said yes when the rate goes up', () => {
    const yes = (rate: number) =>
      run(rate, 3, { group: 'O+' }).steps[0]!.alerted.filter((one) => one.yesMinute !== null).map((one) => one.donor.id)
    expect(yes(0.8)).toEqual(expect.arrayContaining(yes(0.3)))
  })

  it('stops widening at the first yes, alerts nobody twice and loses people at every stage', () => {
    everyRun((result) => {
      const asked = result.steps.flatMap((step) => step.alerted)
      expect(new Set(asked.map((one) => one.donor.id)).size).toBe(asked.length)
      for (const step of result.steps) {
        expect(step.minute === 0 || step.minute < result.endMinute).toBe(true)
        for (const one of step.alerted)
          if (one.yesMinute !== null) {
            expect(one.yesMinute).toBeGreaterThanOrEqual(step.minute + 0.5)
            expect(one.yesMinute).toBeLessThanOrEqual(step.minute + 60)
            expect(one.yesMinute).toBeGreaterThanOrEqual(result.endMinute)
          }
      }
      const people = Object.values(result.funnel)
      expect(people).toEqual([...people].sort((a, b) => b - a))
      expect(result.funnel.confirmed).toBe(result.confirmed ? 1 : 0)
      if (result.confirmed) {
        const { donor: first, step, yesMinute } = result.confirmed
        expect(result.steps[step]!.alerted.map((one) => one.donor.id)).toContain(first.id)
        expect(yesMinute).toBe(result.endMinute)
      }
    }, 0.2)
  })

  it('lets a slow yes from an early circle arrive after the search has widened', () => {
    const late = SEEDS.map((seed) => run(0.3, seed, { hospital: farTown! })).find(
      (result) => result.confirmed && result.confirmed.step < result.steps.length - 1,
    )
    expect(late).toBeDefined()
  })

  it('draws replies with the assumed rate, median and limits', () => {
    // 10,000 donors alerted alone: one per run, so that nothing but the draw decides.
    const alone = Array.from({ length: 10_000 }, (_, i) => {
      const one = [donor({ id: i })]
      return blood.simulate(request(), one, { now: NOW, hour: 10, seed: 7, assumedResponseRate: 0.25 }).confirmed
    })
    const minutes = alone.flatMap((one) => (one ? [one.yesMinute] : [])).sort((a, b) => a - b)
    expect(minutes.length / alone.length).toBeCloseTo(0.25, 1)
    expect(minutes[Math.floor(minutes.length / 2)]).toBeCloseTo(9, 0)
    // One deviation above the median of a log-normal is the median times e to the power sigma: 9 x 2.117 = 19.05.
    expect(Math.abs(minutes[Math.floor(minutes.length * 0.8413)]! - 19.05)).toBeLessThan(1.5)
    expect(minutes[0]).toBeGreaterThanOrEqual(0.5)
    expect(minutes.at(-1)).toBeLessThanOrEqual(60)
  })

  it.each([-0.1, 1.1, NaN])('reports a response rate of %d instead of throwing', (rate) => {
    expect(run(rate)).toMatchObject({ problem: 'response-rate', steps: [], confirmed: null, endMinute: 0 })
  })

  it('takes any seed', () => {
    for (const seed of [NaN, Infinity, -1, 1.5, 2 ** 40]) expect(run(0.5, seed)).toEqual(run(0.5, seed))
  })

  it('copes with nobody to ask', () => {
    const result = blood.simulate(request(), [], { ...blood.CLOCK, seed: 1, assumedResponseRate: 1 })
    expect(result).toMatchObject({ problem: null, confirmed: null, endMinute: 0 })
    expect(result.steps.map((step) => step.radiusKm)).toEqual([35, 70, 100])
  })
})
