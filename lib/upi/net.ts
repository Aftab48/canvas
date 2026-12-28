import { createRandom } from '../random'

/** One payment between two banks, as settlement sees it. `B` is whatever names the banks: `BankId` in figure 6. */
export interface BankPayment<B extends string = string> {
  /** The payer's bank. */
  from: B
  /** The shop's bank. */
  to: B
  /** Whole paise, more than zero. */
  paise: number
  /** Left out means `approved`. A `deemed` payment is settled as if it had worked. A `declined` one is not settled. */
  status?: 'approved' | 'deemed' | 'declined'
}

/** What one bank's customers sent and received, and what the bank itself then pays or gets. Paise throughout. */
export interface BankPosition<B extends string = string> {
  bank: B
  sentPaise: number
  receivedPaise: number
  sentCount: number
  receivedCount: number
  /** Received minus sent. Above zero the bank is paid, below zero it pays, at zero nothing moves. */
  netPaise: number
}

/** Everything sent from one bank to another, before netting. */
export interface Flow<B extends string = string> {
  from: B
  to: B
  paise: number
  count: number
}

export interface Settlement<B extends string = string> {
  /** One entry per bank, in a steady order. The `netPaise` of all of them add up to exactly zero. */
  banks: readonly BankPosition<B>[]
  /** Every ordered pair of banks, zeros and a bank's payments to itself included, so the ledger's rows never jump. */
  flows: readonly Flow<B>[]
  /** Sum of every payment settled: what would move if each were paid on its own. */
  grossPaise: number
  /** What does move after netting: the sum of the positive nets. */
  movedPaise: number
  /** Payments settled. */
  counted: number
  /** Payments left out because they were declined. */
  declined: number
  /** Payments left out because the amount was not a whole number of paise above zero, or too large to add exactly. */
  invalid: number
}

/**
 * Nets a list of payments down to one amount per bank. Serves figure 6: call it on the payments sent so far to
 * draw the growing ledger, and on all of them to settle. It never throws.
 *
 * Fees and dispute corrections, which are part of a real settlement, are left out; the figure must say so.
 *
 * @param banks Banks to list first and always, even with no payments. Others follow in order of appearance.
 */
export function net<B extends string>(payments: readonly BankPayment<B>[], banks: readonly B[] = []): Settlement<B> {
  const names = [...new Set([...banks, ...payments.flatMap(({ from, to }) => [from, to])])]
  const positions = new Map<B, BankPosition<B>>()
  const flows = new Map<B, Map<B, Flow<B>>>()
  for (const bank of names) {
    positions.set(bank, { bank, sentPaise: 0, receivedPaise: 0, sentCount: 0, receivedCount: 0, netPaise: 0 })
    flows.set(bank, new Map(names.map((to) => [to, { from: bank, to, paise: 0, count: 0 }])))
  }

  let grossPaise = 0
  let counted = 0
  let declined = 0
  let invalid = 0
  for (const { from, to, paise, status } of payments) {
    if (status === 'declined') {
      declined++
      continue
    }
    // No bank's total can pass the gross, so keeping the gross exact keeps every figure here exact.
    if (!Number.isSafeInteger(paise) || paise <= 0 || grossPaise + paise > Number.MAX_SAFE_INTEGER) {
      invalid++
      continue
    }
    const sender = positions.get(from)!
    const receiver = positions.get(to)!
    const flow = flows.get(from)!.get(to)!
    sender.sentPaise += paise
    sender.sentCount++
    receiver.receivedPaise += paise
    receiver.receivedCount++
    flow.paise += paise
    flow.count++
    grossPaise += paise
    counted++
  }

  let movedPaise = 0
  for (const position of positions.values()) {
    position.netPaise = position.receivedPaise - position.sentPaise
    movedPaise += Math.max(0, position.netPaise)
  }
  return {
    banks: [...positions.values()],
    flows: [...flows.values()].flatMap((row) => [...row.values()]),
    grossPaise,
    movedPaise,
    counted,
    declined,
    invalid,
  }
}

/** The four invented banks of figure 6. Their names for readers: Monsoon, Lantern, Peepal and Jackfruit Bank. */
export type BankId = 'monsoon' | 'lantern' | 'peepal' | 'jackfruit'

export const BANKS: readonly BankId[] = ['monsoon', 'lantern', 'peepal', 'jackfruit']

/** One of the ten settlement cycles of a day. Hours are on a 24-hour clock, and 24 is midnight. */
export interface Cycle {
  id: number
  fromHour: number
  toHour: number
}

/**
 * The ten cycles in which payments are settled, as of 18 September 2026 (ten since 1 August 2024). NPCI numbers the one
 * that opens at 21:00 first, so all ten in order run from one evening to the next. Two further cycles a day, for
 * disputes, are not listed.
 */
export const SETTLEMENT_CYCLES: readonly Cycle[] = [
  { id: 1, fromHour: 21, toHour: 24 },
  { id: 2, fromHour: 0, toHour: 5 },
  { id: 3, fromHour: 5, toHour: 7 },
  { id: 4, fromHour: 7, toHour: 9 },
  { id: 5, fromHour: 9, toHour: 11 },
  { id: 6, fromHour: 11, toHour: 13 },
  { id: 7, fromHour: 13, toHour: 15 },
  { id: 8, fromHour: 15, toHour: 17 },
  { id: 9, fromHour: 17, toHour: 19 },
  { id: 10, fromHour: 19, toHour: 21 },
]

/** One payment of figure 6's day. */
export interface DayPayment extends BankPayment<BankId> {
  /** Position in the day, from 1. */
  id: number
  /** The settlement cycle it falls in, 1 to 10. */
  cycle: number
  /** Minutes after midnight, 0 to 1439. Cycle 1 comes first in the list, although its minutes are the evening's. */
  minute: number
}

/** The seed of the day that figure 6 shows. */
export const DAY_SEED = 7
/** Payments in that day. */
export const DAY_COUNT = 200

// An entry that appears more often is picked more often. The mix is invented, to give the four banks unlike days.
const BUSY_CYCLES = [1, 1, 1, 2, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 9, 10, 10, 10, 10]
const PAYERS: BankId[] = ['monsoon', 'monsoon', 'monsoon', 'lantern', 'lantern', 'peepal', 'peepal', 'jackfruit']
const SHOPS: BankId[] = ['monsoon', 'monsoon', 'lantern', 'peepal', 'peepal', 'jackfruit', 'jackfruit', 'jackfruit']
const TOP_RUPEES = [60, 60, 250, 250, 900, 4000]

/**
 * Figure 6's dataset: a day of invented payments in whole rupees between the four banks, in the order they are sent.
 * The same seed always gives the same day. Every payment is approved and goes from one bank to a different one.
 */
export function dayOfPayments(seed: number = DAY_SEED, count: number = DAY_COUNT): DayPayment[] {
  const random = createRandom(seed)
  const payments = Array.from({ length: Math.max(0, Math.floor(count) || 0) }, () => {
    const from = random.pick(PAYERS)
    const to = random.pick(SHOPS.filter((bank) => bank !== from))
    const paise = random.int(10, random.pick(TOP_RUPEES)) * 100
    const cycle = SETTLEMENT_CYCLES[random.pick(BUSY_CYCLES) - 1]!
    return { from, to, paise, cycle: cycle.id, minute: random.int(cycle.fromHour * 60, cycle.toHour * 60 - 1) }
  })
  return payments
    .sort((a, b) => a.cycle - b.cycle || a.minute - b.minute)
    .map((payment, index) => ({ id: index + 1, ...payment }))
}
