import { describe, expect, it } from 'vitest'
import * as blood from '@/lib/blood'
import { BLOOD_GROUPS, RULES, type BloodGroup } from '@/lib/blood'

const donors = blood.makeDonors()
const NOW = blood.CLOCK.now
const tally = (groups: readonly BloodGroup[]) => BLOOD_GROUPS.map((group) => groups.filter((one) => one === group).length)

describe('the shares of the groups', () => {
  it('come from counts that add up and give the published percentages', () => {
    const { donors: total, abo, rh } = blood.DONOR_STUDY
    const percent = (count: number) => Number(((100 * count) / total).toFixed(2))
    expect(abo.O + abo.A + abo.B + abo.AB).toBe(total)
    expect(rh.positive + rh.negative).toBe(total)
    expect([abo.O, abo.A, abo.B, abo.AB].map(percent)).toEqual([37.12, 22.88, 32.26, 7.74])
    expect([rh.positive, rh.negative].map(percent)).toEqual([94.61, 5.39])
  })

  it('combine into the eight worked out in the notes', () => {
    expect(BLOOD_GROUPS.map((group) => groupTo2(blood.groupShare(group)))).toEqual([
      2.0, 35.12, 1.23, 21.65, 1.74, 30.52, 0.42, 7.33,
    ])
    expect(BLOOD_GROUPS.reduce((sum, group) => sum + blood.groupShare(group), 0)).toBeCloseTo(100, 10)
  })

  const groupTo2 = (value: number) => Number(value.toFixed(2))
})

describe('allocate', () => {
  it('splits 100 and 300 people as the notes do, with no AB negative in 100', () => {
    expect(BLOOD_GROUPS.map((group) => blood.allocate(100)[group])).toEqual([2, 35, 1, 22, 2, 31, 0, 7])
    expect(BLOOD_GROUPS.map((group) => blood.allocate(300)[group])).toEqual([6, 105, 4, 65, 5, 92, 1, 22])
  })

  it('always uses everybody', () => {
    for (let total = 0; total < 400; total++)
      expect(Object.values(blood.allocate(total)).reduce((sum, count) => sum + count, 0)).toBe(total)
  })
})

describe('the crowd of 100', () => {
  const crowd = blood.makeCrowd()

  it('holds the allocation exactly, mixed, and the same every time', () => {
    expect(tally(crowd)).toEqual([2, 35, 1, 22, 2, 31, 0, 7])
    expect(blood.makeCrowd()).toEqual(crowd)
    expect(crowd).not.toEqual([...crowd].sort())
  })

  it.each([
    ['O-', 2, 2.0, 100],
    ['O+', 37, 37.12, 100],
    ['A-', 3, 3.23, 30.62],
    ['A+', 60, 60.0, 30.62],
    ['B-', 4, 3.74, 40.0],
    ['B+', 70, 69.38, 40.0],
    ['AB-', 5, 5.39, 7.74],
    ['AB+', 100, 100, 7.74],
  ] as const)('%s: %i dots of red cells', (patient, dots, redCells, plasma) => {
    const result = blood.countCrowd(crowd, patient)
    expect(result.count).toBe(dots)
    expect(result.canGive.filter(Boolean)).toHaveLength(dots)
    expect(result.canGive).toEqual(crowd.map((group) => blood.compatible(group, patient)))
    expect(result.percent).toBeCloseTo(redCells, 1)
    expect(blood.countCrowd(crowd, patient, 'plasma').percent).toBeCloseTo(plasma, 1)
  })

  it('counts plasma dots too', () => {
    const plasma = (['O-', 'A-', 'B-', 'AB-'] as const).map((group) => blood.countCrowd(crowd, group, 'plasma').count)
    expect(plasma).toEqual([100, 30, 40, 7])
  })
})

describe('CLOCK', () => {
  it('names the same hour twice: ten in the morning in India, five and a half hours ahead of UTC', () => {
    expect(new Date(NOW + 5.5 * 3_600_000).toISOString()).toBe('2026-12-25T10:00:00.000Z')
    expect(blood.CLOCK.hour).toBe(10)
  })
})

describe('the 300 donors', () => {
  it('match the allocation exactly for any seed', () => {
    for (const seed of [959, 1, 2, 3, -7, 0])
      expect(tally(blood.makeDonors(seed).map((one) => one.group))).toEqual([6, 105, 4, 65, 5, 92, 1, 22])
  })

  it('give each patient the red-cell donors the notes count, before any other rule', () => {
    const counts = BLOOD_GROUPS.map((group) => blood.applyRules(group, donors, blood.CLOCK).donors.length)
    expect(counts).toEqual([6, 111, 10, 180, 11, 208, 16, 300])
  })

  it('are the same people every time, and other people for another seed', () => {
    expect(blood.makeDonors()).toEqual(donors)
    expect(blood.makeDonors(960)).not.toEqual(donors)
  })

  it('have unique ids, live on the map and keep off its edge', () => {
    expect(new Set(donors.map((one) => one.id)).size).toBe(blood.DONOR_COUNT)
    for (const { x, y } of donors) {
      expect(Math.min(x, y, blood.MAP.widthKm - x, blood.MAP.heightKm - y)).toBeGreaterThanOrEqual(2)
    }
  })

  it('stay at least three weeks away from both age limits', () => {
    for (const one of donors) {
      const days = (NOW - one.dateOfBirth) / 86_400_000
      expect(Math.abs(days - 18 * 365.25)).toBeGreaterThan(21)
      expect(Math.abs(days - 65 * 365.25)).toBeGreaterThan(21)
    }
  })

  it('have a history that could have happened', () => {
    for (const { lastDonation, history, haemoglobin, tests } of donors) {
      expect(history.accepted).toBeLessThanOrEqual(history.alerts)
      expect(history.averageReplyMinutes === null).toBe(history.alerts === 0)
      expect(lastDonation ?? 0).toBeLessThanOrEqual(NOW)
      expect(Object.values(tests).every((result) => (result === null) === (haemoglobin === null))).toBe(true)
    }
  })

  // What the comment on makeDonors promises, and the figures rely on.
  it('give every rule somebody to stop', () => {
    const { rules } = blood.applyRules('AB+', donors, blood.CLOCK)
    for (const rule of RULES) expect(rules[rule].onlyThis).toBeGreaterThan(0)
  })

  it('give each Rh negative group somebody new in every circle from the city, and O+ ten in the first', () => {
    const search = (group: BloodGroup) =>
      blood.escalate({ group, hospital: blood.MAP.places[0]!, radiusKm: 10, units: 2, urgency: 'critical' }, donors, blood.CLOCK)
    for (const group of ['O-', 'A-', 'B-', 'AB-'] as const)
      expect(search(group).steps.every((step) => step.alerted.length > 0)).toBe(true)
    expect(search('O-').batchFilledAt).toBeNull()
    expect(search('O+').batchFilledAt).toBe(0)
  })
})
