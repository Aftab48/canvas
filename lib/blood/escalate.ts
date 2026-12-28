// Ported from Haemologix, https://github.com/Aftab48/Haemologix, commit
// 8a29de388513794cd9b0cc25e12dba7e2e678d00: the radius steps and waits in lib/ml/policy/escalationLadder.ts and
// escalationPolicy.ts, the alert count and thin-pool rule in lib/ml/policy/donorNotifyPolicy.ts, and "never the
// same donor twice" in lib/agents/donorAgent.ts lines 535 to 541.
// MIT, copyright 2025 Haemologix Private Limited. The licence is in LICENSE-haemologix.txt.
// `escalate` itself is Canvas's own: production spreads these rules over a database, a timer and several agents.
import { match, requestProblem, type MatchOptions, type RankedDonor } from './match'
import type { BloodRequest, Donor, RequestProblem, Urgency } from './types'

/** Production's defaults. A live setting may override the first four. */
export const LADDER = {
  /** The search for donors never goes further than this. */
  maxDonorRadiusKm: 100,
  /** After the last circle, facilities within this distance are asked to check their stock. */
  broadcastRadiusKm: 150,
  broadcastMaxFacilities: 20,
  /** Minutes a circle is given once somebody in it has been alerted. An empty circle is given none. */
  dwellMinutes: 10,
  /** The radius grows by the larger of this many km and this factor. */
  radiusStepKm: 25,
  radiusFactor: 2,
  /** Minutes the first circle is given, unless the pool of donors is thin. */
  responseWindowMinutes: 60,
  /** Fewest donors to alert in one circle, most donors to alert in one circle, and donors to alert per unit. */
  minNotify: 10,
  maxNotify: 50,
  perUnit: 2,
} as const

/** The next circle after this one, in km, or null at 100 km and beyond, and for a negative or unreadable radius. */
export function nextRadius(currentKm: number): number | null {
  if (!(currentKm >= 0) || currentKm >= LADDER.maxDonorRadiusKm) return null
  const grown = Math.max(currentKm * LADDER.radiusFactor, currentKm + LADDER.radiusStepKm)
  return Math.min(Math.round(grown), LADDER.maxDonorRadiusKm)
}

/** Every circle from a starting radius on: 10 gives 10, 35, 70, 100. A bad start gives only itself. */
export function radiusLadder(startKm: number): number[] {
  const radii = [startKm]
  for (let next = nextRadius(startKm); next !== null; next = nextRadius(next)) radii.push(next)
  return radii
}

/** How many donors one circle alerts: the best ranked 10, or 2 per unit if that is more, up to 50 and to who is there. */
export const alertCount = (units: number, available: number): number =>
  Math.min(Math.max(LADDER.minNotify, units * LADDER.perUnit), Math.min(LADDER.maxNotify, available))

/**
 * Whether production calls a first circle thin: nobody at any urgency, 5 or fewer when critical, 2 or fewer when
 * high. It then looks for blood bank stock at once and does not wait the full hour before widening.
 */
export const isThinPool = (urgency: Urgency, available: number): boolean =>
  available === 0 || (urgency === 'critical' && available <= 5) || (urgency === 'high' && available <= 2)

export interface EscalateOptions extends MatchOptions {
  /**
   * How long the first circle waits before the search widens.
   * - `production` (the default): 60 minutes, or the ordinary 10 when the pool is thin.
   * - `short`: always 10. Simpler to draw, but a figure that uses it has to say that production waits an hour.
   *
   * Either way an empty circle is not waited on. Production's timer checks every 5 minutes or so, which adds a few
   * minutes to each wait. That delay is left out.
   */
  firstWait?: 'production' | 'short'
}

/** One circle of the search. */
export interface EscalationStep {
  radiusKm: number
  /** Minutes after the request when this circle is searched. */
  minute: number
  /** Minutes until the next step. 0 when nobody was alerted. */
  waitMinutes: number
  /** Compatible, eligible donors inside the circle, asked before or not. */
  inCircle: number
  /** Of those, the ones not asked in an earlier circle. */
  notYetAsked: number
  /**
   * The donors alerted now, best first. Never anyone from an earlier step. They are the best of `notYetAsked`
   * anywhere in the circle, so some may live inside the previous one: they missed the cap last time.
   */
  alerted: RankedDonor[]
  /** Donors alerted so far, this step included. */
  alertedTotal: number
}

export interface Escalation {
  problem: RequestProblem | null
  /** One per circle, assuming nobody ever says yes. Empty only when `problem` is set. */
  steps: EscalationStep[]
  /** How many donors one circle may alert for this many units. 10 for up to 5 units. */
  batchSize: number
  /** Index of the step by which `batchSize` donors have been asked, or null if the last circle still falls short. */
  batchFilledAt: number | null
  /** Whether the first circle was thin. When false, production waits an hour before the first widening. */
  thinPool: boolean
  /** Minutes after the request when the last circle's wait ends. Production then asks facilities, then a person. */
  endMinute: number
}

/**
 * Figure 6. The whole search with nobody answering: which circles are tried, when, and who is alerted in each.
 * Starts at `request.radiusKm`. Every ladder ends at 100 km, so from 10 km there are four circles for every group.
 *
 * Two simplifications. Production looks for blood bank stock before it widens, and widens only if there is none:
 * here there never is. And every circle is ranked at the time passed in, where production reads the clock again.
 * On the 300 invented donors that changes who is alerted in fewer than 1 search in 100.
 */
export function escalate(request: BloodRequest, donors: readonly Donor[], options: EscalateOptions): Escalation {
  const problem = requestProblem(request)
  const steps: EscalationStep[] = []
  if (problem) return { problem, steps, batchSize: 0, batchFilledAt: null, thinPool: false, endMinute: 0 }

  const batchSize = alertCount(request.units, Infinity)
  const asked = new Set<number>()
  let thinPool = false
  let minute = 0
  for (const radiusKm of radiusLadder(request.radiusKm)) {
    const { matched } = match({ ...request, radiusKm }, donors, options)
    const fresh = matched.filter(({ donor }) => !asked.has(donor.id))
    const alerted = fresh.slice(0, alertCount(request.units, fresh.length))
    for (const { donor } of alerted) asked.add(donor.id)

    let waitMinutes = alerted.length > 0 ? LADDER.dwellMinutes : 0
    if (steps.length === 0) {
      thinPool = isThinPool(request.urgency, matched.length)
      if (!thinPool && options.firstWait !== 'short') waitMinutes = LADDER.responseWindowMinutes
    }
    steps.push({
      radiusKm,
      minute,
      waitMinutes,
      inCircle: matched.length,
      notYetAsked: fresh.length,
      alerted,
      alertedTotal: asked.size,
    })
    minute += waitMinutes
  }
  const filled = steps.findIndex((step) => step.alertedTotal >= batchSize)
  return { problem, steps, batchSize, batchFilledAt: filled < 0 ? null : filled, thinPool, endMinute: minute }
}
