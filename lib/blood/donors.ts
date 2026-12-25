// Not ported. Every donor here is invented. The shares of the groups come from the study in shares.ts. The other
// ranges are the assumptions of Haemologix's own simulator (lib/sim/world.ts, commit
// 8a29de388513794cd9b0cc25e12dba7e2e678d00), changed where noted. Unlike there, everyone has a body
// mass index on file and is free to be asked. None of this is a fact about real donors.
import { createRandom, type Random } from '@/lib/random'
import { MAP } from './map'
import { DAY_MS } from './scoring'
import { shuffledGroups } from './shares'
import type { Clock, Donor, Point } from './types'

/** The time every figure of this essay pretends it is: 25 December 2026, 10 in the morning in India. */
export const CLOCK: Clock = { now: Date.UTC(2026, 11, 25, 4, 30), hour: 10 }

/** How many donors live where, and how tightly, in km of standard deviation. The open country has no centre. */
const SETTLEMENTS = [
  { place: 'city', donors: 125, spreadKm: 5 },
  { place: 'city', donors: 70, spreadKm: 14 },
  { place: 'town-1', donors: 35, spreadKm: 2.5 },
  { place: 'town-2', donors: 30, spreadKm: 2.5 },
  { place: 'town-3', donors: 20, spreadKm: 2.5 },
  { place: null, donors: 20, spreadKm: 0 },
] as const

/** Nobody stands closer than this to the edge of the map, so that a mark is never cut off. */
const MARGIN_KM = 2

const round1 = (value: number) => Math.round(value * 10) / 10
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function place(random: Random, { place: id, spreadKm }: (typeof SETTLEMENTS)[number]): Point {
  const centre = MAP.places.find((one) => one.id === id)
  for (;;) {
    const x = centre ? random.gaussian(centre.x, spreadKm) : random.float(0, MAP.widthKm)
    const y = centre ? random.gaussian(centre.y, spreadKm) : random.float(0, MAP.heightKm)
    const inside = Math.min(x, y, MAP.widthKm - x, MAP.heightKm - y) >= MARGIN_KM
    if (inside) return { x: round1(x), y: round1(y) }
  }
}

/** 300, the number of donors in figures 1, 5, 6 and 7. */
export const DONOR_COUNT = 300

/**
 * The 300 invented donors of figures 1, 5, 6 and 7: the same people every time for the same seed. Call it once, outside
 * the component. Exactly 105 are O+, 92 B+, 65 A+, 22 AB+, 6 O-, 5 B-, 4 A- and 1 AB-.
 *
 * The default seed was chosen, not drawn: with it, a request from the city for any of the four Rh negative groups
 * finds somebody new in every circle from 10 to 100 km, and each of the six rules stops somebody. So a pattern in
 * these figures is a pattern on this map, not a finding about cities. Ages stay weeks away from 18 and 65, because
 * production counts 365-day years and would differ from the calendar there.
 */
export function makeDonors(seed = 959, now = CLOCK.now): Donor[] {
  const random = createRandom(seed)
  const chance = (probability: number) => random.float() < probability
  const homes = SETTLEMENTS.flatMap((one) => Array.from({ length: one.donors }, () => place(random, one)))
  const groups = shuffledGroups(DONOR_COUNT, seed)

  return homes.map((home, i) => {
    const isMale = chance(0.62)
    // The simulator stops at 60. A few people past 65 are added, as on any list that has been kept for years.
    const years = chance(0.95) ? random.float(18.2, 60) : random.float(66, 72)
    const weightKg = round1(clamp(random.gaussian(isMale ? 68 : 58, 9), 44, 110))
    const heightM = clamp(random.gaussian(isMale ? 1.7 : 1.58, 0.07), 1.45, 1.95)
    const lastDonationDays = chance(0.6) ? Math.round(200 * Math.exp(random.gaussian(0, 0.8))) : null
    const isScreened = chance(0.7)
    const result = isScreened ? 'NEGATIVE' : null
    const alerts = chance(0.55) ? random.int(1, 12) : 0
    const acceptRate = clamp(random.gaussian(0.32, 0.18), 0, 1)
    return {
      id: i + 1,
      ...home,
      group: groups[i]!,
      status: chance(0.93) ? 'APPROVED' : 'PENDING',
      dateOfBirth: now - Math.round(years * 365.25) * DAY_MS,
      sex: isMale ? 'MALE' : 'FEMALE',
      weightKg,
      bmi: round1(weightKg / heightM ** 2),
      lastDonation: lastDonationDays === null ? null : now - lastDonationDays * DAY_MS,
      haemoglobin: isScreened ? round1(isMale ? random.gaussian(14.5, 1.1) : random.gaussian(13.2, 1)) : null,
      tests: {
        hiv: result,
        hepatitisB: result,
        hepatitisC: result,
        syphilis: result,
        // The simulator uses 1 in 100. Doubled here, so that the sixth rule has somebody to stop.
        malaria: isScreened && chance(0.02) ? 'POSITIVE' : result,
      },
      recentVaccination: isScreened ? chance(0.2) : null,
      onMedicine: isScreened && chance(0.2),
      history: {
        alerts,
        accepted: Math.round(alerts * acceptRate),
        averageReplyMinutes: alerts > 0 ? Math.max(1, Math.round(10 * Math.exp(random.gaussian(0, 0.6)))) : null,
      },
    }
  })
}
