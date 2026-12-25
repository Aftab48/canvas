// Ported from Haemologix, https://github.com/Aftab48/Haemologix, commit
// 8a29de388513794cd9b0cc25e12dba7e2e678d00, lib/agents/donorScoring.ts.
// MIT, copyright 2025 Haemologix Private Limited. The licence is in LICENSE-haemologix.txt.
// Same bands, weights and order. Differences: numbers instead of strings, and the clock is always passed in.
import type { Clock, Donor, Sex, Urgency } from './types'

export const DAY_MS = 1000 * 60 * 60 * 24

/** Fewest days between whole blood donations: 90 for men, 120 for women and when no sex is recorded. Figure 5. */
export const donationIntervalDays = (sex: Sex): number => (sex === 'MALE' ? 90 : 120)

/**
 * Lowest haemoglobin, g/dL: 13.0 for men, 12.5 otherwise. India's national floor is 12.5 for everyone, so
 * production is stricter for men and a figure that shows 13.0 has to say so. Figure 5.
 */
export const minHaemoglobin = (sex: Sex): number => (sex === 'MALE' ? 13.0 : 12.5)

/** Days since the last donation, not rounded, or null for someone who has never donated. Figure 5. */
export const daysSinceDonation = (donor: Pick<Donor, 'lastDonation'>, now: number): number | null =>
  donor.lastDonation === null ? null : (now - donor.lastDonation) / DAY_MS

/** The parts of a donor's score. Each is 0 to 100, higher is better, rounded to one decimal. */
export interface Scores {
  /** 100 at the hospital's door, 0 at the edge of the current circle. Weight 0.30. */
  distance: number
  /** How long since the donor became free to give again. Weight 0.25. */
  history: number
  /** Share of earlier alerts accepted, and speed of reply. Weight 0.25. */
  responsiveness: number
  /** Working hours are best. Always 100 for a critical request. Weight 0.10. */
  timeOfDay: number
  /** Haemoglobin, body mass index, vaccinations and medicines. Weight 0.10. */
  health: number
  /** The weighted sum, times 0.75 for a donor with no results on file. Ranking uses this one. */
  final: number
}

function historyScore(days: number, interval: number): number {
  if (days >= interval && days <= interval + 90) return 100
  if (days > interval + 90 && days <= interval + 275) return 80
  if (days > interval + 275 && days <= interval + 640) return 60
  if (days > interval + 640) return 40
  return 0
}

function responsivenessScore({ alerts, accepted, averageReplyMinutes }: Donor['history']): number {
  if (alerts === 0) return 50
  // Production falls back to 10 minutes for no replies, and also for an average of 0.
  const minutes = averageReplyMinutes || 10
  return (accepted / alerts) * 70 + Math.max(0, Math.min(30, 30 - minutes / 10))
}

function timeOfDayScore(urgency: Urgency, hour: number): number {
  if (urgency === 'critical') return 100
  if ((hour >= 9 && hour < 11) || (hour >= 14 && hour < 17)) return 100
  if ((hour >= 11 && hour < 14) || (hour >= 17 && hour < 20)) return 80
  return 40
}

function healthScore(donor: ScoredDonor): number {
  const floor = minHaemoglobin(donor.sex)
  const hb = donor.haemoglobin ?? NaN
  const bmi = donor.bmi ?? NaN
  // Every comparison with NaN is false, so a missing value lands in the lowest band.
  const hbPoints = hb > floor + 1 ? 40 : hb >= floor ? 32 : 24
  // Kept as in production: a BMI between bands, such as 24.95, falls to the lowest one.
  const bmiPoints = bmi >= 18.5 && bmi <= 24.9 ? 30 : bmi >= 25 && bmi <= 29.9 ? 24 : 18
  return hbPoints + bmiPoints + (donor.recentVaccination === false ? 15 : 10) + (donor.onMedicine ? 12 : 15)
}

const round1 = (value: number) => Math.round(value * 10) / 10

/** The part of a donor the score reads. */
export type ScoredDonor = Pick<
  Donor,
  'lastDonation' | 'sex' | 'haemoglobin' | 'bmi' | 'recentVaccination' | 'onMedicine' | 'history'
>

/** What a score depends on besides the donor. */
export interface ScoreContext extends Clock {
  distanceKm: number
  /** The circle being searched now. A wider circle raises the same donor's distance score. Above 0. */
  radiusKm: number
  urgency: Urgency
  /** From `eligible`. */
  unscreened: boolean
}

/** Scores one donor for one request, as production ranks them. `match` calls it; a figure rarely needs to. */
export function score(donor: ScoredDonor, context: ScoreContext): Scores {
  const distance = Math.max(0, 100 - (context.distanceKm / context.radiusKm) * 100)
  // Someone who has never donated counts as 365 days.
  const history = historyScore(daysSinceDonation(donor, context.now) ?? 365, donationIntervalDays(donor.sex))
  const responsiveness = responsivenessScore(donor.history)
  const timeOfDay = timeOfDayScore(context.urgency, context.hour)
  const health = healthScore(donor)
  const sum = distance * 0.3 + history * 0.25 + responsiveness * 0.25 + timeOfDay * 0.1 + health * 0.1
  return {
    distance: round1(distance),
    history: round1(history),
    responsiveness: round1(responsiveness),
    timeOfDay: round1(timeOfDay),
    health: round1(health),
    final: round1(context.unscreened ? sum * 0.75 : sum),
  }
}
