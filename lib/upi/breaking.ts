import type { MainHopId, Payment } from './hops'
import { faultAt, run, type Branch, type Ending, type FaultFacts, type FaultId, type Run, type Snapshot, type Step } from './run'
import { changedBetween, sayingOf, type Shown } from './telling'

// Figure 5: which hops a reader can break, which steps the replay of a broken payment goes through, and what the figure
// says about it. As in telling.ts, words are returned as keys.

/** The hops a reader can break, in the order of the payment. They are written out, and a test holds them to FAULTS. */
export const BREAKS = ['accountReply', 'debitReply', 'creditRequest', 'creditReply', 'payResult'] as const satisfies readonly MainHopId[]
export type BreakHop = (typeof BREAKS)[number]
export type BreakKind = FaultFacts['kind']

/** What a break does. Where only one of the two ways is documented, it is that one, whatever the reader had before. */
export function breakAt(hop: BreakHop, wanted: BreakKind): { fault: FaultId; kind: BreakKind } {
  const kind = faultAt(hop, wanted) ? wanted : wanted === 'fail' ? 'stall' : 'fail'
  return { fault: faultAt(hop, kind)!, kind }
}

/** The two ways in which a pending payment can end, out of the six in the library. */
export type LateEnding = Extract<Branch, 'creditedLate' | 'returnedLate'>

/** Where the figure is: as it was at first, with a break set and nothing sent, playing, or at the end of what was sent. */
export type BreakPhase = 'rest' | 'set' | 'sending' | 'done'

/**
 * A payment with a break in it, and the steps that one press plays. "Send payment" goes from your app's request, since
 * nothing before it can be broken, to the last step before the banks compare their records. Picking an ending plays the
 * rest. A replay has to stop on `last`: at the very end of its time `stepAt` is in the next step already.
 */
export function brokenPayment(payment: Payment, fault: FaultId, later: LateEnding | null) {
  const result = run(payment, { fault, branch: later ?? undefined })
  const { steps } = result
  const late = steps.findIndex(({ afterwards }) => afterwards)
  const first = later ? late : steps.findIndex(({ id }) => id === 'payRequest')
  const last = later || late < 0 ? steps.length - 1 : late - 1
  const startMs = steps[first]!.illustrativeStartMs
  const end = steps[last]!
  return { result, first, last, startMs, lengthMs: end.illustrativeStartMs + end.illustrativeMs - startMs }
}

/** The figure's verdict. While a late record is on its way the payment is still pending. */
export function breakVerdict(phase: BreakPhase, { pendingAt, ending }: Run, later: LateEnding | null) {
  if (phase === 'set') return 'set'
  if (phase === 'sending' && !later) return 'sending'
  if (pendingAt !== null && (!later || phase === 'sending')) return 'pending'
  // Every payment here has a fault, and its amount is a good one. The test finds no other ending.
  return ending as Exclude<Ending, 'paid' | 'notSent'>
}

/** The figure's caption: what the break will do, that a replay is running, or what came of it. */
export const breakCaption = (phase: BreakPhase, fault: FaultId, later: LateEnding | null) =>
  phase === 'set' ? (`before ${fault}` as const) : phase === 'sending' ? 'sending' : (later ?? fault)

/** What the break has done to its hop by a step: 'ok' until the payment gets there. */
export const brokenBy = ({ steps }: Run, hop: BreakHop, at: number): Step['outcome'] =>
  steps.slice(0, at + 1).find(({ id }) => id === hop)?.outcome ?? 'ok'

/** How far the waits of a broken payment have got by a step: each silence with a published limit, or why there is none. */
export function waitsBy({ steps }: Run, at: number) {
  const reached = steps.slice(0, at + 1)
  const waits = reached.flatMap(({ id, wait }) => (wait ? [{ id: id as WaitedHop, ...wait }] : []))
  const broken = reached.find(({ outcome }) => outcome !== 'ok')
  return { waits, none: broken && !waits.length ? (sayingOf(broken) as 'refused' | 'silent' | 'unreachable') : null }
}

/** The answers that somebody waits a published time for. */
export type WaitedHop = 'debitReply' | 'debitCheckReply' | 'creditReply' | 'creditCheckReply' | 'creditUndoReply' | 'payResult'

/**
 * Whether there is a message to draw on its way. When a bank is silent nobody can say whether it ever answered, so there
 * is none; a request that can't be delivered and a result that got lost were both sent.
 */
export const isSent = (step: Step) => step.message !== null && sayingOf(step) !== 'silent'

/**
 * The one thing on the map to mark when the state has gone from one moment to another. A shop that has heard of a failure
 * is never it, because it shows its cross.
 */
export const markBetween = (before: Snapshot, now: Snapshot): Shown | undefined =>
  changedBetween(before, now).find((key) => key !== 'shopShows' || now.shopShows !== 'failed')
