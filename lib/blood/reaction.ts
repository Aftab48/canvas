// Not ported: production has no such rule. Written from the UK Handbook of Transfusion Medicine, 5th edition
// (2013), Table 2.1 and sections 2.3 to 2.5, and the WHO handbook The Clinical Use of Blood, pp. 45 to 47.
import type { BloodGroup } from './types'

/** The three markers that name the eight groups. D is the plus sign. Real cells carry hundreds of others. */
export type Marker = 'A' | 'B' | 'D'

/** The ABO markers, the only ones people carry antibodies to from early infancy without any transfusion. */
export type AboMarker = 'A' | 'B'

/** Which of A, B and D a group's red cells carry, in that order. O- carries none of these three. Figures 2, 3. */
export function markers(group: BloodGroup): Marker[] {
  const all: Marker[] = ['A', 'B', 'D']
  return all.filter((marker) => (marker === 'D' ? group.endsWith('+') : group.includes(marker)))
}

/**
 * The antibodies in a group's plasma from early infancy, named by the marker each one attacks: 'A' means anti-A.
 * Anti-D is never listed. A D negative person has none unless already exposed to D positive cells. Figures 2, 3.
 */
export function antibodies(group: BloodGroup): AboMarker[] {
  const all: AboMarker[] = ['A', 'B']
  return all.filter((marker) => !group.includes(marker))
}

/** What happens when a donor's red cells meet a patient's plasma for the first time. */
export interface Reaction {
  /**
   * - `clear`: every marker on the donor's cells is also on the patient's own. Nothing attacks.
   * - `attacked`: the cells carry A or B that the patient lacks, and the antibodies are already there.
   * - `sensitises`: A and B are fine, but D is new to the patient. Usually no attack at a first meeting. It is
   *   still avoided, because the patient will usually make anti-D, which can destroy later D positive cells.
   */
  outcome: 'clear' | 'attacked' | 'sensitises'
  /** Markers to draw on the donor's cells. */
  donorMarkers: Marker[]
  /** Markers to draw on the patient's own cells. */
  patientMarkers: Marker[]
  /** Antibodies to draw in the patient's plasma. */
  patientAntibodies: AboMarker[]
  /** The donor's markers that those antibodies lock on to. Empty unless `attacked`. */
  attacked: AboMarker[]
  /** The donor is D positive and the patient D negative. Can be true as well as `attacked`. */
  dIsNew: boolean
}

/**
 * Figure 3. Mixes a donor's red cells with a patient's plasma, at a first meeting. Over all 64 pairs, 27 are
 * clear, 9 only sensitise and 28 are attacked. `clear` is exactly the pairs that `compatible` allows for red cells.
 */
export function reaction(donor: BloodGroup, patient: BloodGroup): Reaction {
  const donorMarkers = markers(donor)
  const patientMarkers = markers(patient)
  const patientAntibodies = antibodies(patient)
  const attacked = patientAntibodies.filter((marker) => donorMarkers.includes(marker))
  const dIsNew = donorMarkers.includes('D') && !patientMarkers.includes('D')
  return {
    outcome: attacked.length > 0 ? 'attacked' : dIsNew ? 'sensitises' : 'clear',
    donorMarkers,
    patientMarkers,
    patientAntibodies,
    attacked,
    dIsNew,
  }
}
