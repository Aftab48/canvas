// Ported from Haemologix, https://github.com/Aftab48/Haemologix, commit
// 8a29de388513794cd9b0cc25e12dba7e2e678d00: the filters and order of `findAndRankDonors` in
// lib/agents/donorAgent.ts lines 248 to 454, and `calculateSearchRadius` in lib/agents/hospitalAgent.ts.
// MIT, copyright 2025 Haemologix Private Limited. The licence is in LICENSE-haemologix.txt.
// Production also leaves out donors who switched alerts off, are promised to another request, or were turned away
// at an earlier screening. No invented donor is in those states, so those three filters are not here.
import { compatible } from './compatibility'
import { eligible, type EligibilityOptions, type Rule } from './eligibility'
import { distanceKm } from './map'
import { score, type Scores } from './scoring'
import { isBloodGroup, type BloodRequest, type Clock, type Donor, type RequestProblem, type Urgency } from './types'

/** The radius a hospital's request form starts at, in km. The first circle of figure 6. */
export const FORM_RADIUS_KM = 10

/** Where production starts, in km, when a request carries no distance. Figures 1 and 7 use `high`, 35 km. */
export const RADIUS_BY_URGENCY: Record<Urgency, number> = { critical: 20, high: 35, medium: 50, low: 75 }

/** Which filter stopped a donor, in the order production applies them, or `matched`. */
export type Stage = 'incompatible' | 'ineligible' | 'too-far' | 'matched'

/** What became of one donor. Figure 1 draws one mark per outcome. */
export interface Outcome {
  donor: Donor
  stage: Stage
  distanceKm: number
  /** The eligibility rules broken. Empty unless `stage` is `ineligible`. */
  failed: Rule[]
}

/** A donor who passed every filter. */
export interface RankedDonor {
  donor: Donor
  /** 1 is the first to be alerted. */
  rank: number
  distanceKm: number
  scores: Scores
  /** Haemoglobin or at least one test result is missing: ranked lower, not left out. */
  unscreened: boolean
}

export interface MatchOptions extends Clock, EligibilityOptions {}

export interface MatchResult {
  /** Why the request could not be run, or null. When set, there are no outcomes and every count is 0. */
  problem: RequestProblem | null
  /** One per donor, in the order the donors were given. */
  outcomes: Outcome[]
  /** The donors who can be alerted, best first. */
  matched: RankedDonor[]
  /** How many donors are left after each filter in turn. `inRadius` equals `matched.length`. */
  counts: { donors: number; compatible: number; eligible: number; inRadius: number }
  /** Distance to the nearest matched donor, or null with none. */
  nearestKm: number | null
}

/** What is wrong with a request, or null. */
export function requestProblem({ group, hospital, radiusKm, units }: BloodRequest): RequestProblem | null {
  if (!isBloodGroup(group)) return 'group'
  if (!Number.isFinite(hospital.x) || !Number.isFinite(hospital.y)) return 'hospital'
  if (!Number.isFinite(radiusKm) || radiusKm <= 0) return 'radius'
  if (!Number.isInteger(units) || units < 1) return 'units'
  return null
}

/**
 * Figures 1 and 7. Runs the production filters over every donor for a request for red cells, then scores and ranks
 * the ones left. A donor exactly on the radius is inside it. Equal scores are ranked by donor id, which production
 * leaves undefined. Takes about 0.3 ms for 300 donors, so it can run on every pointer move.
 */
export function match(request: BloodRequest, donors: readonly Donor[], options: MatchOptions): MatchResult {
  const problem = requestProblem(request)
  const counts = { donors: 0, compatible: 0, eligible: 0, inRadius: 0 }
  if (problem) return { problem, outcomes: [], matched: [], counts, nearestKm: null }

  const { group, hospital, radiusKm, urgency } = request
  const found: Omit<RankedDonor, 'rank'>[] = []
  const outcomes = donors.map((donor): Outcome => {
    const away = distanceKm(hospital, donor)
    counts.donors++
    if (!compatible(donor.group, group)) return { donor, stage: 'incompatible', distanceKm: away, failed: [] }
    counts.compatible++
    const { eligible: passes, unscreened, failed } = eligible(donor, options)
    if (!passes) return { donor, stage: 'ineligible', distanceKm: away, failed }
    counts.eligible++
    if (away > radiusKm) return { donor, stage: 'too-far', distanceKm: away, failed: [] }
    counts.inRadius++
    const { now, hour } = options
    const scores = score(donor, { now, hour, distanceKm: away, radiusKm, urgency, unscreened })
    found.push({ donor, distanceKm: away, scores, unscreened })
    return { donor, stage: 'matched', distanceKm: away, failed: [] }
  })
  const matched = found
    .sort((a, b) => b.scores.final - a.scores.final || a.donor.id - b.donor.id)
    .map((one, i) => ({ ...one, rank: i + 1 }))
  const nearestKm = matched.length > 0 ? Math.min(...matched.map((one) => one.distanceKm)) : null
  return { problem, outcomes, matched, counts, nearestKm }
}
