import { describe, expect, it } from 'vitest'
import * as upi from '@/lib/upi'

const { SAMPLE_PAYMENT, run } = upi
const AMOUNT = SAMPLE_PAYMENT.amountPaise
const ids = (result: upi.Run) => result.steps.map((step) => step.id)
const after = (result: upi.Run, id: upi.HopId) => result.steps.find((step) => step.id === id)!
const summary = ({ end, ending }: upi.Run) => [ending, end.state, end.money, end.appShows, end.shopShows]
/** Every way a run can go. */
const everyRun = [
  {},
  ...(Object.keys(upi.FAULTS) as upi.FaultId[]).flatMap((fault): upi.RunOptions[] => {
    const { branches } = upi.FAULTS[fault]
    return branches.length === 0
      ? [{ fault }]
      : branches.flatMap((branch) => [{ fault, branch }, { fault, branch, sameShopBank: true }])
  }),
]

describe('a payment that works', () => {
  const result = run(SAMPLE_PAYMENT)

  it('makes the 17 hops of the notes, in order, with the official names', () => {
    // From the notes, "Hops of a payment that works".
    expect(result.steps.map(({ from, to, message, type }) => [from, to, message, type])).toEqual([
      ['you', 'app', null, null],
      ['app', 'switch', 'ReqValAdd', null],
      ['switch', 'shopApp', 'ReqValAdd', null],
      ['shopApp', 'switch', 'RespValAdd', null],
      ['switch', 'app', 'RespValAdd', null],
      ['you', 'app', null, null],
      ['app', 'switch', 'ReqPay', 'PAY'],
      ['switch', 'shopApp', 'ReqAuthDetails', null],
      ['shopApp', 'switch', 'RespAuthDetails', null],
      ['switch', 'yourBank', 'ReqPay', 'DEBIT'],
      ['yourBank', 'switch', 'RespPay', 'DEBIT'],
      ['switch', 'theirBank', 'ReqPay', 'CREDIT'],
      ['theirBank', 'switch', 'RespPay', 'CREDIT'],
      ['switch', 'app', 'RespPay', 'PAY'],
      ['switch', 'shopApp', 'ReqTxnConfirmation', null],
      ['shopApp', 'switch', 'RespTxnConfirmation', null],
      ['app', 'you', null, null],
    ])
    expect(ids(result)).toEqual(upi.MAIN_HOPS)
  })

  it('reaches each state at the hop the notes give', () => {
    const reached = upi.MAIN_STATES.map((state) => result.steps.findIndex((step) => step.state === state) + 1)
    // Hop numbers from the notes, "States". The payment is created before hop 7 is sent.
    expect(reached).toEqual([1, 9, 10, 11, 12, 13, 14])
  })

  it('moves the money at the debit and the credit, and nowhere else', () => {
    expect(result.steps.map((step) => step.money)).toEqual([
      ...Array<string>(10).fill('yours'),
      'taken',
      'taken',
      ...Array<string>(5).fill('shops'),
    ])
    expect(after(result, 'debitRequest')).toMatchObject({ yourChangePaise: 0, shopChangePaise: 0 })
    expect(after(result, 'debitReply')).toMatchObject({ yourChangePaise: -AMOUNT, shopChangePaise: 0 })
    expect(after(result, 'creditReply')).toMatchObject({ yourChangePaise: -AMOUNT, shopChangePaise: AMOUNT })
  })

  it('ends paid on both sides, never pending', () => {
    expect(summary(result)).toEqual(['paid', 'confirmed', 'shops', 'paid', 'paid'])
    expect(result).toMatchObject({ problem: null, fault: null, branch: null, pendingAt: null })
    expect(result.steps.every((step) => step.outcome === 'ok' && step.wait === null && !step.afterwards)).toBe(true)
  })

  it('carries what the notes list for each hop, and the banks approve with 00', () => {
    expect(result.steps.map((step) => step.carries)).toEqual([
      ['shopAddress', 'shopName', 'amount'],
      ['shopAddress'],
      ['shopAddress'],
      ['shopName'],
      ['shopName'],
      ['pin'],
      ['yourAddress', 'yourAccount', 'shopAddress', 'amount', 'pin'],
      ['shopAddress', 'yourAddress', 'yourName', 'amount'],
      ['shopAccount'],
      ['yourAccount', 'amount', 'pin'],
      ['result', 'approvalNumber'],
      ['shopAccount', 'amount'],
      ['result', 'approvalNumber'],
      ['result'],
      ['result'],
      [],
      ['result'],
    ])
    expect(result.steps.filter((step) => step.code).map((step) => [step.id, step.code])).toEqual([
      ['debitReply', '00'],
      ['creditReply', '00'],
    ])
  })

  it('locks the PIN with the switch key first and your bank key after', () => {
    const locks = result.steps.filter((step) => step.carries.includes('pin')).map((step) => [step.id, step.pinLockedFor])
    expect(locks).toEqual([
      ['pin', 'switch'],
      ['payRequest', 'switch'],
      ['debitRequest', 'yourBank'],
    ])
  })

  it('folds into eight phases for a short stepper', () => {
    expect(result.phases).toEqual([
      { id: 'scan', first: 0, last: 0 },
      { id: 'name', first: 1, last: 4 },
      { id: 'pin', first: 5, last: 5 },
      { id: 'request', first: 6, last: 6 },
      { id: 'account', first: 7, last: 8 },
      { id: 'debit', first: 9, last: 10 },
      { id: 'credit', first: 11, last: 12 },
      { id: 'result', first: 13, last: 16 },
    ])
  })

  it('shows the checked name before the PIN, and tells the shop before you see "paid"', () => {
    expect(result.steps.map((step) => step.appShows)).toEqual([
      ...Array<string>(4).fill('lookingUp'),
      'payeeName',
      ...Array<string>(11).fill('waiting'),
      'paid',
    ])
    expect(result.steps.map((step) => step.shopShows)).toEqual([
      ...Array<string>(14).fill('waiting'),
      ...Array<string>(3).fill('paid'),
    ])
  })

  it('starts with nothing sent', () => {
    expect(result.start).toMatchObject({
      state: 'created',
      money: 'yours',
      yourChangePaise: 0,
      shopChangePaise: 0,
      appShows: 'ready',
      shopShows: 'waiting',
    })
  })
})

describe('faults', () => {
  it('sends the recovery messages between the right parties, under their official names', () => {
    // From the notes, "Faults" and "Credit unanswered, step by step", and the circulars they cite: OC17, OC45, OC106.
    const table: Record<upi.RecoveryHopId, [upi.Actor, upi.Actor, upi.MessageName | null, upi.PayType | null]> = {
      debitCheck: ['switch', 'yourBank', 'ReqChkTxn', null],
      debitCheckReply: ['yourBank', 'switch', 'RespChkTxn', null],
      creditCheck: ['switch', 'theirBank', 'ReqChkTxn', null],
      creditCheckReply: ['theirBank', 'switch', 'RespChkTxn', null],
      creditUndo: ['switch', 'theirBank', 'ReqPay', 'REVERSAL'],
      creditUndoReply: ['theirBank', 'switch', 'RespPay', 'REVERSAL'],
      debitReversal: ['switch', 'yourBank', 'ReqPay', 'REVERSAL'],
      debitReversalReply: ['yourBank', 'switch', 'RespPay', 'REVERSAL'],
      payDeclined: ['switch', 'app', 'RespPay', 'PAY'],
      shopDeclined: ['switch', 'shopApp', 'ReqTxnConfirmation', null],
      failedScreen: ['app', 'you', null, null],
      pendingResult: ['switch', 'app', 'RespPay', 'PAY'],
      shopPending: ['switch', 'shopApp', 'ReqTxnConfirmation', null],
      pendingScreen: ['app', 'you', null, null],
      appCheck: ['app', 'switch', 'ReqChkTxn', null],
      appCheckReply: ['switch', 'app', 'RespChkTxn', null],
      lateCredit: ['theirBank', 'switch', null, null],
      lateReturn: ['theirBank', 'switch', null, null],
      updatedScreen: ['app', 'you', null, null],
    }
    const used = new Map(everyRun.flatMap((options) => run(SAMPLE_PAYMENT, options).steps).map((step) => [step.id, step]))
    for (const [id, expected] of Object.entries(table)) {
      const { from, to, message, type } = used.get(id as upi.HopId)!
      expect([from, to, message, type], id).toEqual(expected)
    }
    expect(used.size).toBe(upi.MAIN_HOPS.length + Object.keys(table).length)
  })

  it('offers the endings of a silence in a fixed order, the default first', () => {
    expect(upi.FAULTS.debitUnanswered.branches).toEqual(['neverDebited', 'debitUndone'])
    expect(upi.FAULTS.creditUnanswered.branches).toEqual([
      'creditedLate',
      'returnedLate',
      'undoSaysCredited',
      'undoSaysNotCredited',
      'checkSaysCredited',
      'checkSaysDeclined',
    ])
  })

  const head = upi.MAIN_HOPS.slice(0, 9)
  const undoAndDecline = ['debitReversal', 'debitReversalReply', 'payDeclined', 'shopDeclined', 'failedScreen']

  it.each(['addressRefused', 'addressUnanswered'] as const)('%s: only the payer side hears, nothing moved', (fault) => {
    const result = run(SAMPLE_PAYMENT, { fault })
    expect(ids(result)).toEqual([...head, 'payDeclined', 'failedScreen'])
    expect(summary(result)).toEqual(['failed', 'failed', 'yours', 'failed', 'waiting'])
    expect(after(result, 'accountReply')).toMatchObject({
      outcome: fault === 'addressRefused' ? 'refused' : 'silent',
      wait: null,
    })
  })

  it('debitDeclined: no credit request is made and no money moves', () => {
    const result = run(SAMPLE_PAYMENT, { fault: 'debitDeclined' })
    expect(ids(result)).toEqual([...head, 'debitRequest', 'debitReply', 'payDeclined', 'shopDeclined', 'failedScreen'])
    expect(summary(result)).toEqual(['failed', 'failed', 'yours', 'failed', 'failed'])
    expect(result.steps.every((step) => step.yourChangePaise === 0 && step.shopChangePaise === 0)).toBe(true)
  })

  it('debitUnanswered: one check, then a reversal, and the money is back where it was', () => {
    const result = run(SAMPLE_PAYMENT, { fault: 'debitUnanswered' })
    expect(ids(result)).toEqual([
      ...head,
      'debitRequest',
      'debitReply',
      'debitCheck',
      'debitCheckReply',
      ...undoAndDecline,
    ])
    expect(after(result, 'debitReply')).toMatchObject({
      outcome: 'silent',
      wait: { seconds: 15, limit: 'atMost' },
      money: 'unknown',
      yourChangePaise: null,
    })
    expect(after(result, 'debitCheckReply').wait).toEqual({ seconds: 10, limit: 'atMost' })
    expect(after(result, 'debitReversalReply').code).toBe('ND')
    expect(summary(result)).toEqual(['failed', 'failed', 'yours', 'failed', 'failed'])

    const undone = run(SAMPLE_PAYMENT, { fault: 'debitUnanswered', branch: 'debitUndone' })
    expect(ids(undone)).toEqual(ids(result))
    expect(after(undone, 'debitReversalReply').code).toBe('00')
    expect(summary(undone)).toEqual(['returned', 'reversed', 'returned', 'failed', 'failed'])
  })

  it('creditDeclined and bankUnreachable: taken, then returned, with no status check', () => {
    const declined = run(SAMPLE_PAYMENT, { fault: 'creditDeclined' })
    const unreachable = run(SAMPLE_PAYMENT, { fault: 'bankUnreachable' })
    const toCredit = [...head, 'debitRequest', 'debitReply', 'creditRequest']
    expect(ids(declined)).toEqual([...toCredit, 'creditReply', ...undoAndDecline])
    expect(ids(unreachable)).toEqual([...toCredit, ...undoAndDecline])
    for (const result of [declined, unreachable]) {
      expect(after(result, 'creditRequest').money).toBe('taken')
      expect(summary(result)).toEqual(['returned', 'reversed', 'returned', 'failed', 'failed'])
      expect(result.end).toMatchObject({ yourChangePaise: 0, shopChangePaise: 0 })
    }
  })

  it('keeps the books right at every hop on the way back', () => {
    const books = (options: upi.RunOptions, from: upi.HopId, to: upi.HopId) => {
      const { steps } = run(SAMPLE_PAYMENT, options)
      const at = (id: upi.HopId) => steps.findIndex((step) => step.id === id)
      return steps.slice(at(from), at(to) + 1).map((step) => [step.id, step.state, step.money, step.shopChangePaise])
    }
    const putBack = [
      ['debitReversal', 'reversalRequested', 'taken', 0],
      ['debitReversalReply', 'reversed', 'returned', 0],
    ]
    // The credit was asked for only if the request arrived.
    expect(books({ fault: 'bankUnreachable' }, 'creditRequest', 'debitReversalReply')).toEqual([
      ['creditRequest', 'debited', 'taken', 0],
      ...putBack,
    ])
    expect(books({ fault: 'creditDeclined' }, 'creditRequest', 'debitReversalReply')).toEqual([
      ['creditRequest', 'creditRequested', 'taken', 0],
      ['creditReply', 'creditRequested', 'taken', 0],
      ...putBack,
    ])
    // Whether the shop has the money is unknown from the silence until its bank answers.
    expect(books({ fault: 'creditUnanswered', branch: 'checkSaysDeclined' }, 'creditCheck', 'debitReversalReply')).toEqual([
      ['creditCheck', 'creditRequested', 'taken', null],
      ['creditCheckReply', 'creditRequested', 'taken', 0],
      ...putBack,
    ])
    expect(books({ fault: 'creditUnanswered', branch: 'undoSaysNotCredited' }, 'creditReply', 'debitReversalReply')).toEqual([
      ...['creditReply', 'creditCheck', 'creditCheckReply', 'creditUndo'].map((id) => [id, 'creditRequested', 'taken', null]),
      ['creditUndoReply', 'creditRequested', 'taken', 0],
      ...putBack,
    ])
    expect(books({ fault: 'creditUnanswered', branch: 'returnedLate' }, 'creditUndoReply', 'debitReversalReply')).toEqual([
      ...['creditUndoReply', 'pendingResult', 'shopPending', 'pendingScreen'].map((id) => [id, 'deemedApproved', 'taken', null]),
      ['lateReturn', 'deemedApproved', 'taken', 0],
      ...putBack,
    ])
  })

  it('noticeLost: the money is right and the app asks after a minute', () => {
    const result = run(SAMPLE_PAYMENT, { fault: 'noticeLost' })
    expect(ids(result).slice(13)).toEqual(['shopNotice', 'shopAck', 'payResult', 'appCheck', 'appCheckReply', 'paidScreen'])
    expect(after(result, 'payResult')).toMatchObject({
      outcome: 'silent',
      wait: { seconds: 60, limit: 'atLeast' },
      state: 'credited',
      appShows: 'waiting',
      shopShows: 'paid',
    })
    expect(summary(result)).toEqual(['confirmedLate', 'confirmed', 'shops', 'paid', 'paid'])
  })
})

describe('credit unanswered', () => {
  const credit = (branch?: upi.Branch, sameShopBank = false) =>
    run(SAMPLE_PAYMENT, { fault: 'creditUnanswered', branch, sameShopBank })
  const silentHops = ['creditCheck', 'creditCheckReply', 'creditUndo', 'creditUndoReply']
  const tail = (result: upi.Run) => ids(result).slice(13)

  it('waits, checks once, asks for an undo, then is deemed approved and pending', () => {
    const result = credit()
    expect(result.branch).toBe('creditedLate')
    expect(tail(result)).toEqual([...silentHops, 'pendingResult', 'shopPending', 'pendingScreen', 'lateCredit', 'updatedScreen'])
    // CREDIT_TIMEOUT_S, CHECK_TIMEOUT_S, REVERSAL_TIMEOUT_S.
    expect(result.steps.filter((step) => step.wait).map((step) => step.wait?.seconds)).toEqual([15, 10, 10])
    expect(ids(result).filter((id) => id === 'creditCheck')).toHaveLength(upi.SWITCH_MAX_CHECKS)

    const pending = result.steps[result.pendingAt!]!
    expect(pending).toMatchObject({
      id: 'creditUndoReply',
      code: 'RB',
      state: 'deemedApproved',
      money: 'taken',
      yourChangePaise: -AMOUNT,
      shopChangePaise: null,
    })
    expect(after(result, 'pendingScreen')).toMatchObject({ appShows: 'pending', shopShows: 'pending' })
  })

  it('ends in a late credit, or in a return that reaches the payer', () => {
    const credited = credit('creditedLate')
    expect(after(credited, 'lateCredit')).toMatchObject({ code: 'TCC', afterwards: true })
    expect(summary(credited)).toEqual(['creditedLate', 'creditedLate', 'shops', 'paid', 'paid'])

    const returned = credit('returnedLate')
    expect(tail(returned).slice(7)).toEqual(['lateReturn', 'debitReversal', 'debitReversalReply', 'updatedScreen'])
    expect(after(returned, 'lateReturn').code).toBe('RET')
    expect(summary(returned)).toEqual(['returnedLate', 'reversed', 'returned', 'returned', 'failed'])
    expect(returned.end).toMatchObject({ yourChangePaise: 0, shopChangePaise: 0 })
  })

  it('makes no debit reversal at the moment it is deemed approved', () => {
    const now = credit('returnedLate').steps.filter((step) => !step.afterwards)
    expect(now.map((step) => step.id)).not.toContain('debitReversal')
  })

  it('stops as soon as the bank answers', () => {
    expect(tail(credit('checkSaysCredited'))).toEqual([
      'creditCheck',
      'creditCheckReply',
      ...upi.MAIN_HOPS.slice(13),
    ])
    expect(summary(credit('checkSaysCredited'))).toEqual(['paid', 'confirmed', 'shops', 'paid', 'paid'])

    expect(after(credit('undoSaysCredited'), 'creditUndoReply').code).toBe('CS')
    expect(summary(credit('undoSaysCredited'))).toEqual(['paid', 'confirmed', 'shops', 'paid', 'paid'])

    expect(tail(credit('checkSaysDeclined'))).not.toContain('creditUndo')
    expect(after(credit('undoSaysNotCredited'), 'creditUndoReply').code).toBe('NC')
    for (const branch of ['checkSaysDeclined', 'undoSaysNotCredited'] as const) {
      expect(summary(credit(branch))).toEqual(['returned', 'reversed', 'returned', 'failed', 'failed'])
      expect(credit(branch).pendingAt).toBeNull()
    }
  })

  it('shows success at once when the shop uses one bank for both parts, though nobody confirmed the credit', () => {
    const result = credit('creditedLate', true)
    expect(after(result, 'paidScreen')).toMatchObject({
      state: 'deemedApproved',
      money: 'taken',
      shopChangePaise: null,
      appShows: 'paid',
      shopShows: 'paid',
    })
    expect(result.steps.some((step) => step.appShows === 'pending' || step.shopShows === 'pending')).toBe(false)
    expect(result.pendingAt).not.toBeNull()
    expect(credit('returnedLate', true).end.appShows).toBe('returned')
  })
})

describe('every run', () => {
  it.each(everyRun)('%o keeps its promises', (options) => {
    const result = run(SAMPLE_PAYMENT, options)
    const { steps, phases, end } = result
    // Settled: the money is in one place, and both sides of the books agree.
    expect(end.yourChangePaise! + end.shopChangePaise!).toBe(0)
    expect(['confirmed', 'failed', 'reversed', 'creditedLate']).toContain(end.state)
    expect(['waiting', 'pending']).not.toContain(end.appShows)
    expect(end).toMatchObject({ state: steps.at(-1)!.state, money: steps.at(-1)!.money })
    // Only silence is waited for, and phases cover the steps without gaps.
    for (const step of steps) if (step.wait) expect(step.outcome).toBe('silent')
    expect(phases.flatMap(({ first, last }) => Array.from({ length: last - first + 1 }, (_, i) => first + i))).toEqual(
      steps.map((_, index) => index),
    )
    // A hop leaves from someone who has already heard something, or from you.
    const heard = new Set<upi.Actor>(['you'])
    for (const { from, to } of steps) {
      expect(heard).toContain(from)
      heard.add(to)
    }
    expect(run(SAMPLE_PAYMENT, options)).toEqual(result)
  })

  it('never lets an actor unread something', () => {
    for (const options of everyRun) {
      const { start, steps } = run(SAMPLE_PAYMENT, options)
      const moments = [start, ...steps]
      for (const actor of upi.ACTORS)
        for (const field of upi.FIELDS) {
          const access = moments.map((moment) => moment.sees[actor][field].access)
          const learned = access.findIndex((one) => one !== 'notYet')
          if (learned >= 0) expect(new Set(access.slice(learned)).size).toBe(1)
        }
    }
  })

  it('teaches nobody anything through a hop that failed', () => {
    const refused = run(SAMPLE_PAYMENT, { fault: 'addressRefused' }).end.sees
    expect(refused.switch.shopAccount.access).toBe('notYet')
    expect(refused.yourBank.pin.access).toBe('notYet')
    expect(run(SAMPLE_PAYMENT, { fault: 'bankUnreachable' }).end.sees.theirBank.amount.access).toBe('notYet')
    expect(run(SAMPLE_PAYMENT, { fault: 'creditDeclined' }).end.sees.theirBank.amount.access).toBe('reads')
  })

  it('carries only the answer on a hop that is refused, never the account or an approval', () => {
    const refused = everyRun.flatMap((options) => run(SAMPLE_PAYMENT, options).steps).filter((step) => step.outcome === 'refused')
    expect(new Set(refused.map((step) => step.id))).toEqual(
      new Set(['accountReply', 'debitReply', 'creditReply', 'creditCheckReply']),
    )
    for (const step of refused) expect(step.carries, step.id).toEqual(['result'])
    expect(after(run(SAMPLE_PAYMENT), 'accountReply').carries).toEqual(['shopAccount'])
  })

  it('refuses an amount it cannot pay, without throwing', () => {
    for (const amountPaise of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53]) {
      const result = run({ ...SAMPLE_PAYMENT, amountPaise }, { fault: 'creditUnanswered' })
      expect(result).toMatchObject({ problem: 'amount', ending: 'notSent', steps: [], phases: [], pendingAt: null })
      expect(result.end).toBe(result.start)
    }
    expect(run({ ...SAMPLE_PAYMENT, amountPaise: 1 }).ending).toBe('paid')
  })

  it('falls back to the first branch when the one asked for belongs to another fault', () => {
    expect(run(SAMPLE_PAYMENT, { fault: 'debitUnanswered', branch: 'returnedLate' }).branch).toBe('neverDebited')
    expect(run(SAMPLE_PAYMENT, { fault: 'debitDeclined', branch: 'returnedLate' }).branch).toBeNull()
    expect(run(SAMPLE_PAYMENT, { branch: 'returnedLate' }).ending).toBe('paid')
  })
})

describe('faultAt', () => {
  it('finds the fault for a hop and a kind, or null', () => {
    expect(upi.faultAt('accountReply', 'fail')).toBe('addressRefused')
    expect(upi.faultAt('accountReply', 'stall')).toBe('addressUnanswered')
    expect(upi.faultAt('debitReply', 'fail')).toBe('debitDeclined')
    expect(upi.faultAt('debitReply', 'stall')).toBe('debitUnanswered')
    expect(upi.faultAt('creditRequest', 'fail')).toBe('bankUnreachable')
    expect(upi.faultAt('creditReply', 'fail')).toBe('creditDeclined')
    expect(upi.faultAt('creditReply', 'stall')).toBe('creditUnanswered')
    expect(upi.faultAt('payResult', 'stall')).toBe('noticeLost')
    expect(upi.faultAt('payResult', 'fail')).toBeNull()
    expect(upi.faultAt('scan', 'fail')).toBeNull()
  })
})

describe('the invented replay timings', () => {
  const result = run(SAMPLE_PAYMENT)

  it('gives the opening its two seconds between the PIN and the shop side hearing', () => {
    const heard = after(result, 'shopNotice')
    const elapsed = heard.illustrativeStartMs + heard.illustrativeMs - after(result, 'payRequest').illustrativeStartMs
    expect(elapsed).toBe(2000)
  })

  it('finds the step under way at any moment', () => {
    expect(upi.stepAt(result, 0)).toEqual({ index: 0, progress: 0 })
    expect(upi.stepAt(result, 300)).toEqual({ index: 0, progress: 0.5 })
    expect(upi.stepAt(result, 600)).toEqual({ index: 1, progress: 0 })
    expect(upi.stepAt(result, result.illustrativeTotalMs)).toEqual({ index: 16, progress: 1 })
    expect(upi.stepAt(result, 1e9)).toEqual({ index: 16, progress: 1 })
    expect(upi.stepAt(result, -5)).toEqual({ index: 0, progress: 0 })
    expect(upi.stepAt(result, Number.NaN)).toEqual({ index: 0, progress: 0 })
    expect(upi.stepAt(run({ ...SAMPLE_PAYMENT, amountPaise: 0 }), 10)).toEqual({ index: -1, progress: 0 })
  })
})

it('has the documented constants', () => {
  // From the notes, "Constants".
  expect([upi.DEBIT_TIMEOUT_S, upi.CREDIT_TIMEOUT_S]).toEqual([15, 15])
  expect([upi.CHECK_TIMEOUT_S, upi.REVERSAL_TIMEOUT_S, upi.VALIDATE_ADDRESS_TIMEOUT_S]).toEqual([10, 10, 10])
  expect([upi.SWITCH_MAX_CHECKS, upi.APP_FIRST_CHECK_S, upi.APP_MAX_CHECKS]).toEqual([1, 60, 3])
  expect([upi.REVERSAL_DAYS_PERSON, upi.REVERSAL_DAYS_SHOP, upi.LATE_FEE_RUPEES_PER_DAY]).toEqual([1, 5, 100])
})

it('writes paise as rupees', () => {
  expect([18000, 5, 0, -12345, 100].map(upi.toRupees)).toEqual(['180.00', '0.05', '0.00', '-123.45', '1.00'])
  expect(upi.toRupees(Number.MAX_SAFE_INTEGER)).toBe('90071992547409.91')
})
