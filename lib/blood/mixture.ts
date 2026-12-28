// Not ported. What figure 3 says about a donor's red cells in a patient's plasma, and what is left floating beside them.
// The keys belong to `bloodDonorFigure3` in strings/en.ts, whose verdicts go by the names of the outcomes themselves.
import type { AboMarker, Reaction } from './reaction'

/** Which caption figure 3 shows. */
export type MixtureCaption = 'attacked' | 'attacked-and-d' | 'd-is-new' | 'no-antibodies' | 'no-markers' | 'same-markers'

/**
 * The caption for a mixture.
 * - `attacked`: antibodies lock on to A, to B or to both. `attacked-and-d`: they do, and D is new to the patient as well.
 * - `d-is-new`: nothing attacks yet, and D is new to the patient.
 * - The rest are clear. `no-antibodies`: an AB patient's plasma has none to A or B, so there is nothing that could lock on.
 *   `no-markers`: the cells are O negative. `same-markers`: the patient's own cells carry whatever these do.
 */
export function mixtureCaption({ outcome, donorMarkers, patientAntibodies, dIsNew }: Reaction): MixtureCaption {
  if (outcome === 'attacked') return dIsNew ? 'attacked-and-d' : 'attacked'
  if (outcome === 'sensitises') return 'd-is-new'
  if (patientAntibodies.length === 0) return 'no-antibodies'
  return donorMarkers.length === 0 ? 'no-markers' : 'same-markers'
}

/** The patient's antibodies that find no marker to fit. They float free in the mixture. */
export const freeAntibodies = ({ patientAntibodies, attacked }: Reaction): AboMarker[] =>
  patientAntibodies.filter((marker) => !attacked.includes(marker))
