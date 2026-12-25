// The red-cell table is ported from Haemologix, https://github.com/Aftab48/Haemologix, commit
// 8a29de388513794cd9b0cc25e12dba7e2e678d00, lib/agents/donorAgent.ts lines 70 to 109.
// MIT, copyright 2025 Haemologix Private Limited. The licence is in LICENSE-haemologix.txt.
import { antibodies, markers } from './reaction'
import { BLOOD_GROUPS, isBloodGroup, type BloodGroup, type Component } from './types'

/** Keys are donors, values are the patients who can take their red cells. */
const RED_CELLS: Record<BloodGroup, readonly BloodGroup[]> = {
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'A+', 'B+', 'AB+'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'AB+'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'AB+'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+'],
}

/**
 * Not ported: production matches every request with the red-cell table, plasma included. Written from the WHO
 * handbook The Clinical Use of Blood, p. 46, for the letters, and the UK Handbook of Transfusion Medicine
 * (2013), p. 22, for ignoring the sign. The donor's plasma must hold no antibody to the patient's A or B.
 */
const plasmaSuits = (donor: BloodGroup, patient: BloodGroup) =>
  !antibodies(donor).some((marker) => markers(patient).includes(marker))

/**
 * Figures 2 and 4, and the first filter in `match`. Whether a donor group can give to a patient group. 27 of the
 * 64 pairs suit for red cells, 36 for plasma. This is the ordinary rule: hospitals make exceptions in an
 * emergency, so a figure should not say "never". A string that is not one of the eight groups gives false.
 */
export function compatible(donor: BloodGroup, patient: BloodGroup, component: Component = 'red-cells'): boolean {
  if (!isBloodGroup(donor) || !isBloodGroup(patient)) return false
  return component === 'plasma' ? plasmaSuits(donor, patient) : RED_CELLS[donor].includes(patient)
}

/** Figure 2. The groups a patient can receive from, in BLOOD_GROUPS order. */
export function donorsFor(patient: BloodGroup, component: Component = 'red-cells'): BloodGroup[] {
  return BLOOD_GROUPS.filter((donor) => compatible(donor, patient, component))
}
