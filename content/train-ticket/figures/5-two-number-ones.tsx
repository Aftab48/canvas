'use client'

import * as rail from '@/lib/rail'
import { trainTicketFigure5 as words } from '@/strings/en'
import { SCALE } from './berth-chart'
import { CancelFigure, type Rows } from './cancel-figure'
import { cancelling } from './cancelling'

// The two halves are figure 1 twice over: berths, a gap, and the queue for them.
const PLACES: { narrow: Rows; wide: Rows } = {
  narrow: {
    frame: { ...SCALE.narrow, route: 40, foot: 446, tall: 30 },
    height: 456,
    berths: [72, 120, 288, 336],
    hint: 154,
    queues: { GN: [181, 215], PQ: [397, 431] },
    divider: 258,
  },
  wide: {
    frame: { ...SCALE.wide, route: 40, foot: 498, tall: 30 },
    height: 506,
    berths: [73, 135, 316, 378],
    hint: 174,
    queues: { GN: [206, 240], PQ: [449, 483] },
    divider: 286,
  },
}

const train = rail.TWO_NUMBER_ONES
/** The first in the general queue, and the first in the pooled one. */
const [VIKRAM, YOU] = [4, 5]
const CANCELLATIONS = cancelling(train, (before, after) => rail.quotaNews(before, after, YOU, VIKRAM))

const news = { ahead: 0, number: 1 }
const LONGEST = [
  words.caption.theirs({ ...news, by: 'Arjun', other: 'Vikram', quota: 'general' }),
  words.caption.theirs({ ...news, by: 'Vikram', other: 'Nisha', quota: 'general' }),
]

export default function TwoNumberOnes() {
  return <CancelFigure number={5} words={words} you={YOU} cancellations={CANCELLATIONS} places={PLACES} captionRoom={LONGEST} />
}
