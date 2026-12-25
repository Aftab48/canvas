import { FIELDS, MAIN_HOPS, toRupees, type Actor, type Field, type HopId, type MainHopId, type Payment } from './hops'

/**
 * How much of a field an actor can read.
 * - `reads`: documented as readable.
 * - `masked`: gets part of it, with the rest hidden.
 * - `sealed`: holds it, but locked with a key it does not have.
 * - `unconfirmed`: no public document settles it. Show it as an open question, or leave it out. Never show it as "no".
 * - `notYet`: nothing has reached this actor so far. `later` says what it will get.
 * - `no`: the messages and rules have no place for it.
 */
export type Access = 'reads' | 'masked' | 'sealed' | 'unconfirmed' | 'notYet' | 'no'

/**
 * A reason or limit that belongs beside the plain answer, for a footnote or readout.
 * - `appShowsLastFour`: at most the last four digits may be shown to you.
 * - `notNeeded`: your app can pay without the shop's account number. Whether it is ever told is not settled.
 * - `inferred`: not stated in a document; follows from the bank holding the account.
 * - `appBankKeepsDetails`: the app gets the number masked, and the bank behind the app stores the details.
 * - `orReference`: the message may hold your bank's reference in place of the number.
 * - `inCodeOrTyped`: the amount comes from the code, or you type it if the code has none.
 * - `typedIt`: you typed the PIN.
 * - `opensAndRelocks`: the switch opens the PIN and locks it again with your bank's key, as NPCI's published
 *   guidelines (2016) describe it.
 * - `opensAndChecks`: your bank opens the PIN and is the only party that checks whether it is right.
 */
export type SightNote =
  | 'appShowsLastFour'
  | 'notNeeded'
  | 'inferred'
  | 'appBankKeepsDetails'
  | 'orReference'
  | 'inCodeOrTyped'
  | 'typedIt'
  | 'opensAndRelocks'
  | 'opensAndChecks'

/** What one actor can read of one field at one moment. */
export interface Sight {
  access: Access
  note: SightNote | null
  /** The hop that brings the field to this actor, or null when no hop does: it knew all along, or never learns. */
  since: MainHopId | null
  /** What `access` becomes once `since` has arrived. The same as `access` when nothing is still to come. */
  later: Exclude<Access, 'notYet'>
}

/** What one actor can read of every field. */
export type Sights = Readonly<Record<Field, Sight>>

type Rule = readonly [access: Exclude<Access, 'notYet'>, since?: MainHopId | null, note?: SightNote]

// The table "What each party can read" in the research notes, cell by cell.
const RULES: Readonly<Record<Field, Readonly<Record<Actor, Rule>>>> = {
  shopAddress: {
    you: ['reads', 'scan'],
    app: ['reads', 'scan'],
    switch: ['reads', 'nameAsk'],
    yourBank: ['unconfirmed'],
    theirBank: ['unconfirmed'],
    shopApp: ['reads'],
  },
  shopName: {
    // The app must show the name the bank side sends back, not the one in the code, so you read it at that point.
    you: ['reads', 'nameReplyApp'],
    app: ['reads', 'scan'],
    switch: ['reads', 'nameReply'],
    yourBank: ['unconfirmed'],
    theirBank: ['reads', null, 'inferred'],
    shopApp: ['reads'],
  },
  shopAccount: {
    you: ['no', null, 'appShowsLastFour'],
    app: ['unconfirmed', null, 'notNeeded'],
    switch: ['reads', 'accountReply'],
    yourBank: ['unconfirmed'],
    theirBank: ['reads', 'creditRequest'],
    shopApp: ['reads'],
  },
  // ReqValAdd also has a place for the payer's address (API specification 1.2, section 5.6.7). Whether it is filled in is
  // not settled, so do not say that the switch or the shop's side first learns your address at the hops below.
  yourAddress: {
    you: ['reads'],
    app: ['reads'],
    switch: ['reads', 'payRequest'],
    yourBank: ['unconfirmed'],
    theirBank: ['unconfirmed'],
    shopApp: ['reads', 'accountAsk'],
  },
  yourAccount: {
    you: ['reads'],
    app: ['masked', null, 'appBankKeepsDetails'],
    switch: ['reads', 'payRequest', 'orReference'],
    yourBank: ['reads'],
    theirBank: ['unconfirmed'],
    shopApp: ['no'],
  },
  amount: {
    you: ['reads', 'scan', 'inCodeOrTyped'],
    app: ['reads', 'scan', 'inCodeOrTyped'],
    switch: ['reads', 'payRequest'],
    yourBank: ['reads', 'debitRequest'],
    theirBank: ['reads', 'creditRequest'],
    shopApp: ['reads', 'accountAsk'],
  },
  pin: {
    you: ['reads', 'pin', 'typedIt'],
    app: ['sealed', 'pin'],
    switch: ['reads', 'payRequest', 'opensAndRelocks'],
    yourBank: ['reads', 'debitRequest', 'opensAndChecks'],
    theirBank: ['no'],
    shopApp: ['no'],
  },
}

/** `run` uses this for payments that stop early: a hop that never arrived teaches nobody anything. */
export function sightsWhen(actor: Actor, hasArrived: (hop: HopId) => boolean): Sights {
  const sights = {} as Record<Field, Sight>
  for (const field of FIELDS) {
    const [later, since = null, note = null] = RULES[field][actor]
    sights[field] = { access: since && !hasArrived(since) ? 'notYet' : later, note, since, later }
  }
  return sights
}

/**
 * What an actor can read, field by field, in a payment that works. Figures 3 and 4 are views over this: the lens
 * picks the actor, and a stepper (if there is one) picks the moment.
 *
 * The answer is cumulative: "has been able to read by now". So the switch still counts as having read the PIN at the
 * end, although it only held it open between `payRequest` and `debitRequest`.
 *
 * @param at The last hop that has arrived, `start` for before the scan, or `end` (the default) for the whole payment.
 *   For a payment with a fault, read `sees` on the steps of `run` instead.
 */
export function visibility(actor: Actor, at: MainHopId | 'start' | 'end' = 'end'): Sights {
  const last = at === 'end' ? MAIN_HOPS.length : (MAIN_HOPS as readonly string[]).indexOf(at)
  return sightsWhen(actor, (hop) => (MAIN_HOPS as readonly string[]).indexOf(hop) <= last)
}

/**
 * The text a lens shows for a field: the whole value when it is readable, the last four digits when it is masked
 * (draw the hidden part yourself), and null when there is nothing the actor can read. The amount comes in rupees.
 *
 * @param pin What the reader has typed in figure 4. It is not part of the payment and is never stored. While nothing is
 *   typed, a PIN that can be read gives an empty string, not null.
 */
export function reveal(payment: Payment, field: Field, sight: Sight, pin = ''): string | null {
  if (sight.access !== 'reads' && sight.access !== 'masked') return null
  const value = field === 'pin' ? pin : field === 'amount' ? toRupees(payment.amountPaise) : payment[field]
  return sight.access === 'masked' ? value.slice(-4) : value
}

/** Why a typed PIN is not ready to send. `length` covers everything other than exactly 4 or 6 digits. */
export type PinProblem = 'empty' | 'notDigits' | 'length'

/** Checks the shape of the PIN typed in figure 4: 4 or 6 digits. Null means it can be sent. */
export function pinProblem(pin: string): PinProblem | null {
  if (pin === '') return 'empty'
  if (!/^\d+$/.test(pin)) return 'notDigits'
  return pin.length === 4 || pin.length === 6 ? null : 'length'
}
