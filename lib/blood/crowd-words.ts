// Not ported. Figure 4: which verdict and which caption a crowd gets for a patient. The keys are those of strings/en.ts.
import { donorsFor } from './compatibility'
import { BLOOD_GROUPS, type BloodGroup } from './types'

/**
 * - `own-group`: the patient's own group is the only one that can give.
 * - `negatives`: two groups can, the patient's own and O negative.
 * - `one-letter`: everybody with the letter O can, whatever the sign.
 * - `two-letters`: everybody with the patient's letter or with O can, whatever the sign.
 * - `own-group-absent`: several groups can give, and nobody in the crowd has the patient's own.
 * - `everybody`: all eight groups can.
 */
export type CrowdCaption = 'own-group' | 'negatives' | 'one-letter' | 'two-letters' | 'own-group-absent' | 'everybody'

export function crowdWords(crowd: readonly BloodGroup[], patient: BloodGroup): { verdict: 'some' | 'all'; caption: CrowdCaption } {
  const groups = donorsFor(patient).length
  if (groups === BLOOD_GROUPS.length) return { verdict: 'all', caption: 'everybody' }
  if (groups === 1) return { verdict: 'some', caption: 'own-group' }
  if (!crowd.includes(patient)) return { verdict: 'some', caption: 'own-group-absent' }
  if (patient.endsWith('-')) return { verdict: 'some', caption: 'negatives' }
  return { verdict: 'some', caption: groups === 2 ? 'one-letter' : 'two-letters' }
}
