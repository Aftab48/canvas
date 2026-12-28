// Not ported. Figure 6, Widen the search: how a donor is drawn at each step, and which words a step gets. The steps
// themselves come from `escalate`. The keys are those of `bloodDonorFigure6` in strings/en.ts.
import type { Escalation } from './escalate'
import type { Outcome } from './match'

/** The most people a critical request's first circle can hold and still not be given an hour. `isThinPool` has the rule. */
export const THIN_MOST = 5

/**
 * `found`: asked at this step. `asked`: asked at an earlier one, and no yes. `waiting`: could be asked, and hasn't been.
 * `out`: the right group, but ruled out or outside the circle. `wrong`: a group this patient can't take.
 */
export type SearchPart = 'found' | 'asked' | 'waiting' | 'out' | 'wrong'

/**
 * How figure 6 draws one donor.
 *
 * @param outcome from `match`, with the radius of this step
 * @param step from 0
 */
export function searchPart({ donor, stage }: Outcome, { steps }: Escalation, step: number): SearchPart {
  if (stage === 'incompatible') return 'wrong'
  if (stage !== 'matched') return 'out'
  const asked = steps.findIndex(({ alerted }) => alerted.some((one) => one.donor.id === donor.id))
  if (asked < 0 || asked > step) return 'waiting'
  return asked === step ? 'found' : 'asked'
}

/** Which caption figure 6 shows. */
export type SearchCaption = 'thin' | 'full' | 'new' | 'mostlyOld' | 'old' | 'lastNew' | 'lastOld'

/**
 * - `thin` and `full`: the first circle, which waits ten minutes with few people in it and an hour with more.
 * - `new`: everyone asked at this step lives outside the circle before it. `mostlyOld`: more than half live inside it,
 *   but not all. `old`: all of them do. They are the ones who missed the ten the time before.
 * - `lastNew` and `lastOld`: the same for the last circle, after which nobody else is asked. No group has a mixture there.
 */
export function searchCaption({ steps, thinPool }: Escalation, step: number): SearchCaption {
  if (step === 0) return thinPool ? 'thin' : 'full'
  const { alerted } = steps[step]!
  const old = alerted.filter(({ distanceKm }) => distanceKm <= steps[step - 1]!.radiusKm).length
  if (step === steps.length - 1) return old === 0 ? 'lastNew' : 'lastOld'
  if (old === 0) return 'new'
  return old === alerted.length ? 'old' : 'mostlyOld'
}

/** Which verdict figure 6 shows: how many people have been asked `soFar`, or `inAll` once the last circle is reached. */
export const searchVerdict = ({ steps }: Escalation, step: number) => (step < steps.length - 1 ? 'soFar' : 'inAll')
