/**
 * The invented trains that figures 1 to 6 open with. All bookings are in booking order, so the first is passenger 0. What
 * each figure lets the reader find out is tested on these trains in tests/rail/figures.test.ts.
 */
import { makeTrain, type Request, type Train, type Trip } from './train'

const general = (from: number, to: number, berth?: number): Request => ({ trip: { from, to }, berth })
const pooled = (from: number, to: number): Request => ({ trip: { from, to }, quota: 'PQ' })

/** Figure 1. Four full berths, and the reader third of four on the waiting list with a trip from station 0 to 2. */
export const CANCEL_SOMEBODY: { readonly train: Train; readonly you: number } = {
  train: makeTrain(['GN', 'GN', 'GN', 'GN'], 0, [
    general(0, 2),
    general(0, 5),
    general(0, 2),
    general(3, 5),
    general(2, 5),
    general(2, 3),
    general(0, 5),
    // From here on they wait: two ahead of the reader, the reader, and one behind.
    general(0, 5),
    general(0, 4),
    general(0, 2),
    general(3, 5),
  ]),
  you: 9,
}

/** Figure 2. In this order the first five fill two berths to the last leg, and the sixth finds nothing. */
export const SHARE_ONE_BERTH: { readonly train: Train; readonly trips: readonly Trip[] } = {
  train: makeTrain(['GN', 'GN']),
  trips: [general(0, 2), general(2, 5), general(1, 3), general(0, 1), general(3, 5), general(4, 5)].map(({ trip }) => trip),
}

/** Figure 3. Three berths with a gap on every leg, and none that is empty the whole way. */
export const WHOLE_WAY: { readonly train: Train; readonly trip: Trip } = {
  train: makeTrain(['GN', 'GN', 'GN'], 0, [general(2, 5, 0), general(0, 1, 1), general(4, 5, 1), general(0, 3, 2)]),
  trip: { from: 0, to: 5 },
}

/** Figure 4. Two berths, one more that two people share, and one person waiting. Passengers 3 and 4 share. */
export const TWO_TO_A_BERTH: Train = makeTrain(['GN', 'GN'], 1, [
  general(0, 5),
  general(0, 1),
  general(1, 5),
  general(0, 5),
  general(1, 5),
  general(0, 4),
])

/** Figure 5. Two berths in each quota, and two people waiting in each queue. */
export const TWO_NUMBER_ONES: Train = makeTrain(['GN', 'GN', 'PQ', 'PQ'], 0, [
  general(0, 5),
  general(0, 5),
  pooled(1, 5),
  pooled(2, 5),
  general(0, 5),
  pooled(2, 5),
  general(0, 3),
  pooled(3, 5),
])

/** Figure 6. The first legs of both pooled berths were never sold. `leaving` cancel, in this order, before the chart. */
export const MAKE_THE_CHART: { readonly train: Train; readonly leaving: readonly number[] } = {
  train: makeTrain(['GN', 'GN', 'GN', 'PQ', 'PQ'], 1, [
    general(0, 5),
    general(0, 5),
    general(0, 3),
    general(3, 5),
    pooled(2, 5),
    pooled(1, 5),
    // Two seats to share.
    general(0, 5),
    general(0, 5),
    // Five in the general queue, the last with a short trip, and one in the pooled queue.
    general(0, 5),
    general(1, 5),
    general(0, 4),
    general(0, 5),
    general(0, 2),
    pooled(1, 4),
  ]),
  leaving: [1, 9],
}
