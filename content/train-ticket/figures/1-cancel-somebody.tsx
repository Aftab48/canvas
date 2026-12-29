'use client'

import * as rail from '@/lib/rail'
import { trainTicketFigure1 as words } from '@/strings/en'
import { SCALE } from './berth-chart'
import { CancelFigure, type Rows } from './cancel-figure'
import { cancelling } from './cancelling'

const PLACES: { narrow: Rows; wide: Rows } = {
  narrow: {
    frame: { ...SCALE.narrow, route: 40, foot: 397, tall: 30 },
    height: 408,
    berths: [72, 120, 168, 216],
    hint: 251.5,
    queues: { GN: [280, 314, 348, 382] },
  },
  wide: {
    frame: { ...SCALE.wide, route: 44, foot: 455, tall: 30 },
    height: 464,
    berths: [77, 139, 201, 263],
    hint: 302.5,
    queues: { GN: [335, 370, 405, 440] },
  },
}

const { train, you } = rail.CANCEL_SOMEBODY
const CANCELLATIONS = cancelling(train, (before, after) => rail.cancelNews(before, after, you))

const news = { ahead: 2, number: 2 }
const LONGEST = [
  words.caption['in-with']({ ...news, by: 'Joseph', other: 'Nikhil' }),
  words.caption.up({ ...news, by: 'Farhan', other: 'Latika' }),
  words.caption.passed({ ...news, by: 'Farhan', other: 'Nikhil' }),
]

export default function CancelSomebody() {
  return <CancelFigure number={1} words={words} you={you} cancellations={CANCELLATIONS} places={PLACES} captionRoom={LONGEST} />
}
