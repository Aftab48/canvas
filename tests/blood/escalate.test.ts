import { describe, expect, it } from 'vitest'
import * as blood from '@/lib/blood'
import type { BloodRequest, Donor } from '@/lib/blood'
import { donor, NOW } from './helpers'

const TIME = { now: NOW, hour: 10 }
const request = (change: Partial<BloodRequest> = {}): BloodRequest => ({
  group: 'O-',
  hospital: { x: 42, y: 56 },
  radiusKm: 10,
  units: 2,
  urgency: 'critical',
  ...change,
})
/** `count` equal donors `km` to the right of the hospital, with ids from `from`. */
const group = (count: number, km: number, from: number): Donor[] =>
  Array.from({ length: count }, (_, i) => donor({ id: from + i, x: 42 + km }))

describe('nextRadius and radiusLadder', () => {
  // Results of the real nextDonorRadius at commit 8a29de3.
  it.each([
    [5, [5, 30, 60, 100]],
    [10, [10, 35, 70, 100]],
    [15, [15, 40, 80, 100]],
    [20, [20, 45, 90, 100]],
    [35, [35, 70, 100]],
    [50, [50, 100]],
    [75, [75, 100]],
    [100, [100]],
  ])('from %i km', (start, circles) => {
    expect(blood.radiusLadder(start)).toEqual(circles)
    circles.forEach((radius, i) => expect(blood.nextRadius(radius)).toBe(circles[i + 1] ?? null))
  })

  it.each([100, 150, -1, NaN])('ends at %d', (radius) => {
    expect(blood.nextRadius(radius)).toBeNull()
    expect(blood.radiusLadder(radius)).toEqual([radius])
  })
})

describe('LADDER', () => {
  it('holds what production does after the last circle', () => {
    expect(blood.LADDER).toMatchObject({ maxDonorRadiusKm: 100, broadcastRadiusKm: 150, broadcastMaxFacilities: 20 })
  })
})

describe('alertCount', () => {
  // min(max(10, 2 per unit), min(50, available)), by hand.
  it.each([
    [2, 0, 0],
    [2, 3, 3],
    [2, 29, 10],
    [5, 100, 10],
    [6, 100, 12],
    [25, 100, 50],
    [40, 100, 50],
    [40, 30, 30],
  ])('%i units with %i donors there alerts %i', (units, available, expected) => {
    expect(blood.alertCount(units, available)).toBe(expected)
  })
})

describe('isThinPool', () => {
  it.each([
    ['critical', 5],
    ['high', 2],
    ['medium', 0],
    ['low', 0],
  ] as const)('%s: thin up to %i donors', (urgency, most) => {
    expect([0, most, most + 1].map((count) => blood.isThinPool(urgency, count))).toEqual([true, true, false])
  })
})

describe('escalate', () => {
  const summary = (result: blood.Escalation) =>
    result.steps.map((step) => [step.radiusKm, step.minute, step.waitMinutes, step.inCircle, step.notYetAsked, step.alerted.length])

  it('alerts ten at a time and waits the full hour when the first circle is well filled', () => {
    const result = blood.escalate(request(), group(25, 1, 1), TIME)
    expect(summary(result)).toEqual([
      [10, 0, 60, 25, 25, 10],
      [35, 60, 10, 25, 15, 10],
      [70, 70, 10, 25, 5, 5],
      [100, 80, 0, 25, 0, 0],
    ])
    expect(result.steps.map((step) => step.alerted.map((one) => one.donor.id)).flat()).toEqual(
      Array.from({ length: 25 }, (_, i) => i + 1),
    )
    expect(result).toMatchObject({ problem: null, thinPool: false, batchSize: 10, batchFilledAt: 0, endMinute: 80 })
  })

  it('waits ten minutes everywhere when asked for the short wait', () => {
    const result = blood.escalate(request(), group(25, 1, 1), { ...TIME, firstWait: 'short' })
    expect(result.steps.map((step) => step.minute)).toEqual([0, 10, 20, 30])
    expect(result.thinPool).toBe(false)
  })

  it('passes empty circles at once and starts the clock when somebody is alerted', () => {
    const result = blood.escalate(request(), group(3, 50, 1), TIME)
    expect(summary(result)).toEqual([
      [10, 0, 0, 0, 0, 0],
      [35, 0, 0, 0, 0, 0],
      [70, 0, 10, 3, 3, 3],
      [100, 10, 0, 3, 0, 0],
    ])
    expect(result).toMatchObject({ thinPool: true, batchFilledAt: null, endMinute: 10 })
  })

  it('widens after ten minutes from a thin first circle', () => {
    const donors = [...group(2, 1, 1), ...group(4, 20, 10), ...group(9, 80, 20)]
    const result = blood.escalate(request(), donors, TIME)
    expect(summary(result)).toEqual([
      [10, 0, 10, 2, 2, 2],
      [35, 10, 10, 6, 4, 4],
      [70, 20, 0, 6, 0, 0],
      [100, 20, 10, 15, 9, 9],
    ])
    expect(result.steps.map((step) => step.alertedTotal)).toEqual([2, 6, 6, 15])
    expect(result).toMatchObject({ thinPool: true, batchFilledAt: 3, endMinute: 30 })
  })

  it('can alert somebody inside the old circle who missed the cap, before a stranger further out', () => {
    const donors = [...group(12, 1, 1), ...group(12, 30, 100)]
    const [, second] = blood.escalate(request(), donors, TIME).steps
    expect(second!.alerted.map((one) => one.donor.id)).toEqual([11, 12, 100, 101, 102, 103, 104, 105, 106, 107])
  })

  it('passes on the rules in force', () => {
    const light = group(3, 1, 1).map((one) => ({ ...one, weightKg: 45 }))
    const found = (rules?: blood.Rule[]) => blood.escalate(request(), light, { ...TIME, rules }).steps[0]!.inCircle
    expect([found(), found(['approved', 'age'])]).toEqual([0, 3])
  })

  it('finds only one circle for a request that starts at the limit', () => {
    expect(summary(blood.escalate(request({ radiusKm: 100 }), group(1, 1, 1), TIME))).toEqual([[100, 0, 10, 1, 1, 1]])
  })

  it('never alerts anybody twice, for any group, place or urgency', () => {
    const donors = blood.makeDonors()
    for (const patient of blood.BLOOD_GROUPS)
      for (const hospital of blood.MAP.places)
        for (const urgency of ['critical', 'low'] as const) {
          const { steps } = blood.escalate(request({ group: patient, hospital, urgency }), donors, blood.CLOCK)
          const ids = steps.flatMap((step) => step.alerted.map((one) => one.donor.id))
          expect(new Set(ids).size).toBe(ids.length)
          expect(steps.at(-1)!.alertedTotal).toBe(ids.length)
          for (const step of steps) expect(step.alerted.every((one) => one.distanceKm <= step.radiusKm)).toBe(true)
        }
  })
})
