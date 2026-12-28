/**
 * lib/blood: the logic behind the essay "How a blood request finds a donor".
 *
 * The rules are ported from the public Haemologix repository. Each ported file names the source file and commit, and
 * LICENSE-haemologix.txt holds its licence. What production has no rule for (plasma, the reaction, the donors, the
 * simulated answers) says "Not ported" at the top of the file or above the function.
 *
 * Shared by figures 1, 5, 6 and 7. Make the donors once, at the top of the figure's file:
 *   const DONORS = blood.makeDonors()
 * and pass `blood.CLOCK` wherever a time is wanted. Places are in km from the top left corner of a map 140 km wide
 * and 100 km tall (`MAP`), so one scale turns them into drawing units.
 *
 * What each figure asks for
 *
 * 1 Move the hospital. Default: the hospital in the city (MAP.places[0]), RADIUS_BY_URGENCY.high = 35 km, 2 units,
 *   urgency high. The reader changes `hospital` by dragging and `group` by choosing. `match(request, DONORS, CLOCK)`
 *   gives `outcomes`, one mark per donor with the filter that stopped it, `counts` and `nearestKm` for the
 *   readouts, and `matched` in the order they would be alerted. `MAP` gives the places to draw.
 *
 * 2 Who can give to whom. The reader picks a patient group and red cells or plasma. `compatible(donor, patient,
 *   component)` fills each cell of BLOOD_GROUPS by BLOOD_GROUPS. `donorsFor(patient, component)` is the picked
 *   column, and its length is the readout. For red cells `reaction` gives the reason behind one cell. For plasma it
 *   is an antibody of the donor's (`antibodies(donor)`) that meets a marker of the patient's (`markers(patient)`).
 *
 * 3 Mix two bloods. The reader picks a donor and a patient. `reaction(donor, patient)` gives the outcome, the
 *   markers to draw on both people's cells, the antibodies in the patient's plasma, the markers they lock on to and
 *   whether D is new to the patient. It describes a first meeting, which the caption has to say.
 *
 * 4 Count the rare ones. `makeCrowd()` once for the 100 dots. The reader picks a patient group.
 *   `countCrowd(crowd, patient)` runs `compatible` over the dots and gives which can give, how many, and the share
 *   before rounding. `allocate(100)` counts each group (AB- gets no dot), `groupShare(group)` is its percentage.
 *
 * 5 Apply the rules. The reader switches each of RULES on and off, for a patient group. `applyRules(patient, DONORS,
 *   { now, rules })` runs `eligible` on every compatible donor. It gives each one's result, how many are left, and
 *   per rule how many break it and how many only that rule stops. LIMITS, `donationIntervalDays` and
 *   `minHaemoglobin` hold the numbers for the labels, `ageYears` and `daysSinceDonation` those of one donor.
 *
 * 6 Widen the search. Default: 10 km (FORM_RADIUS_KM), urgency critical. The reader advances time or changes the
 *   group. `escalate(request, DONORS, CLOCK)` gives one step per circle: when, how wide, who is alerted now and how
 *   long the wait is. `batchFilledAt` says at which circle ten people had been asked, or null for never.
 *
 * 7 Run the whole request. Default: 10 km, 2 units and urgency critical, as in figure 6. The reader sets the group,
 *   the place and the response rate. `simulate(request, DONORS, { ...CLOCK, assumedResponseRate, seed })` gives the
 *   circles searched, who said yes and when, the first yes or nobody, and `funnel` with the people left after each
 *   stage. Its `sayYes` counts replies that arrive after the run has ended, so do not caption it as "so far".
 *
 * Which caption, verdict or label a state gets is decided in words.ts, by functions that return a key into strings/en.ts.
 *
 * Bad input is never thrown. `match`, `escalate` and `simulate` return their usual shape, empty, with `problem` set.
 * Speed for 300 donors, median on the build machine: `match` 0.3 ms, `applyRules` 0.5 ms, `escalate` and `simulate`
 * 1.7 ms, `makeDonors` 0.5 ms, the rest far less. All are fast enough to run on every pointer move.
 */
export * from './types'
export { compatible, donorsFor } from './compatibility'
export { antibodies, markers, reaction, type AboMarker, type Marker, type Reaction } from './reaction'
export {
  LIMITS,
  RULES,
  ageYears,
  applyRules,
  eligible,
  type Eligibility,
  type EligibilityDonor,
  type EligibilityOptions,
  type Rule,
  type RulesResult,
  type RuleTally,
} from './eligibility'
export {
  daysSinceDonation,
  donationIntervalDays,
  minHaemoglobin,
  score,
  type ScoreContext,
  type ScoredDonor,
  type Scores,
} from './scoring'
export { HOSPITAL_RANGE, MAP, calculateDistance, distanceKm, type Place } from './map'
export {
  FORM_RADIUS_KM,
  RADIUS_BY_URGENCY,
  match,
  type MatchOptions,
  type MatchResult,
  type Outcome,
  type RankedDonor,
  type Stage,
} from './match'
export {
  LADDER,
  alertCount,
  escalate,
  isThinPool,
  nextRadius,
  radiusLadder,
  type EscalateOptions,
  type Escalation,
  type EscalationStep,
} from './escalate'
export {
  ASSUMED_REPLY,
  simulate,
  type AskedDonor,
  type SimulatedStep,
  type SimulateOptions,
  type Simulation,
} from './simulate'
export { DONOR_STUDY, allocate, countCrowd, groupShare, makeCrowd, type CrowdCount } from './shares'
export { CLOCK, DONOR_COUNT, makeDonors } from './donors'
export { matchCaption, whereabouts } from './words'

// blood-donor figure 2: begin
export { givingCaption, suitsAll } from './giving'
// blood-donor figure 2: end
// blood-donor figure 3: begin
export { freeAntibodies, mixtureCaption, type MixtureCaption } from './mixture'
// blood-donor figure 3: end
// blood-donor figure 4: begin
export { crowdWords, type CrowdCaption } from './crowd-words'
// blood-donor figure 4: end
// blood-donor figure 5: begin
export { firstStops, ruleNumber, rulesCaption, standings, type Standing } from './last-switch'
// blood-donor figure 5: end
// blood-donor figure 6: begin
export { THIN_MOST, searchCaption, searchPart, searchVerdict, type SearchCaption, type SearchPart } from './widen-the-search'
// blood-donor figure 6: end
// blood-donor figure 7: begin
export { runCaption, runStages, type RunStage } from './run'
// blood-donor figure 7: end
