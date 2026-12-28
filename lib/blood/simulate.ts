// Not ported. The circles, the ranking and the alert counts come from the ported code through `escalate`. How
// donors behave is invented: no published rate says how many people answer, so the reader sets it.
import { createRandom } from '@/lib/random'
import { escalate, type EscalateOptions, type EscalationStep } from './escalate'
import { match, type RankedDonor } from './match'
import type { BloodRequest, Donor, RequestProblem } from './types'

/**
 * Assumptions, not measurements. How long a donor who says yes takes to say it: log-normal, held between the two
 * ends. The values are the ones Haemologix's own simulator assumes (lib/sim/priors.ts, same commit).
 */
export const ASSUMED_REPLY = { medianMinutes: 9, sigma: 0.75, minMinutes: 0.5, maxMinutes: 60 } as const

export interface SimulateOptions extends EscalateOptions {
  /**
   * An assumption the reader sets: the chance, 0 to 1, that an alerted donor says yes. It is the same for everyone.
   * People who do not say yes are not split into refusals and silence. Label the slider as an assumption.
   */
  assumedResponseRate: number
  /** Any number. The same seed gives the same run. */
  seed: number
}

/** A donor who was alerted, and what they did. */
export interface AskedDonor extends RankedDonor {
  /** Minutes after the request when this donor says yes, or null if they never do. */
  yesMinute: number | null
}

export interface SimulatedStep extends Omit<EscalationStep, 'alerted'> {
  alerted: AskedDonor[]
}

export interface Simulation {
  problem: RequestProblem | null
  /** The circles searched before the run ended. Widening stops at the first yes. Empty only when `problem` is set. */
  steps: SimulatedStep[]
  /**
   * The first donor to say yes, with the index of the step that alerted them, or null when nobody did. A yes can
   * come from an earlier circle after the search has widened. It is a person who said yes, not a unit of blood.
   */
  confirmed: (AskedDonor & { step: number; yesMinute: number }) | null
  /** Minutes after the request: the first yes, or when the last circle's wait ends with nobody. */
  endMinute: number
  /** People left after each stage, for the widest circle reached. No number is larger than the one before it. */
  funnel: {
    donors: number
    compatible: number
    eligible: number
    inRadius: number
    alerted: number
    /** Alerted donors who say yes at any time, including those who would have done so after the first. */
    sayYes: number
    confirmed: 0 | 1
  }
}

/** One donor's behaviour under one seed. Drawn per donor, so no slider reshuffles anyone else. */
function behaviour(seed: number, id: number): { luck: number; replyMinutes: number } {
  const random = createRandom(Math.imul(seed, 0x9e3779b1) ^ id)
  const { medianMinutes, sigma, minMinutes, maxMinutes } = ASSUMED_REPLY
  const luck = random.float()
  const minutes = medianMinutes * Math.exp(random.gaussian(0, sigma))
  // One decimal, so that no difference between browsers in the last digit can reach the page.
  return { luck, replyMinutes: Math.round(Math.min(maxMinutes, Math.max(minMinutes, minutes)) * 10) / 10 }
}

/**
 * Figure 7. Runs one request to its first confirmed donor, or to the end of the last circle. Raising the response
 * rate only adds people who say yes, so with everything else fixed it never makes the first yes later. For a
 * step-through, show `steps` one at a time and then `confirmed`; for a clock, compare it with `minute` and `yesMinute`.
 */
export function simulate(request: BloodRequest, donors: readonly Donor[], options: SimulateOptions): Simulation {
  const { assumedResponseRate: rate, seed } = options
  const search = escalate(request, donors, options)
  const problem = search.problem ?? (rate >= 0 && rate <= 1 ? null : 'response-rate')
  if (problem) {
    const funnel = { donors: 0, compatible: 0, eligible: 0, inRadius: 0, alerted: 0, sayYes: 0, confirmed: 0 } as const
    return { problem, steps: [], confirmed: null, endMinute: 0, funnel }
  }

  const all: SimulatedStep[] = search.steps.map((step) => ({
    ...step,
    alerted: step.alerted.map((one) => {
      const { luck, replyMinutes } = behaviour(seed, one.donor.id)
      return { ...one, yesMinute: luck < rate ? Math.round((step.minute + replyMinutes) * 10) / 10 : null }
    }),
  }))

  let confirmed: Simulation['confirmed'] = null
  for (const [index, step] of all.entries())
    for (const one of step.alerted) {
      const { yesMinute } = one
      if (yesMinute !== null && (confirmed === null || yesMinute < confirmed.yesMinute))
        confirmed = { ...one, yesMinute, step: index }
    }

  const endMinute = confirmed?.yesMinute ?? search.endMinute
  const steps = confirmed ? all.filter((step) => step.minute < endMinute) : all
  const alerted = steps.flatMap((step) => step.alerted)
  const { counts } = match({ ...request, radiusKm: steps.at(-1)!.radiusKm }, donors, options)
  return {
    problem,
    steps,
    confirmed,
    endMinute,
    funnel: {
      ...counts,
      alerted: alerted.length,
      sayYes: alerted.filter((one) => one.yesMinute !== null).length,
      confirmed: confirmed ? 1 : 0,
    },
  }
}
