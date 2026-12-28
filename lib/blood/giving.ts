// Not ported. What figure 2 marks on its grid, and which words it gives a state. strings/en.ts has the words under the
// same keys, and tests/blood/giving.test.ts checks what each sentence claims in every state that shows it.
import { compatible, donorsFor } from './compatibility'
import { BLOOD_GROUPS, splitGroup, type BloodGroup, type Component } from './types'

/** The full rows and the full columns of the grid: who can give to all eight groups, and who can take from all eight. */
export const suitsAll = (component: Component) => ({
  donors: BLOOD_GROUPS.filter((donor) => BLOOD_GROUPS.every((patient) => compatible(donor, patient, component))),
  patients: BLOOD_GROUPS.filter((patient) => donorsFor(patient, component).length === BLOOD_GROUPS.length),
})

/**
 * Figure 2's caption. `all`: the patient can take from all eight groups. `own`: only from their own group for red cells,
 * and only from their own letter for plasma, which are also the donors who can give to everybody. `some`: any other state.
 */
export function givingCaption(patient: BloodGroup, component: Component) {
  const donors = donorsFor(patient, component)
  const letterOf = (group: BloodGroup) => splitGroup(group)[0]
  const isOwn =
    component === 'plasma' ? donors.every((donor) => letterOf(donor) === letterOf(patient)) : donors.every((donor) => donor === patient)
  return `${component}-${donors.length === BLOOD_GROUPS.length ? 'all' : isOwn ? 'own' : 'some'}` as const
}
