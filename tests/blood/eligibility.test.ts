import { describe, expect, it } from 'vitest'
import * as blood from '@/lib/blood'
import { RULES, type Donor, type Eligibility, type Rule } from '@/lib/blood'
import { DAY, daysAgo, donor, NEGATIVE, NO_RESULTS, NOW } from './helpers'

/** Production's own words for each outcome, without the number of days in the one for the gap. */
const PRODUCTION_REASON: Record<string, Eligibility['reason']> = {
  'Not approved': 'approved',
  'Age out of range (18-65)': 'age',
  'Weight not recorded': 'weight-not-recorded',
  'Weight below 50kg': 'weight',
  'Last donation too recent': 'gap',
  'Hemoglobin too low': 'haemoglobin',
  'Disease test positive': 'tests',
}

// Results of the real isDonorEligible at commit 8a29de3, for the base donor with one change.
const GOLDEN: [string, Partial<Donor>, string][] = [
  ['the base donor', {}, 'eligible'],
  ['pending', { status: 'PENDING' }, 'Not approved'],
  ['exactly 18 years of 365 days', { dateOfBirth: daysAgo(18 * 365) }, 'eligible'],
  ['one day less', { dateOfBirth: daysAgo(18 * 365 - 1) }, 'Age out of range (18-65)'],
  ['exactly 65 years of 365 days', { dateOfBirth: daysAgo(65 * 365) }, 'eligible'],
  ['one day more', { dateOfBirth: daysAgo(65 * 365 + 1) }, 'Age out of range (18-65)'],
  ['50 kg', { weightKg: 50 }, 'eligible'],
  ['49.9 kg', { weightKg: 49.9 }, 'Weight below 50kg'],
  ['no weight', { weightKg: null }, 'Weight not recorded'],
  ['an unreadable weight', { weightKg: NaN }, 'Weight not recorded'],
  ['a man after 89 days', { lastDonation: daysAgo(89) }, 'Last donation too recent'],
  ['a man after 90 days', { lastDonation: daysAgo(90) }, 'eligible'],
  ['a woman after 119 days', { sex: 'FEMALE', lastDonation: daysAgo(119) }, 'Last donation too recent'],
  ['a woman after 120 days', { sex: 'FEMALE', lastDonation: daysAgo(120) }, 'eligible'],
  ['sex unknown after 119 days', { sex: 'UNKNOWN', lastDonation: daysAgo(119) }, 'Last donation too recent'],
  ['sex unknown after 120 days', { sex: 'UNKNOWN', lastDonation: daysAgo(120) }, 'eligible'],
  ['a man at 12.9 g/dL', { haemoglobin: 12.9 }, 'Hemoglobin too low'],
  ['a man at 13 g/dL', { haemoglobin: 13 }, 'eligible'],
  ['a woman at 12.4 g/dL', { sex: 'FEMALE', haemoglobin: 12.4 }, 'Hemoglobin too low'],
  ['a woman at 12.5 g/dL', { sex: 'FEMALE', haemoglobin: 12.5 }, 'eligible'],
  ['sex unknown at 12.5 g/dL', { sex: 'UNKNOWN', haemoglobin: 12.5 }, 'eligible'],
  ['nothing on file', { haemoglobin: null, tests: NO_RESULTS }, 'unscreened'],
  ['only the malaria result missing', { tests: { ...NEGATIVE, malaria: null } }, 'unscreened'],
  ['HIV positive, the rest missing', { tests: { ...NO_RESULTS, hiv: 'POSITIVE' } }, 'Disease test positive'],
  ['HIV pending', { tests: { ...NEGATIVE, hiv: 'pending' } }, 'Disease test positive'],
  // Behaviour the notes flag as possibly unintended, kept on purpose.
  ['an unreadable date of birth', { dateOfBirth: NaN }, 'eligible'],
  ['an unreadable last donation', { lastDonation: NaN }, 'eligible'],
]

describe('eligible, against production', () => {
  it.each(GOLDEN)('%s', (_, change, expected) => {
    const result = blood.eligible(donor(change), { now: NOW })
    const passes = expected === 'eligible' || expected === 'unscreened'
    expect(result).toMatchObject({
      eligible: passes,
      unscreened: expected === 'unscreened',
      reason: passes ? null : PRODUCTION_REASON[expected],
    })
    expect(result.failed).toHaveLength(passes ? 0 : 1)
  })

  it.each(['hiv', 'hepatitisB', 'hepatitisC', 'syphilis', 'malaria'] as const)('reads the %s result', (name) => {
    const result = (value: string | null) => blood.eligible(donor({ tests: { ...NEGATIVE, [name]: value } }), { now: NOW })
    expect(result('POSITIVE')).toMatchObject({ eligible: false, reason: 'tests' })
    expect(result(null)).toMatchObject({ eligible: true, unscreened: true })
  })

  it('reads a negative result in any case', () => {
    expect(blood.eligible(donor({ tests: { ...NEGATIVE, hiv: 'negative' } }), { now: NOW }).eligible).toBe(true)
  })

  it('counts 365-day years, so a donor drops out 16 days before turning 65', () => {
    const born = (year: number, month: number, day: number) => ({ dateOfBirth: Date.UTC(year, month - 1, day) })
    expect(blood.eligible(donor(born(1962, 1, 5)), { now: NOW }).reason).toBe('age')
    expect(blood.eligible(donor(born(2008, 12, 29)), { now: NOW }).eligible).toBe(true)
  })
})

describe('eligible, with rules switched', () => {
  const worst = donor({
    status: 'PENDING',
    dateOfBirth: daysAgo(70 * 365),
    weightKg: 45,
    lastDonation: daysAgo(10),
    haemoglobin: 9,
    tests: { ...NEGATIVE, syphilis: 'POSITIVE' },
  })

  it('lists every broken rule in production order and reports the first', () => {
    expect(blood.eligible(worst, { now: NOW })).toEqual({
      eligible: false,
      unscreened: false,
      reason: 'approved',
      failed: ['approved', 'age', 'weight', 'gap', 'haemoglobin', 'tests'],
    })
  })

  it.each(RULES)('applies %s alone', (rule) => {
    expect(blood.eligible(worst, { now: NOW, rules: [rule] })).toMatchObject({ reason: rule, failed: [rule] })
  })

  it.each(RULES)('ignores %s when it is off', (off) => {
    const rules = RULES.filter((rule) => rule !== off)
    expect(blood.eligible(worst, { now: NOW, rules }).failed).toEqual(rules)
  })

  it('passes everyone with every rule off, and still knows who is unscreened', () => {
    expect(blood.eligible(worst, { now: NOW, rules: [] })).toMatchObject({ eligible: true, unscreened: false })
    const blank = donor({ status: 'PENDING', haemoglobin: null })
    expect(blood.eligible(blank, { now: NOW, rules: [] })).toMatchObject({ eligible: true, unscreened: true })
  })

  it('keeps production order whatever order the rules are given in', () => {
    expect(blood.eligible(worst, { now: NOW, rules: ['tests', 'age'] }).reason).toBe('age')
  })
})

describe('applyRules', () => {
  const crowd = [
    donor({ id: 1 }),
    donor({ id: 2, lastDonation: daysAgo(30) }),
    donor({ id: 3, lastDonation: daysAgo(30), weightKg: 45 }),
    donor({ id: 4, weightKg: 45 }),
    donor({ id: 5, group: 'A+', lastDonation: daysAgo(30) }),
  ]
  const run = (rules?: Rule[]) => blood.applyRules('O-', crowd, { now: NOW, rules })

  it('leaves out donors of the wrong group and counts who is left', () => {
    const result = run()
    expect(result.donors.map((one) => one.donor.id)).toEqual([1, 2, 3, 4])
    expect(result.eligible).toBe(1)
  })

  it('counts who breaks each rule, and who is stopped by it alone', () => {
    expect(run().rules).toMatchObject({
      gap: { breaks: 2, onlyThis: 1 },
      weight: { breaks: 2, onlyThis: 1 },
      age: { breaks: 0, onlyThis: 0 },
    })
  })

  it('gives in onlyThis what flipping one switch does to the count', () => {
    const donors = blood.makeDonors()
    for (const rules of [[...RULES], ['gap', 'age'], []] as Rule[][])
      for (const rule of RULES) {
        const isOn = rules.includes(rule)
        const flipped = isOn ? rules.filter((one) => one !== rule) : [...rules, rule]
        const before = blood.applyRules('A+', donors, { now: blood.CLOCK.now, rules })
        const after = blood.applyRules('A+', donors, { now: blood.CLOCK.now, rules: flipped })
        expect(Math.abs(after.eligible - before.eligible)).toBe(before.rules[rule].onlyThis)
      }
  })
})

describe('limits and ages', () => {
  it('holds the production limits', () => {
    expect(blood.LIMITS).toEqual({ minAge: 18, maxAge: 65, minWeightKg: 50 })
    const sexes = ['MALE', 'FEMALE', 'UNKNOWN'] as const
    expect(sexes.map(blood.donationIntervalDays)).toEqual([90, 120, 120])
    expect(sexes.map(blood.minHaemoglobin)).toEqual([13, 12.5, 12.5])
  })

  it('counts days and years from the time passed in', () => {
    expect(blood.daysSinceDonation(donor({ lastDonation: daysAgo(12.5) }), NOW)).toBe(12.5)
    expect(blood.daysSinceDonation(donor(), NOW)).toBeNull()
    expect(blood.ageYears(donor(), NOW + 365 * DAY)).toBe(31)
  })
})
