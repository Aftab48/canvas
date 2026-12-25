import {
  ACTORS,
  APP_FIRST_CHECK_S,
  CHECK_TIMEOUT_S,
  CREDIT_TIMEOUT_S,
  DEBIT_TIMEOUT_S,
  HOPS,
  REVERSAL_TIMEOUT_S,
  type Actor,
  type HopFacts,
  type HopId,
  type MainHopId,
  type Payment,
  type PhaseId,
} from './hops'
import { sightsWhen, type Sights } from './visibility'

/**
 * Where the payment stands in the switch's books. The first seven are the payment that works, in order.
 * - `failed`: over, and no money moved.
 * - `reversalRequested`: your bank has been asked to put the money back.
 * - `reversed`: over, and the money is back in your account.
 * - `deemedApproved`: the shop's bank never gave a usable answer. The payment is treated as passed and is settled
 *   between the banks, but nobody has confirmed the credit. It shows as pending, unless `sameShopBank` is set.
 * - `creditedLate`: over. The shop's bank confirmed the credit afterwards.
 */
export type PaymentState =
  | 'created'
  | 'addressResolved'
  | 'debitRequested'
  | 'debited'
  | 'creditRequested'
  | 'credited'
  | 'confirmed'
  | 'failed'
  | 'reversalRequested'
  | 'reversed'
  | 'deemedApproved'
  | 'creditedLate'

/** The states of a payment that works, in order, for a progress rail. */
export const MAIN_STATES: readonly PaymentState[] = [
  'created',
  'addressResolved',
  'debitRequested',
  'debited',
  'creditRequested',
  'credited',
  'confirmed',
]

/**
 * Where the money is, as far as the switch has been told.
 * - `yours`: never left your account.
 * - `unknown`: your bank was asked to take it and has not answered.
 * - `taken`: out of your account, with no word that the shop has it.
 * - `shops`: in the shop's account.
 * - `returned`: taken, then put back.
 */
export type Money = 'yours' | 'unknown' | 'taken' | 'shops' | 'returned'

/**
 * What your app shows. `ready` before the scan, `lookingUp` until the name comes back, `payeeName` while it shows
 * the checked name and asks for the PIN, `waiting` until there is news, then `paid`, `failed`, `pending` or `returned`.
 */
export type AppShows = 'ready' | 'lookingUp' | 'payeeName' | 'waiting' | 'paid' | 'failed' | 'pending' | 'returned'

/** What the shop's side has been told. The speaker in the essay's opening speaks when this turns to `paid`. */
export type ShopShows = 'waiting' | 'paid' | 'failed' | 'pending'

/** Everything true at one moment of a payment. */
export interface Snapshot {
  state: PaymentState
  money: Money
  /** Change in your balance so far, in paise: 0 or minus the amount. Null while nobody but your bank knows. */
  yourChangePaise: number | null
  /** Change in the shop's balance so far, in paise: 0 or the amount. Null while nobody but the shop's bank knows. */
  shopChangePaise: number | null
  appShows: AppShows
  shopShows: ShopShows
  /** What each actor has been able to read by now. Figures 3 and 4 are views over this. */
  sees: Readonly<Record<Actor, Sights>>
}

/**
 * NPCI's own code behind an answer, or, for `RB`, behind the switch's decision when no answer came.
 * - `00`: approved, or reversal done.
 * - `ND`: nothing to give back, because your account was never debited. NPCI words it as declining the reversal, but it
 *   settles the matter, so the hop counts as `ok`.
 * - `NC`: no credit was given.
 * - `CS`: asked to undo the credit, the shop's bank says that it did credit, so the payment stands.
 * - `RB`: deemed approved. This is the code in the settlement file; the message to the apps says DEEMED.
 * - `TCC`: the shop's bank confirms the credit afterwards.
 * - `RET`: the shop's bank returns the money.
 */
export type AnswerCode = '00' | 'ND' | 'NC' | 'CS' | 'RB' | 'TCC' | 'RET'

/** One hop as it went in one payment, plus the snapshot just after it, including any wait. */
export interface Step extends HopFacts, Snapshot {
  id: HopId
  /** Only `result` when the answer is no. On a silent hop, what the message would have brought. */
  carries: HopFacts['carries']
  /** `ok`: arrived. `refused`: arrived, and the answer is no. `silent`: never arrived. */
  outcome: 'ok' | 'refused' | 'silent'
  code: AnswerCode | null
  /**
   * How long the receiver of a silent hop waits before it acts. `atMost` is the longest wait allowed and `atLeast` is
   * the shortest: neither is a measured time. The `atLeast` minute runs from sending the payment, not from the loss.
   * Null on hops that arrive, and on a silent hop with no published limit. Do not add these up into a total: NPCI
   * publishes none.
   */
  wait: { seconds: number; limit: 'atMost' | 'atLeast' } | null
  /** True for what happens hours or days afterwards, once the banks have compared their records. */
  afterwards: boolean
  /** Invented start time for the "real speed" replay, in milliseconds from the scan. */
  illustrativeStartMs: number
}

/**
 * The faults a reader can cause, as documented.
 * - `addressRefused`, `addressUnanswered`: the shop's payment bank does not say which account to pay.
 * - `debitDeclined`: your bank says no (wrong PIN, not enough money).
 * - `debitUnanswered`: your bank goes silent after being asked to take the money.
 * - `bankUnreachable`: the credit request cannot be delivered to the shop's bank.
 * - `creditDeclined`: the shop's bank says no.
 * - `creditUnanswered`: the shop's bank goes silent after being asked to add the money.
 * - `noticeLost`: the payment works, but the result never reaches your app.
 */
export type FaultId =
  | 'addressRefused'
  | 'addressUnanswered'
  | 'debitDeclined'
  | 'debitUnanswered'
  | 'bankUnreachable'
  | 'creditDeclined'
  | 'creditUnanswered'
  | 'noticeLost'

/**
 * How a silence is settled.
 *
 * For `debitUnanswered`: `neverDebited` (your bank had not taken the money) or `debitUndone` (it had, and puts it
 * back).
 *
 * For `creditUnanswered`, from the last chance to the first:
 * - `creditedLate`, `returnedLate`: the shop's bank stays silent, the payment is deemed approved and shows as pending,
 *   and later the bank confirms the credit or sends the money back.
 * - `undoSaysCredited`, `undoSaysNotCredited`: it answers when asked to undo the credit.
 * - `checkSaysCredited`, `checkSaysDeclined`: it answers the status check.
 */
export type Branch =
  | 'neverDebited'
  | 'debitUndone'
  | 'creditedLate'
  | 'returnedLate'
  | 'undoSaysCredited'
  | 'undoSaysNotCredited'
  | 'checkSaysCredited'
  | 'checkSaysDeclined'

/** Where a fault strikes, how, and which endings it can have. */
export interface FaultFacts {
  hop: MainHopId
  /** `fail`: a clear no. `stall`: silence. */
  kind: 'fail' | 'stall'
  /** Endings the reader can choose between, default first. Empty when there is only one. */
  branches: readonly Branch[]
}

/** Every fault, in hop order. Figure 5 builds its controls from this. */
export const FAULTS: Readonly<Record<FaultId, FaultFacts>> = {
  addressRefused: { hop: 'accountReply', kind: 'fail', branches: [] },
  addressUnanswered: { hop: 'accountReply', kind: 'stall', branches: [] },
  debitDeclined: { hop: 'debitReply', kind: 'fail', branches: [] },
  debitUnanswered: { hop: 'debitReply', kind: 'stall', branches: ['neverDebited', 'debitUndone'] },
  bankUnreachable: { hop: 'creditRequest', kind: 'fail', branches: [] },
  creditDeclined: { hop: 'creditReply', kind: 'fail', branches: [] },
  creditUnanswered: {
    hop: 'creditReply',
    kind: 'stall',
    branches: [
      'creditedLate',
      'returnedLate',
      'undoSaysCredited',
      'undoSaysNotCredited',
      'checkSaysCredited',
      'checkSaysDeclined',
    ],
  },
  noticeLost: { hop: 'payResult', kind: 'stall', branches: [] },
}

/** The fault for a hop the reader picked and what they did to it, or null when none is documented there. */
export function faultAt(hop: HopId, kind: FaultFacts['kind']): FaultId | null {
  const ids = Object.keys(FAULTS) as FaultId[]
  return ids.find((id) => FAULTS[id].hop === hop && FAULTS[id].kind === kind) ?? null
}

/**
 * How the payment ended, for the verdict line.
 * - `paid`: it worked.
 * - `confirmedLate`: it worked, and your app found out late.
 * - `failed`: no money moved.
 * - `returned`: money was taken and put back within the same exchange.
 * - `creditedLate`, `returnedLate`: it was deemed approved first, then settled one way or the other.
 * - `notSent`: the payment was not valid, see `problem`.
 */
export type Ending = 'paid' | 'confirmedLate' | 'failed' | 'returned' | 'creditedLate' | 'returnedLate' | 'notSent'

/** What goes wrong in a run. Leave it out for a payment that works. */
export interface RunOptions {
  fault?: FaultId | null
  /** How the fault is settled. Ignored, in favour of the fault's first branch, when it does not belong to the fault. */
  branch?: Branch
  /**
   * True when one bank is both the shop's payment bank and its account bank. Its one effect, in force since
   * 30 June 2025: a deemed approval is reported to both sides as plain success, so nobody sees "pending".
   */
  sameShopBank?: boolean
}

/** One whole payment, ready to step through. */
export interface Run {
  /** `amount` when the amount is not a whole number of paise above zero. Then `steps` is empty and nothing was sent. */
  problem: 'amount' | null
  fault: FaultId | null
  /** The branch taken, or null when the fault has only one ending. */
  branch: Branch | null
  /** Before the first hop: the default state of figure 1. */
  start: Snapshot
  /**
   * The hops in order. The payment that works has 17. NPCI's documents disagree on which of `payResult` and
   * `shopNotice` goes first, so the order of those two must not be stated as a fact.
   */
  steps: readonly Step[]
  /**
   * Runs of neighbouring steps with the same phase, as positions in `steps`, for a shorter stepper. After some faults a
   * phase comes back later in the run, so `id` is not unique here; `first` is.
   */
  phases: readonly { id: PhaseId; first: number; last: number }[]
  /** After the last hop. */
  end: Snapshot
  ending: Ending
  /** Position of the step at which the payment becomes deemed approved, or null when it never does. */
  pendingAt: number | null
  /** Invented length of the whole replay in milliseconds. */
  illustrativeTotalMs: number
}

type Change = Partial<Omit<Snapshot, 'sees'>>
type How = Partial<Pick<Step, 'outcome' | 'code' | 'wait'>>

/**
 * Sends one payment and returns every hop with the state just after it. Pure: the same input gives the same result.
 * Serves figure 1 (no options) and figure 5 (with a fault). It never throws; an unusable amount gives `problem`.
 */
export function run(payment: Payment, options: RunOptions = {}): Run {
  const fault = options.fault ?? null
  const branches = fault ? FAULTS[fault].branches : []
  const branch = branches.find((one) => one === options.branch) ?? branches[0] ?? null
  const amount = payment.amountPaise

  const arrived = new Set<HopId>()
  const seesNow = () => {
    const sees = {} as Record<Actor, Sights>
    for (const actor of ACTORS) sees[actor] = sightsWhen(actor, (hop) => arrived.has(hop))
    return sees
  }
  const start: Snapshot = {
    state: 'created',
    money: 'yours',
    yourChangePaise: 0,
    shopChangePaise: 0,
    appShows: 'ready',
    shopShows: 'waiting',
    sees: seesNow(),
  }

  const steps: Step[] = []
  let now = start
  let clock = 0
  let afterwards = false

  const finish = (ending: Ending, problem: Run['problem'] = null): Run => {
    const phases: { id: PhaseId; first: number; last: number }[] = []
    steps.forEach(({ phase }, index) => {
      const open = phases.at(-1)
      if (open?.id === phase) open.last = index
      else phases.push({ id: phase, first: index, last: index })
    })
    const pendingAt = steps.findIndex((step) => step.state === 'deemedApproved')
    return {
      problem,
      fault,
      branch,
      start,
      steps,
      phases,
      end: now,
      ending,
      pendingAt: pendingAt < 0 ? null : pendingAt,
      illustrativeTotalMs: clock,
    }
  }
  if (!Number.isSafeInteger(amount) || amount <= 0) return finish('notSent', 'amount')

  const go = (id: HopId, change: Change = {}, { outcome = 'ok', code = null, wait = null }: How = {}) => {
    // A refusal arrives, but without what the hop would have carried.
    if (outcome === 'ok') arrived.add(id)
    now = { ...now, ...change, sees: outcome === 'ok' ? seesNow() : now.sees }
    const carries: Step['carries'] = outcome === 'refused' ? ['result'] : HOPS[id].carries
    steps.push({ ...HOPS[id], ...now, id, carries, outcome, code, wait, afterwards, illustrativeStartMs: clock })
    clock += HOPS[id].illustrativeMs
  }
  const atMost = (seconds: number): How => ({ outcome: 'silent', wait: { seconds, limit: 'atMost' } })

  const taken: Change = { money: 'taken', yourChangePaise: -amount }
  const inShop: Change = { money: 'shops', shopChangePaise: amount }
  const putBack: Change = { state: 'reversed', money: 'returned', yourChangePaise: 0, shopChangePaise: 0 }

  const decline = (tellShop: boolean) => {
    go('payDeclined')
    if (tellShop) go('shopDeclined', { shopShows: 'failed' })
    go('failedScreen', { appShows: 'failed' })
  }
  const reverseDebit = () => {
    go('debitReversal', { state: 'reversalRequested' })
    go('debitReversalReply', putBack, { code: '00' })
  }
  const reverseAndDecline = () => {
    reverseDebit()
    decline(true)
    return finish('returned')
  }
  const confirm = (state: PaymentState) => {
    go('payResult', { state })
    go('shopNotice', { shopShows: 'paid' })
    go('shopAck')
    go('paidScreen', { appShows: 'paid' })
  }

  go('scan', { appShows: 'lookingUp' })
  go('nameAsk')
  go('nameAskShop')
  go('nameReply')
  go('nameReplyApp', { appShows: 'payeeName' })
  go('pin', { appShows: 'waiting' })
  go('payRequest')
  go('accountAsk')

  if (fault === 'addressRefused' || fault === 'addressUnanswered') {
    // No limit is published for this answer: the ten seconds in the notes are for the earlier address check.
    go('accountReply', { state: 'failed' }, { outcome: fault === 'addressRefused' ? 'refused' : 'silent' })
    decline(false)
    return finish('failed')
  }
  go('accountReply', { state: 'addressResolved' })
  go('debitRequest', { state: 'debitRequested' })

  if (fault === 'debitDeclined') {
    go('debitReply', { state: 'failed' }, { outcome: 'refused' })
    decline(true)
    return finish('failed')
  }
  if (fault === 'debitUnanswered') {
    go('debitReply', { money: 'unknown', yourChangePaise: null }, atMost(DEBIT_TIMEOUT_S))
    go('debitCheck')
    go('debitCheckReply', {}, atMost(CHECK_TIMEOUT_S))
    if (branch === 'debitUndone') return reverseAndDecline()
    go('debitReversal', { state: 'reversalRequested' })
    go('debitReversalReply', { state: 'failed', money: 'yours', yourChangePaise: 0 }, { code: 'ND' })
    decline(true)
    return finish('failed')
  }
  go('debitReply', { ...taken, state: 'debited' }, { code: '00' })

  if (fault === 'bankUnreachable') {
    // The switch treats a failed connection as a refusal: no status check and no undo for the bank it cannot reach.
    go('creditRequest', {}, { outcome: 'silent' })
    return reverseAndDecline()
  }
  go('creditRequest', { state: 'creditRequested' })

  if (fault === 'creditDeclined') {
    go('creditReply', {}, { outcome: 'refused' })
    return reverseAndDecline()
  }
  if (fault === 'creditUnanswered') {
    go('creditReply', { shopChangePaise: null }, atMost(CREDIT_TIMEOUT_S))
    go('creditCheck')
    if (branch === 'checkSaysCredited') {
      go('creditCheckReply', { ...inShop, state: 'credited' }, { code: '00' })
      confirm('confirmed')
      return finish('paid')
    }
    if (branch === 'checkSaysDeclined') {
      go('creditCheckReply', { shopChangePaise: 0 }, { outcome: 'refused' })
      return reverseAndDecline()
    }
    go('creditCheckReply', {}, atMost(CHECK_TIMEOUT_S))
    go('creditUndo')
    if (branch === 'undoSaysCredited') {
      go('creditUndoReply', { ...inShop, state: 'credited' }, { code: 'CS' })
      confirm('confirmed')
      return finish('paid')
    }
    if (branch === 'undoSaysNotCredited') {
      go('creditUndoReply', { shopChangePaise: 0 }, { code: 'NC' })
      return reverseAndDecline()
    }
    go('creditUndoReply', { state: 'deemedApproved' }, { ...atMost(REVERSAL_TIMEOUT_S), code: 'RB' })
    if (options.sameShopBank) confirm('deemedApproved')
    else {
      go('pendingResult')
      go('shopPending', { shopShows: 'pending' })
      go('pendingScreen', { appShows: 'pending' })
    }
    afterwards = true
    if (branch === 'returnedLate') {
      go('lateReturn', { shopChangePaise: 0, shopShows: 'failed' }, { code: 'RET' })
      reverseDebit()
      go('updatedScreen', { appShows: 'returned' })
      return finish('returnedLate')
    }
    go('lateCredit', { ...inShop, state: 'creditedLate', shopShows: 'paid' }, { code: 'TCC' })
    // Told "paid" at the time, the reader has nothing new to see.
    if (!options.sameShopBank) go('updatedScreen', { appShows: 'paid' })
    return finish('creditedLate')
  }
  go('creditReply', { ...inShop, state: 'credited' }, { code: '00' })

  if (fault === 'noticeLost') {
    // The shop hears at once. It comes first here so that it does not seem to wait for your app's minute.
    go('shopNotice', { shopShows: 'paid' })
    go('shopAck')
    go('payResult', {}, { outcome: 'silent', wait: { seconds: APP_FIRST_CHECK_S, limit: 'atLeast' } })
    go('appCheck')
    go('appCheckReply', { state: 'confirmed' })
    go('paidScreen', { appShows: 'paid' })
    return finish('confirmedLate')
  }
  confirm('confirmed')
  return finish('paid')
}

/**
 * Which step is under way in a "real speed" replay, `elapsedMs` milliseconds after it began, and how far along it is
 * from 0 to 1. Before the start it is step 0 at 0, after the end the last step at 1. `index` is -1 when nothing was
 * sent. Cheap enough to call on every frame. The timings are invented: see `illustrativeMs`.
 */
export function stepAt({ steps }: Run, elapsedMs: number): { index: number; progress: number } {
  const index = Math.max(0, steps.findLastIndex((step) => step.illustrativeStartMs <= elapsedMs))
  const step = steps[index]
  if (!step) return { index: -1, progress: 0 }
  const progress = (elapsedMs - step.illustrativeStartMs) / step.illustrativeMs
  return { index, progress: Math.min(1, Math.max(0, progress || 0)) }
}
