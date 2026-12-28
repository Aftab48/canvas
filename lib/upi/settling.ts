import { BANKS, net, SETTLEMENT_CYCLES, type BankPosition, type Cycle, type DayPayment, type Settlement } from './net'

// Figure 6's day: where things stand on its scale, what has gone out by a moment, and which words that moment gets. The
// functions that pick words return a key, and the words stand in strings/en.ts under it.

/** Minutes after midnight at which the scale starts: 21:00 of the evening before, when the first of the ten rounds opens. */
export const DAY_OPENS = SETTLEMENT_CYCLES[0]!.fromHour * 60
/** Minutes on the scale, which ends at 21:00 the next evening. */
export const DAY_LENGTH = 24 * 60
/** The figure's clock moves by this many minutes, so it has 145 places to stand. The tests go through all of them. */
export const DAY_STEP = 10

/** Minutes from the start of the scale to a time of day, for a payment. 21:00 is at the start. */
export const sinceOpening = (minute: number) => (minute - DAY_OPENS + DAY_LENGTH) % DAY_LENGTH

/** The same for the close of a round. The last one closes at 21:00 too, and that is the end of the scale. */
export const closeOf = ({ toHour }: Cycle) => sinceOpening(toHour * 60) || DAY_LENGTH

/**
 * What has gone out once this many minutes of the day have passed, added up for each bank. A payment made on the minute
 * itself hasn't gone yet, so at 0 there is nothing and at the end of the scale there is everything.
 */
export const sentBy = (day: readonly DayPayment[], passed: number) =>
  net(
    day.filter(({ minute }) => sinceOpening(minute) < passed),
    BANKS,
  )

/** The payments are still going out, or they stand there unsettled, or the reader has settled them. */
export type DayState = 'sending' | 'sent' | 'settled'

/** How much of what the banks owe each other cancels, 0 to 1. */
export const cancelled = ({ grossPaise, movedPaise }: Settlement) => (grossPaise ? 1 - movedPaise / grossPaise : 0)

/** What a bank has to do about its position: the key of the words in its row. */
export const dueOf = ({ netPaise }: BankPosition) => (netPaise < 0 ? 'pays' : netPaise > 0 ? 'gets' : 'even')

/** The banks that pay, in the order of the rows. */
export const payersOf = <B extends string>({ banks }: Settlement<B>) => banks.filter((bank) => dueOf(bank) === 'pays')

/** How long a bank's two bars are, in paise. Settling takes the shorter from both, which leaves one of them or none. */
export function barsOf({ sentPaise, receivedPaise }: BankPosition, isSettled: boolean) {
  const cancels = isSettled ? Math.min(sentPaise, receivedPaise) : 0
  return { sent: sentPaise - cancels, received: receivedPaise - cancels }
}

/** Figure 6's verdict. */
export const settleVerdict = (sent: Settlement, state: DayState) => (!sent.counted ? 'empty' : state === 'settled' ? 'settled' : 'owed')

/** Figure 6's caption. `all` is how many payments the whole day has. */
export function settleCaption({ counted }: Settlement, all: number, state: DayState) {
  if (state === 'sending') return 'sending'
  if (!counted) return 'empty'
  if (state === 'settled') return counted < all ? 'settledSoFar' : 'settled'
  return counted < all ? 'soFar' : 'day'
}

/** What the handle says for where it stands. Both ends of the scale are 21:00, so they have words of their own. */
export const dayPlace = (passed: number) => (passed <= 0 ? 'start' : passed >= DAY_LENGTH ? 'end' : 'during')
