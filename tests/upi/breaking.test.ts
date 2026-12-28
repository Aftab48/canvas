import { describe, expect, it } from 'vitest'
import { breakUnder, brokenWay } from '@/content/upi-payment/figures/break'
import { partyPlaces } from '@/content/upi-payment/figures/places'
import { duration, plural } from '@/kit/format'
import { layoutOf } from '@/kit/geometry'
import {
  after,
  breakAt,
  breakCaption,
  BREAKS,
  breakVerdict,
  brokenBy,
  brokenPayment,
  FAULTS,
  isSent,
  markBetween,
  REVERSAL_DAYS_SHOP,
  SAMPLE_PAYMENT,
  waitsBy,
  type BreakHop,
  type BreakPhase,
  type FaultId,
  type LateEnding,
} from '@/lib/upi'
import { upiPaymentFigure5 as words } from '@/strings/en'

const FAULT_IDS = Object.keys(FAULTS) as FaultId[]
/** Every payment that the figure can play, with the ending the reader has picked for it. */
const PLAYED = [
  ...FAULT_IDS.map((fault) => [fault, null] as const),
  ['creditUnanswered', 'creditedLate'] as const,
  ['creditUnanswered', 'returnedLate'] as const,
].map(([fault, later]) => ({ fault, later, ...brokenPayment(SAMPLE_PAYMENT, fault, later) }))

describe('what a break does', () => {
  it('is what the reader asks for wherever that is documented, and the other thing where it is not', () => {
    expect(BREAKS.map((hop) => [breakAt(hop, 'fail').kind, breakAt(hop, 'stall').kind])).toEqual([
      ['fail', 'stall'],
      ['fail', 'stall'],
      ['fail', 'fail'],
      ['fail', 'stall'],
      ['stall', 'stall'],
    ])
    for (const fault of FAULT_IDS) expect(breakAt(FAULTS[fault].hop as (typeof BREAKS)[number], FAULTS[fault].kind).fault).toBe(fault)
  })
})

describe('what the figure says', () => {
  const caption = words.caption('₹180')
  const verdict = words.verdict('₹180')
  const says = (phase: BreakPhase, later: LateEnding | null, fault: FaultId = 'creditUnanswered') => [
    breakVerdict(phase, brokenPayment(SAMPLE_PAYMENT, fault, later).result, later),
    breakCaption(phase, fault, later),
  ]

  it('goes from the break to what came of it', () => {
    expect(says('rest', null)).toEqual(['pending', 'creditUnanswered'])
    expect(says('set', null)).toEqual(['set', 'before creditUnanswered'])
    expect(says('sending', null)).toEqual(['sending', 'sending'])
    expect(says('done', null)).toEqual(['pending', 'creditUnanswered'])
    // Still pending until the late record has come in.
    expect(says('sending', 'returnedLate')).toEqual(['pending', 'sending'])
    expect(says('done', 'returnedLate')).toEqual(['returnedLate', 'returnedLate'])
    expect(says('done', null, 'debitDeclined')).toEqual(['failed', 'debitDeclined'])
  })

  it('has words for every one of them, and no words that never appear', () => {
    const captions = PLAYED.flatMap(({ fault, later }) => (['set', 'sending', 'done'] as const).map((phase) => breakCaption(phase, fault, later)))
    expect(new Set(captions)).toEqual(new Set(Object.keys(caption)))
    expect(new Set(Object.values(caption)).size).toBe(Object.keys(caption).length)
    const verdicts = PLAYED.flatMap(({ result, later }) => (['set', 'sending', 'done'] as const).map((phase) => breakVerdict(phase, result, later)))
    expect(new Set(verdicts)).toEqual(new Set(Object.keys(verdict)))
  })

  it('leaves something to put right only while the payment is pending, and names 5 days for it', () => {
    for (const { result, later, last } of PLAYED) {
      const { yourChangePaise, shopChangePaise } = after(result, last)
      // Settled is: nothing taken and nothing added, or the same amount taken here and added there.
      const isSettled = shopChangePaise !== null && yourChangePaise! + shopChangePaise === 0
      expect(isSettled, result.fault!).toBe(breakVerdict('done', result, later) !== 'pending')
    }
    expect(plural(REVERSAL_DAYS_SHOP, ...words.readouts.days)).toBe('5 days')
  })
})

describe('the block of waits', () => {
  const { result, last } = brokenPayment(SAMPLE_PAYMENT, 'creditUnanswered', null)
  const names = (at: number) => waitsBy(result, at).waits.map(({ id, seconds }) => `${words.waits.names[id]} ${duration(seconds * 1000)}`)

  it('gets a line as each answer fails to come, and keeps them when the payment has ended', () => {
    const answer = result.steps.findIndex(({ id }) => id === 'creditReply')
    expect([names(answer - 1), names(answer)]).toEqual([[], ['Answer 15\u00a0s']])
    const all = ['Answer 15\u00a0s', 'Check 10\u00a0s', 'Undo 10\u00a0s']
    expect(names(last)).toEqual(all)
    expect(names(result.steps.length - 1)).toEqual(all)
  })

  it('says nothing before the break is reached, and then either gives waits of one kind or says why there are none', () => {
    for (const { fault, result, first, last } of PLAYED) {
      expect(waitsBy(result, first - 1).none, fault).toBeNull()
      const { waits, none } = waitsBy(result, last)
      expect(waits.length > 0, fault).toBe(none === null)
      expect(new Set(waits.map(({ limit }) => limit)).size, fault).toBeLessThanOrEqual(1)
      for (const { id } of waits) expect(words.waits.names[id], id).toBeTruthy()
    }
    const lost = brokenPayment(SAMPLE_PAYMENT, 'noticeLost', null)
    const [wait] = waitsBy(lost.result, lost.last).waits
    expect(words.waits.time[wait!.limit](duration(wait!.seconds * 1000))).toBe('1\u00a0min or more')
  })
})

describe('what the map marks', () => {
  it('shows what the break has done only once the payment has got to it', () => {
    for (const { fault, result, first, last } of PLAYED) {
      const { hop, kind } = FAULTS[fault]
      const seen = result.steps.map((_, at) => brokenBy(result, hop as BreakHop, at))
      const at = result.steps.findIndex(({ id }) => id === hop)
      expect(at, fault).toBeGreaterThanOrEqual(6)
      expect(new Set(seen.slice(0, at)), fault).toEqual(new Set(['ok']))
      // A bank out of reach "fails at once" for the reader, and on the map its line stays silent.
      expect(new Set(seen.slice(at)), fault).toEqual(new Set([kind === 'fail' && fault !== 'bankUnreachable' ? 'refused' : 'silent']))
      expect(first === 6 || at < first, fault).toBe(true)
      expect(seen[last], fault).not.toBe('ok')
    }
  })

  it('draws no message for a silent bank, and one for what the switch did send', () => {
    const undrawn = PLAYED.flatMap(({ result }) => result.steps.filter((step) => step.message && !isSent(step)).map(({ id }) => id))
    expect(new Set(undrawn)).toEqual(new Set(['accountReply', 'debitReply', 'debitCheckReply', 'creditReply', 'creditCheckReply', 'creditUndoReply']))
    const lost = PLAYED.flatMap(({ result }) => result.steps.filter((step) => step.outcome === 'silent' && isSent(step)).map(({ id }) => id))
    expect(new Set(lost)).toEqual(new Set(['creditRequest', 'payResult']))
  })

  it('marks the account that a press has changed, and the phone where none has', () => {
    expect(PLAYED.map(({ fault, later, result, first, last }) => [later ?? fault, markBetween(after(result, first - 1), after(result, last))])).toEqual([
      ['addressRefused', 'appShows'],
      ['addressUnanswered', 'appShows'],
      ['debitDeclined', 'appShows'],
      ['debitUnanswered', 'appShows'],
      ['bankUnreachable', 'appShows'],
      ['creditDeclined', 'appShows'],
      ['creditUnanswered', 'yourChangePaise'],
      ['noticeLost', 'yourChangePaise'],
      ['creditedLate', 'shopChangePaise'],
      ['returnedLate', 'yourChangePaise'],
    ])
  })

  it('never marks a shop that shows its cross', () => {
    for (const { result } of PLAYED)
      result.steps.forEach((step, i) => {
        if (step.shopShows === 'failed') expect(markBetween(after(result, i - 1), step)).not.toBe('shopShows')
      })
  })
})

describe.each([['narrow', 448], ['wide', 408]] as const)('the places of the break, %s', (name, height) => {
  const places = partyPlaces(32)[name]
  const layout = layoutOf(name, height)
  const stops = BREAKS.map((hop) => brokenWay(places, hop)[1])

  it('stand a finger apart, and a tap on one finds it', () => {
    stops.forEach((stop, i) =>
      stops.slice(i + 1).forEach(({ x, y }) => expect(Math.hypot(stop.x - x, stop.y - y) * layout.px).toBeGreaterThan(48)),
    )
    expect(stops.map((stop) => breakUnder(places, layout, stop))).toEqual(BREAKS)
  })

  it('leave a tap on the switch, or on a bank, without an answer', () => {
    expect([places.parties.switch, places.parties.yourBank, places.parties.app].map((point) => breakUnder(places, layout, point))).toEqual([null, null, null])
  })
})
