// Not ported. What figure 7 draws and says for one run of `simulate`. strings/en.ts has the captions under the same keys.
import type { Outcome, Stage } from './match'
import type { Simulation } from './simulate'

/** What became of one donor: the filter that stopped them or, for somebody inside the circle, how far the request got. */
export type RunStage = Exclude<Stage, 'matched'> | 'not-asked' | 'asked' | 'first-yes'

/** One for each of the outcomes that `match` gives for the widest circle of the run, in the same order. */
export function runStages({ steps, confirmed }: Simulation, outcomes: readonly Outcome[]): RunStage[] {
  const asked = new Set(steps.flatMap(({ alerted }) => alerted.map(({ donor }) => donor.id)))
  return outcomes.map(({ donor, stage }) => {
    if (donor.id === confirmed?.donor.id) return 'first-yes'
    if (asked.has(donor.id)) return 'asked'
    return stage === 'matched' ? 'not-asked' : stage
  })
}

/** `nobody` is bad luck, and another run may find somebody. `nobody-ever` is an assumed rate of 0, which no run can beat. */
export function runCaption({ confirmed }: Simulation, assumedResponseRate: number) {
  if (confirmed) return 'first-yes'
  return assumedResponseRate > 0 ? 'nobody' : 'nobody-ever'
}
