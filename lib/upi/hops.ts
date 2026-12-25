/**
 * The parties, the hops and the documented constants of one UPI payment. The message names and the handling of the PIN
 * come from NPCI documents of 2016 and 2017; the current ones go to member banks and are not public. The time limits
 * are from NPCI's circular of 18 September 2026, the single status check from its circular of 5 March 2021, and the
 * deadlines for returning money from the RBI's rules of 20 September 2019.
 */

/**
 * The six parties. Reader's name and official term:
 * - `you`: the payer.
 * - `app`: your app and the bank behind it (UPI app or TPAP, plus Payer PSP). The bank sends the messages.
 * - `switch`: NPCI's UPI switch.
 * - `yourBank`: Remitter Bank.
 * - `theirBank`: Beneficiary Bank.
 * - `shopApp`: the shop's payment bank (Payee PSP). It holds the address book; the shop's phone app does not.
 *
 * In real life one bank can play two of these parts. This is NPCI's four-party push model, with all four separate.
 */
export type Actor = 'you' | 'app' | 'switch' | 'yourBank' | 'theirBank' | 'shopApp'

/** Every actor, in a fixed order. Use it to lay out figures 1, 3, 4 and 5. */
export const ACTORS: readonly Actor[] = ['you', 'app', 'switch', 'yourBank', 'theirBank', 'shopApp']

/** The seven facts the lens figures ask about. `shop...` is the payee's, `your...` is the payer's. */
export type Field = 'shopAddress' | 'shopName' | 'shopAccount' | 'yourAddress' | 'yourAccount' | 'amount' | 'pin'

/** Every field, in a fixed order. */
export const FIELDS: readonly Field[] = [
  'shopAddress',
  'shopName',
  'shopAccount',
  'yourAddress',
  'yourAccount',
  'amount',
  'pin',
]

/** Something a message carries: one of the fields, or one of three things no lens figure asks about. */
export type Item = Field | 'yourName' | 'result' | 'approvalNumber'

/** The 17 hops of a payment that works, in order. */
export type MainHopId =
  | 'scan'
  | 'nameAsk'
  | 'nameAskShop'
  | 'nameReply'
  | 'nameReplyApp'
  | 'pin'
  | 'payRequest'
  | 'accountAsk'
  | 'accountReply'
  | 'debitRequest'
  | 'debitReply'
  | 'creditRequest'
  | 'creditReply'
  | 'payResult'
  | 'shopNotice'
  | 'shopAck'
  | 'paidScreen'

/** Hops that only happen when something has gone wrong. */
export type RecoveryHopId =
  | 'debitCheck'
  | 'debitCheckReply'
  | 'creditCheck'
  | 'creditCheckReply'
  | 'creditUndo'
  | 'creditUndoReply'
  | 'debitReversal'
  | 'debitReversalReply'
  | 'payDeclined'
  | 'shopDeclined'
  | 'failedScreen'
  | 'pendingResult'
  | 'shopPending'
  | 'pendingScreen'
  | 'appCheck'
  | 'appCheckReply'
  | 'lateCredit'
  | 'lateReturn'
  | 'updatedScreen'

/** Stable id of a hop. Look the plain-words label up by it in strings/en.ts. */
export type HopId = MainHopId | RecoveryHopId

/** Official NPCI message names. There is one ReqPay message with a type, not a separate message for each leg. */
export type MessageName =
  | 'ReqValAdd'
  | 'RespValAdd'
  | 'ReqPay'
  | 'RespPay'
  | 'ReqAuthDetails'
  | 'RespAuthDetails'
  | 'ReqTxnConfirmation'
  | 'RespTxnConfirmation'
  | 'ReqChkTxn'
  | 'RespChkTxn'

/** The type inside a ReqPay or RespPay. */
export type PayType = 'PAY' | 'DEBIT' | 'CREDIT' | 'REVERSAL'

/**
 * Groups of hops, for a figure that needs fewer stops than one per message: `name` folds the four look-up hops into
 * one step, for example. `check`, `undo` and `late` appear only after a fault.
 */
export type PhaseId =
  | 'scan'
  | 'name'
  | 'pin'
  | 'request'
  | 'account'
  | 'debit'
  | 'credit'
  | 'result'
  | 'check'
  | 'undo'
  | 'late'

/** What is always true of a hop, whatever happens in a particular payment. */
export interface HopFacts {
  from: Actor
  to: Actor
  /** Null where nothing official crosses the network under a name: a scan, a screen, or a later bank record. */
  message: MessageName | null
  /** Null for every message other than ReqPay and RespPay. */
  type: PayType | null
  phase: PhaseId
  /**
   * What matters here of what the message holds, not every element of it, so never state that a message carries
   * nothing else. On recovery hops an empty list means "not looked up". A `pin` is always locked: see `pinLockedFor`.
   */
  carries: readonly Item[]
  /** Whose key the PIN is locked with on this hop, or null when the hop has no PIN. */
  pinLockedFor: 'switch' | 'yourBank' | null
  /** Invented length for the "real speed" replay, in milliseconds. NPCI publishes no timings for single hops. */
  illustrativeMs: number
}

/** The 17 hops of a payment that works, in order. A figure can use it to lay out the whole route before it runs. */
export const MAIN_HOPS: readonly MainHopId[] = [
  'scan',
  'nameAsk',
  'nameAskShop',
  'nameReply',
  'nameReplyApp',
  'pin',
  'payRequest',
  'accountAsk',
  'accountReply',
  'debitRequest',
  'debitReply',
  'creditRequest',
  'creditReply',
  'payResult',
  'shopNotice',
  'shopAck',
  'paidScreen',
]

// Plain literals only: a call here would stop the bundler dropping this table from figures that do not use it.
// `payRequest` to `shopNotice` add up to 2,000 ms, the two seconds of the essay's opening.
/** Facts about every hop, by id. `run` copies them into each step, so figures seldom need this directly. */
export const HOPS: Readonly<Record<HopId, HopFacts>> = {
  // The payment that works. nameAsk to nameReplyApp: the message names are official, the route by way of the switch is inferred.
  scan: { from: 'you', to: 'app', message: null, type: null, phase: 'scan', carries: ['shopAddress', 'shopName', 'amount'], pinLockedFor: null, illustrativeMs: 600 },
  nameAsk: { from: 'app', to: 'switch', message: 'ReqValAdd', type: null, phase: 'name', carries: ['shopAddress'], pinLockedFor: null, illustrativeMs: 150 },
  nameAskShop: { from: 'switch', to: 'shopApp', message: 'ReqValAdd', type: null, phase: 'name', carries: ['shopAddress'], pinLockedFor: null, illustrativeMs: 150 },
  nameReply: { from: 'shopApp', to: 'switch', message: 'RespValAdd', type: null, phase: 'name', carries: ['shopName'], pinLockedFor: null, illustrativeMs: 150 },
  nameReplyApp: { from: 'switch', to: 'app', message: 'RespValAdd', type: null, phase: 'name', carries: ['shopName'], pinLockedFor: null, illustrativeMs: 150 },
  pin: { from: 'you', to: 'app', message: null, type: null, phase: 'pin', carries: ['pin'], pinLockedFor: 'switch', illustrativeMs: 1500 },
  payRequest: { from: 'app', to: 'switch', message: 'ReqPay', type: 'PAY', phase: 'request', carries: ['yourAddress', 'yourAccount', 'shopAddress', 'amount', 'pin'], pinLockedFor: 'switch', illustrativeMs: 200 },
  accountAsk: { from: 'switch', to: 'shopApp', message: 'ReqAuthDetails', type: null, phase: 'account', carries: ['shopAddress', 'yourAddress', 'yourName', 'amount'], pinLockedFor: null, illustrativeMs: 150 },
  accountReply: { from: 'shopApp', to: 'switch', message: 'RespAuthDetails', type: null, phase: 'account', carries: ['shopAccount'], pinLockedFor: null, illustrativeMs: 200 },
  debitRequest: { from: 'switch', to: 'yourBank', message: 'ReqPay', type: 'DEBIT', phase: 'debit', carries: ['yourAccount', 'amount', 'pin'], pinLockedFor: 'yourBank', illustrativeMs: 150 },
  debitReply: { from: 'yourBank', to: 'switch', message: 'RespPay', type: 'DEBIT', phase: 'debit', carries: ['result', 'approvalNumber'], pinLockedFor: null, illustrativeMs: 450 },
  creditRequest: { from: 'switch', to: 'theirBank', message: 'ReqPay', type: 'CREDIT', phase: 'credit', carries: ['shopAccount', 'amount'], pinLockedFor: null, illustrativeMs: 150 },
  creditReply: { from: 'theirBank', to: 'switch', message: 'RespPay', type: 'CREDIT', phase: 'credit', carries: ['result', 'approvalNumber'], pinLockedFor: null, illustrativeMs: 400 },
  payResult: { from: 'switch', to: 'app', message: 'RespPay', type: 'PAY', phase: 'result', carries: ['result'], pinLockedFor: null, illustrativeMs: 150 },
  shopNotice: { from: 'switch', to: 'shopApp', message: 'ReqTxnConfirmation', type: null, phase: 'result', carries: ['result'], pinLockedFor: null, illustrativeMs: 150 },
  shopAck: { from: 'shopApp', to: 'switch', message: 'RespTxnConfirmation', type: null, phase: 'result', carries: [], pinLockedFor: null, illustrativeMs: 100 },
  paidScreen: { from: 'app', to: 'you', message: null, type: null, phase: 'result', carries: ['result'], pinLockedFor: null, illustrativeMs: 100 },

  // The switch asks a silent bank what happened.
  debitCheck: { from: 'switch', to: 'yourBank', message: 'ReqChkTxn', type: null, phase: 'check', carries: [], pinLockedFor: null, illustrativeMs: 200 },
  debitCheckReply: { from: 'yourBank', to: 'switch', message: 'RespChkTxn', type: null, phase: 'check', carries: ['result'], pinLockedFor: null, illustrativeMs: 400 },
  creditCheck: { from: 'switch', to: 'theirBank', message: 'ReqChkTxn', type: null, phase: 'check', carries: [], pinLockedFor: null, illustrativeMs: 200 },
  creditCheckReply: { from: 'theirBank', to: 'switch', message: 'RespChkTxn', type: null, phase: 'check', carries: ['result'], pinLockedFor: null, illustrativeMs: 400 },

  // The switch asks a bank to undo its half.
  creditUndo: { from: 'switch', to: 'theirBank', message: 'ReqPay', type: 'REVERSAL', phase: 'undo', carries: [], pinLockedFor: null, illustrativeMs: 200 },
  creditUndoReply: { from: 'theirBank', to: 'switch', message: 'RespPay', type: 'REVERSAL', phase: 'undo', carries: ['result'], pinLockedFor: null, illustrativeMs: 400 },
  debitReversal: { from: 'switch', to: 'yourBank', message: 'ReqPay', type: 'REVERSAL', phase: 'undo', carries: [], pinLockedFor: null, illustrativeMs: 200 },
  debitReversalReply: { from: 'yourBank', to: 'switch', message: 'RespPay', type: 'REVERSAL', phase: 'undo', carries: ['result'], pinLockedFor: null, illustrativeMs: 400 },

  // Telling everyone something other than "paid".
  payDeclined: { from: 'switch', to: 'app', message: 'RespPay', type: 'PAY', phase: 'result', carries: ['result'], pinLockedFor: null, illustrativeMs: 150 },
  shopDeclined: { from: 'switch', to: 'shopApp', message: 'ReqTxnConfirmation', type: null, phase: 'result', carries: ['result'], pinLockedFor: null, illustrativeMs: 150 },
  failedScreen: { from: 'app', to: 'you', message: null, type: null, phase: 'result', carries: ['result'], pinLockedFor: null, illustrativeMs: 100 },
  pendingResult: { from: 'switch', to: 'app', message: 'RespPay', type: 'PAY', phase: 'result', carries: ['result'], pinLockedFor: null, illustrativeMs: 150 },
  shopPending: { from: 'switch', to: 'shopApp', message: 'ReqTxnConfirmation', type: null, phase: 'result', carries: ['result'], pinLockedFor: null, illustrativeMs: 150 },
  pendingScreen: { from: 'app', to: 'you', message: null, type: null, phase: 'result', carries: ['result'], pinLockedFor: null, illustrativeMs: 100 },

  // The app's bank asks for a result that never reached it.
  appCheck: { from: 'app', to: 'switch', message: 'ReqChkTxn', type: null, phase: 'check', carries: [], pinLockedFor: null, illustrativeMs: 200 },
  appCheckReply: { from: 'switch', to: 'app', message: 'RespChkTxn', type: null, phase: 'check', carries: ['result'], pinLockedFor: null, illustrativeMs: 200 },

  // Hours or days later, from the banks' own records.
  lateCredit: { from: 'theirBank', to: 'switch', message: null, type: null, phase: 'late', carries: ['result'], pinLockedFor: null, illustrativeMs: 400 },
  lateReturn: { from: 'theirBank', to: 'switch', message: null, type: null, phase: 'late', carries: ['result'], pinLockedFor: null, illustrativeMs: 400 },
  updatedScreen: { from: 'app', to: 'you', message: null, type: null, phase: 'late', carries: ['result'], pinLockedFor: null, illustrativeMs: 100 },
}

/** Longest the switch waits for a debit answer, in seconds. 30 before 16 June 2025. A limit, not a measured speed. */
export const DEBIT_TIMEOUT_S = 15
/** Longest the switch waits for a credit answer, in seconds. 30 before 16 June 2025. A limit, not a measured speed. */
export const CREDIT_TIMEOUT_S = 15
/** Longest the switch waits for a bank to answer a status check, in seconds. */
export const CHECK_TIMEOUT_S = 10
/** Longest the switch waits for a bank to answer a reversal, in seconds. */
export const REVERSAL_TIMEOUT_S = 10
/** Longest the switch waits for an address check (hops `nameAskShop` and `nameReply`), in seconds. */
export const VALIDATE_ADDRESS_TIMEOUT_S = 10
/** Status checks the switch makes on a silent bank. It was three until 9 March 2021. */
export const SWITCH_MAX_CHECKS = 1
/** Shortest time between sending the payment and the app's bank asking the switch what happened, in seconds. */
export const APP_FIRST_CHECK_S = 60
/** Most times the app's bank may ask, preferably within two hours. */
export const APP_MAX_CHECKS = 3
/** Days after the payment by which a failed payment to a person must be credited or sent back (RBI, "T+1"). */
export const REVERSAL_DAYS_PERSON = 1
/** Days after the payment by which an unconfirmed payment to a shop must be reversed (RBI, "T+5"). */
export const REVERSAL_DAYS_SHOP = 5
/** What the bank owes for each day after that deadline, in rupees. The customer does not have to ask. */
export const LATE_FEE_RUPEES_PER_DAY = 100

/** One payment to a shop. Every value in it must be invented. */
export interface Payment {
  /** What the shop's code carries, as `account@provider`. */
  shopAddress: string
  shopName: string
  /** Digits only. */
  shopAccount: string
  yourAddress: string
  yourName: string
  /** Digits only. */
  yourAccount: string
  /** Whole paise, more than zero. 18000 is 180 rupees. */
  amountPaise: number
}

/** The essay's payment, used by figures 1, 3, 4 and 5. Shop, people, handles and account numbers are all invented. */
export const SAMPLE_PAYMENT: Payment = {
  shopAddress: 'meenastores@examplepay',
  shopName: 'Meena Stores',
  shopAccount: '000000004271',
  yourAddress: 'ravi.k@examplebank',
  yourName: 'Ravi K',
  yourAccount: '000000008036',
  amountPaise: 18000,
}

/** Paise as rupees with two decimals and no grouping: 18000 gives `180.00`. Exact for any whole number of paise. */
export function toRupees(paise: number): string {
  const size = Math.abs(paise)
  return `${paise < 0 ? '-' : ''}${Math.floor(size / 100)}.${String(size % 100).padStart(2, '0')}`
}
