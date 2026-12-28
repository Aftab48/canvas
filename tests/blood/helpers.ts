import type { Donor } from '@/lib/blood'

/** The instant the notes used when they ran the real production functions. */
export const NOW = Date.UTC(2026, 11, 25, 6, 30)
export const DAY = 24 * 60 * 60 * 1000
export const daysAgo = (days: number) => NOW - days * DAY

const results = (value: string | null) => ({
  hiv: value,
  hepatitisB: value,
  hepatitisC: value,
  syphilis: value,
  malaria: value,
})
export const NEGATIVE = results('NEGATIVE')
export const NO_RESULTS = results(null)

/** The base donor of the notes' golden vectors: approved, male, 60 kg, 30 years old, never donated, all clear. */
export const donor = (change: Partial<Donor> = {}): Donor => ({
  id: 1,
  x: 42,
  y: 56,
  group: 'O-',
  status: 'APPROVED',
  dateOfBirth: daysAgo(30 * 365),
  sex: 'MALE',
  weightKg: 60,
  bmi: 22,
  lastDonation: null,
  haemoglobin: 14,
  tests: NEGATIVE,
  recentVaccination: false,
  onMedicine: false,
  history: { alerts: 0, accepted: 0, averageReplyMinutes: null },
  ...change,
})
