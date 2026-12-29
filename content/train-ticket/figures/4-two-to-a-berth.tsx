'use client'

import * as rail from '@/lib/rail'
import { trainTicketFigure4 as words } from '@/strings/en'
import { SCALE } from './berth-chart'
import { CancelFigure, type Rows } from './cancel-figure'
import { cancelling } from './cancelling'

const PLACES: { narrow: Rows; wide: Rows } = {
  narrow: {
    frame: { ...SCALE.narrow, route: 40, foot: 285, tall: 30 },
    height: 300,
    berths: [74, 126],
    seats: { at: [176, 205], tall: 26 },
    hint: 240,
    queues: { GN: [270] },
  },
  wide: {
    frame: { ...SCALE.wide, route: 44, foot: 321, tall: 30 },
    height: 330,
    berths: [77, 139],
    seats: { at: [201, 234], tall: 30 },
    hint: 273.5,
    queues: { GN: [306] },
  },
}

const train = rail.TWO_TO_A_BERTH
/** The one who waits. */
const YOU = 5
const CANCELLATIONS = cancelling(train, (before, after) => rail.seatNews(before, after, YOU))

const news = { ahead: 0, number: 2, quota: '' }
const LONGEST = [
  words.caption.chain({ ...news, by: 'Pooja', other: 'Bashir' }),
  words.caption['chain-second']({ ...news, by: 'Zoya', other: 'Divya' }),
]

export default function TwoToABerth() {
  return <CancelFigure number={4} words={words} you={YOU} cancellations={CANCELLATIONS} places={PLACES} captionRoom={LONGEST} />
}
