/**
 * One UPI payment, the link that starts it, what each party can read, and settlement between banks.
 * `import * as upi from '@/lib/upi'`
 *
 * This library returns ids and numbers. The words for them belong in strings/en.ts, keyed by the ids.
 *
 * Figure 1, Follow one payment.
 *   Default: `run(SAMPLE_PAYMENT).start`, before anything is sent.
 *   Reader: sends, steps, or plays at real speed.
 *   Asks for: `steps` (17 hops, each with sender, receiver, message name and the state after it), `phases` for a
 *   shorter stepper, `MAIN_STATES` for a progress rail, and `stepAt(run, ms)` for the replay, whose
 *   timings are invented. `after`, `changedBetween`, `messagesBy`, `followVerdict` and `followCaption` say what the
 *   map marks and which words a step gets.
 *
 * Figure 2, Read the shop's code.
 *   Default: `toLink(SAMPLE_LINK)`.
 *   Reader: edits amount, name and address.
 *   Asks for: `link` for the QR encoder, `linkPieces` to label the pieces, `amountFixed` for the readout, `codeProblems`
 *   for the verdict on a bad edit, `CODE_LIMITS` for the inputs.
 *
 * Figure 3, Look up the address.
 *   Default: `visibility('app')`, the whole payment seen from your app.
 *   Reader: moves a lens over the actors, and steps through hops if the figure has a stepper.
 *   Asks for: `visibility(actor, hop)` for the fields shopAddress, shopName and shopAccount, and `reveal` for the text.
 *
 * Figure 4, Carry the PIN.
 *   Default: `visibility('app').pin`, a sealed box.
 *   Reader: types a PIN and moves the lens.
 *   Asks for: `visibility(actor, hop).pin`, `reveal(payment, 'pin', sight, typed)`, `pinProblem(typed)`, and
 *   `HOPS[sight.since].pinLockedFor` for whose key is on the box as it reaches that actor. The switch does open the
 *   PIN, and `HOPS.debitRequest.pinLockedFor` is the key it locks it with again.
 *
 * Figure 5, Break a hop.
 *   Default: `run(SAMPLE_PAYMENT, { fault: 'creditUnanswered' })`, which goes to pending.
 *   Reader: picks a hop and fail or stall, sends, and may pick how a silence ends.
 *   Asks for: `FAULTS` and `faultAt` for the controls, then `steps`, `wait`, `pendingAt`, `ending`, and `money`,
 *   `appShows` and `shopShows` on `end` for the verdict.
 *
 * Figure 6, Settle up.
 *   Default: `net([], BANKS)`, or a day already sent.
 *   Reader: sends the day, then settles.
 *   Asks for: `dayOfPayments()` once, `net(sentBy(day, passed), BANKS)` while sending, and `flows`, `banks`,
 *   `grossPaise` and `movedPaise` from the result. Filter the day by `cycle` to settle one cycle at a time,
 *   as banks do.
 */
export * from './hops'
export { visibility, reveal, pinProblem } from './visibility'
export type { Access, PinProblem, Sight, SightNote, Sights } from './visibility'
export * from './run'
export * from './telling'
export * from './link'
export * from './net'

export * from './shop-code'
export * from './look-up'
export * from './pin-card'
export * from './breaking'
export * from './settling'
