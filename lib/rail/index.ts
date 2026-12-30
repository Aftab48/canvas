/**
 * The logic behind "How a waitlisted train ticket gets confirmed": berths sold stretch by stretch, the queues behind them
 * and the first chart. Import it as `import * as rail from '@/lib/rail'`. Everything is pure and returns identifiers and
 * numbers; words come from strings/en.ts. The comments say which rules are documented and which are ours. Whether the list
 * skips a trip that doesn't fit, and which free berth is given, are ours, and figures 1, 6 and 7 have to say so.
 *
 * A `Train` never changes. `book`, `cancel` and `chart` give a new one, and the figure keeps the old one for as long as it
 * wants to show what changed. A passenger's id is their place in `train.passengers`, counted from 0. `standing(train, id)`
 * is what their ticket says, and `moved(before, after)` is everybody whose ticket changed.
 *
 * What each figure asks for:
 *
 * 1. Cancel somebody. `CANCEL_SOMEBODY` has the train and the reader's id. A tap is `cancel(train, id)`. Read the reader's
 *    line from `standing`, or from `moved`, where they are missing when nothing happened to them.
 *
 * 2. Share one berth. `SHARE_ONE_BERTH` has two empty berths and the trips to drag. `fits(train, { on: 'berth', index },
 *    trip)` says whether a drop lands, and `book(train, { trip, berth: index })` books it there. To take a trip off again,
 *    book the others afresh.
 *
 * 3. Find a berth for the whole way. `WHOLE_WAY` has the train and the long trip. `why(train, trip)` answers while the
 *    reader shortens it, `freeLegs` draws the gaps, and `book` settles it.
 *
 * 4. Two to a berth. `TWO_TO_A_BERTH`. `cancel(train, 0).steps` is the cancellation, then a full berth for one, then the
 *    shared place for another. Seats `2n` and `2n + 1` are the two halves of RAC berth `n`.
 *
 * 5. Two number ones. `TWO_NUMBER_ONES`. `cancel` on either quota's berth, then `moved` for each queue.
 *
 * 6. Make the chart. `MAKE_THE_CHART` has the train and who cancels before the chart. Then `chart(train)`: its first step
 *    is `released`, its last `dropped`, and whoever gets in stands between them.
 *
 * 7. Fill the train. `const CROWD = makeCrowd()` once, at the top of the figure's file, then `run(CROWD, { trip, quota,
 *    cancellations, skip })`. The reader is passenger `CROWD.you`. Give the reader 0 to 20 cancellations.
 *
 * Which caption a state gets is in news.ts: `cancelNews`, `shareNews`, `seatNews`, `quotaNews` and `runNews`. `replay` turns
 * the steps of a cancellation into the drawings between the press and its end, and `seen` reads a ticket in one of them.
 * rows.ts reads one row of the drawing: who holds which stretch of a berth, what is empty, and who gave it up.
 *
 * Speed, median in Node on the build machine: `run` 0.7 ms with 20 cancellations, `makeCrowd` 0.6 ms, everything else
 * 0.02 ms or less. All of them can run on every pointer move.
 */
export * from './train'
export * from './list'
export * from './trains'
export * from './run'
export * from './replay'
export * from './news'
export * from './rows'

// train-ticket figure 2: begin
export * from './clashes'
export * from './sharing'
// train-ticket figure 2: end
// train-ticket figure 3: begin
// train-ticket figure 3: end
// train-ticket figure 4: begin
// train-ticket figure 4: end
// train-ticket figure 5: begin
// train-ticket figure 5: end
// train-ticket figure 6: begin
export * from './making'
// train-ticket figure 6: end
// train-ticket figure 7: begin
// train-ticket figure 7: end
