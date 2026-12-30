/** Figure 6 step by step: people give up their tickets one after another, and then the chart is made in its three parts. */
import { cancel, chart } from './list'
import { replay, type Shot } from './replay'
import { gaps } from './rows'
import type { Train, Trip } from './train'

export interface ChartStep {
  /** The drawings from one step to the next, in order. The last is the step itself. */
  readonly shots: readonly Shot[]
  /** Stretches that this step opened to people who couldn't have them before. */
  readonly opened: readonly { readonly berth: number; readonly stretch: Trip }[]
}

const pooledGaps = (train: Train) =>
  train.berths.flatMap((quota, berth) => (quota === 'PQ' ? gaps(train, { on: 'berth', index: berth }).map((stretch) => ({ berth, stretch })) : []))

const still = (train: Train, queue = train): Shot => ({ train, queue, lift: null, placed: [] })

/**
 * The opening, a step for each person who cancels, and a step for each thing the chart does. Whoever drops out of the
 * queue is seen to go before the others close up, and those who are dropped keep the rows they had.
 */
export function chartSteps({ train: opening, leaving }: { readonly train: Train; readonly leaving: readonly number[] }): ChartStep[] {
  const steps: ChartStep[] = [{ shots: [still(opening)], opened: [] }]
  let was = opening
  for (const id of leaving) {
    const { train, steps: parts } = cancel(was, id)
    const row = was.passengers[id]!.place ? [] : [still(parts[0]!.train, was)]
    steps.push({ shots: [...row, ...replay(was, parts)], opened: [] })
    was = train
  }
  for (const part of chart(was).steps) {
    const opened = part.kind === 'released' ? pooledGaps(part.train) : []
    steps.push({ shots: part.kind === 'dropped' ? [still(part.train, was)] : replay(was, [part]), opened })
    was = part.train
  }
  return steps
}
