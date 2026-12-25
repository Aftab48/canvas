// Ported from Haemologix, https://github.com/Aftab48/Haemologix, commit
// 8a29de388513794cd9b0cc25e12dba7e2e678d00, `isDonorEligible` in lib/agents/donorAgent.ts lines 159 to 243.
// MIT, copyright 2025 Haemologix Private Limited. The licence is in LICENSE-haemologix.txt.
// Same checks, comparisons and order. Differences: numbers instead of strings, identifiers instead of sentences,
// rules can be switched off (production cannot), and every broken rule is listed, not only the first.
import { compatible } from './compatibility'
import { DAY_MS, daysSinceDonation, donationIntervalDays, minHaemoglobin } from './scoring'
import type { BloodGroup, Donor, InfectionTest } from './types'

/**
 * The six rules, in the order production checks them. Figure 5 has one switch for each.
 * - `approved`: the donor's registration has been approved
 * - `age`: 18 to 65
 * - `weight`: recorded, and at least 50 kg. India's national floor is 45 kg for a 350 ml donation
 * - `gap`: 90 days since the last donation for men, 120 otherwise
 * - `haemoglobin`: at least 13.0 g/dL for men, 12.5 otherwise. The national floor is 12.5 for everyone
 * - `tests`: no result on file other than negative
 */
export type Rule = 'approved' | 'age' | 'weight' | 'gap' | 'haemoglobin' | 'tests'

/** Every rule, in production order. Pass a subset of this to switch rules off. */
export const RULES: readonly Rule[] = ['approved', 'age', 'weight', 'gap', 'haemoglobin', 'tests']

/** The limits that depend on nothing. For the others call `donationIntervalDays` and `minHaemoglobin`. */
export const LIMITS = { minAge: 18, maxAge: 65, minWeightKg: 50 } as const

const TESTS: readonly InfectionTest[] = ['hiv', 'hepatitisB', 'hepatitisC', 'syphilis', 'malaria']

/** The part of a donor the rules read. */
export type EligibilityDonor = Pick<
  Donor,
  'status' | 'dateOfBirth' | 'weightKg' | 'sex' | 'lastDonation' | 'haemoglobin' | 'tests'
>

export interface EligibilityOptions {
  /** Epoch milliseconds. */
  now: number
  /** The rules in force. Order does not matter. Leave out for all six. */
  rules?: readonly Rule[]
}

/** Whether production would alert this donor. A blood centre still decides who gives, on the day. */
export interface Eligibility {
  eligible: boolean
  /** Eligible, but with haemoglobin or a test result missing. Such a donor's score is multiplied by 0.75. */
  unscreened: boolean
  /** The first check that failed, which is the only one production reports. Null when eligible. */
  reason: Rule | 'weight-not-recorded' | null
  /** Every rule in force that the donor breaks, in production order. Empty when eligible. */
  failed: Rule[]
}

/** Age in 365-day years, as production counts it. About 16 days ahead of the calendar at 65. Figure 5. */
export const ageYears = (donor: Pick<Donor, 'dateOfBirth'>, now: number): number =>
  (now - donor.dateOfBirth) / (DAY_MS * 365)

// The comparisons are written so that an unreadable (NaN) date passes, as it does in production.
const BREAKS: Record<Rule, (donor: EligibilityDonor, now: number) => boolean> = {
  approved: (donor) => donor.status !== 'APPROVED',
  age: (donor, now) => ageYears(donor, now) < LIMITS.minAge || ageYears(donor, now) > LIMITS.maxAge,
  weight: (donor) => !hasNumber(donor.weightKg) || donor.weightKg < LIMITS.minWeightKg,
  gap: (donor, now) => (daysSinceDonation(donor, now) ?? Infinity) < donationIntervalDays(donor.sex),
  haemoglobin: (donor) => hasNumber(donor.haemoglobin) && donor.haemoglobin < minHaemoglobin(donor.sex),
  tests: ({ tests }) => TESTS.some((name) => tests[name] && tests[name].toUpperCase() !== 'NEGATIVE'),
}

const hasNumber = (value: number | null): value is number => Number.isFinite(value)

/** Figure 5, and the second filter in `match`. Runs the production checks on one donor. */
export function eligible(donor: EligibilityDonor, { now, rules = RULES }: EligibilityOptions): Eligibility {
  const failed = RULES.filter((rule) => rules.includes(rule) && BREAKS[rule](donor, now))
  const first = failed[0] ?? null
  return {
    eligible: first === null,
    unscreened: first === null && (!hasNumber(donor.haemoglobin) || TESTS.some((name) => !donor.tests[name])),
    reason: first === 'weight' && !hasNumber(donor.weightKg) ? 'weight-not-recorded' : first,
    failed,
  }
}

/** What one rule does to the compatible donors. */
export interface RuleTally {
  /** Donors who break this rule, whatever else they break, and whether or not the rule is in force. */
  breaks: number
  /** Donors for whom this is the one rule standing in the way, the other rules in force being met. */
  onlyThis: number
}

/** The state of figure 5 for one set of switches. */
export interface RulesResult<D extends EligibilityDonor = Donor> {
  /** The donors whose red cells suit the patient, in the order given, each with its result. */
  donors: { donor: D; result: Eligibility }[]
  /** How many are left once the rules in force are applied. `donors.length` is how many there were. */
  eligible: number
  rules: Record<Rule, RuleTally>
}

/**
 * Figure 5. Applies a set of rules to every donor whose red cells suit the patient. `rules[r].onlyThis` is what
 * flipping the switch for r does to the count: that many come back when it goes off, or go when it comes on.
 */
export function applyRules<D extends EligibilityDonor & Pick<Donor, 'group'>>(
  patient: BloodGroup,
  donors: readonly D[],
  { now, rules = RULES }: EligibilityOptions,
): RulesResult<D> {
  const tally = Object.fromEntries(RULES.map((rule) => [rule, { breaks: 0, onlyThis: 0 }])) as Record<Rule, RuleTally>
  const results = donors
    .filter((donor) => compatible(donor.group, patient))
    .map((donor) => {
      const broken = eligible(donor, { now }).failed
      for (const rule of broken) {
        tally[rule].breaks++
        if (!broken.some((other) => other !== rule && rules.includes(other))) tally[rule].onlyThis++
      }
      return { donor, result: eligible(donor, { now, rules }) }
    })
  return { donors: results, eligible: results.filter(({ result }) => result.eligible).length, rules: tally }
}
