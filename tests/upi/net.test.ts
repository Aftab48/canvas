import { describe, expect, it } from 'vitest'
import { BANKS, DAY_COUNT, DAY_SEED, SETTLEMENT_CYCLES, dayOfPayments, net } from '@/lib/upi'
import type { BankPayment, Settlement } from '@/lib/upi'

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)
const nets = (result: Settlement) => Object.fromEntries(result.banks.map(({ bank, netPaise }) => [bank, netPaise]))

/** What must hold for any list of payments. */
function checkInvariants(result: Settlement) {
  const { banks, flows, grossPaise, movedPaise, counted } = result
  expect(sum(banks.map((bank) => bank.netPaise))).toBe(0)
  for (const bank of banks) {
    expect(bank.netPaise).toBe(bank.receivedPaise - bank.sentPaise)
    expect(sum(flows.filter((flow) => flow.from === bank.bank).map((flow) => flow.paise))).toBe(bank.sentPaise)
    expect(sum(flows.filter((flow) => flow.to === bank.bank).map((flow) => flow.paise))).toBe(bank.receivedPaise)
  }
  expect(sum(flows.map((flow) => flow.paise))).toBe(grossPaise)
  expect(sum(flows.map((flow) => flow.count))).toBe(counted)
  expect(flows).toHaveLength(banks.length ** 2)
  // What the paying banks pay is what the others get, and it is never more than the gross.
  expect(sum(banks.map((bank) => Math.max(0, -bank.netPaise)))).toBe(movedPaise)
  expect(movedPaise).toBeLessThanOrEqual(grossPaise)
}

describe('net, worked by hand for three banks', () => {
  // A pays B 100.00 and C 40.00. B pays C 70.00 and A 25.50. C pays A 10.00. B's customer pays B's customer 5.00.
  const payments: BankPayment[] = [
    { from: 'A', to: 'B', paise: 10000 },
    { from: 'A', to: 'C', paise: 4000 },
    { from: 'B', to: 'C', paise: 7000 },
    { from: 'B', to: 'A', paise: 2550 },
    { from: 'C', to: 'A', paise: 1000 },
    { from: 'B', to: 'B', paise: 500 },
  ]

  it('gives each bank what it received less what it sent', () => {
    const result = net(payments)
    // A: 25.50 + 10.00 - 140.00. B: 105.00 - 100.50. C: 110.00 - 10.00.
    expect(nets(result)).toEqual({ A: -10450, B: 450, C: 10000 })
    expect(result).toMatchObject({ grossPaise: 25050, movedPaise: 10450, counted: 6, declined: 0, invalid: 0 })
    expect(result.banks[1]).toEqual({
      bank: 'B',
      sentPaise: 10050,
      receivedPaise: 10500,
      sentCount: 3,
      receivedCount: 2,
      netPaise: 450,
    })
    expect(result.flows.find(({ from, to }) => from === 'B' && to === 'C')).toEqual({ from: 'B', to: 'C', paise: 7000, count: 1 })
    checkInvariants(result)
  })

  it('is not changed by payments inside one bank, or by the order', () => {
    expect(nets(net(payments.slice(0, 5)))).toEqual(nets(net(payments)))
    expect(nets(net([...payments].reverse()))).toEqual(nets(net(payments)))
  })

  it('settles deemed approvals and leaves declined payments out', () => {
    const result = net([
      ...payments,
      { from: 'A', to: 'B', paise: 300, status: 'deemed' },
      { from: 'A', to: 'B', paise: 99999, status: 'declined' },
    ])
    expect(nets(result)).toEqual({ A: -10750, B: 750, C: 10000 })
    expect(result).toMatchObject({ counted: 7, declined: 1 })
  })

  it('moves nothing when two banks owe each other the same', () => {
    const result = net([
      { from: 'A', to: 'B', paise: 500 },
      { from: 'B', to: 'A', paise: 500 },
    ])
    expect(nets(result)).toEqual({ A: 0, B: 0 })
    expect(result).toMatchObject({ grossPaise: 1000, movedPaise: 0 })
  })

  it('sets unusable amounts aside instead of throwing', () => {
    const bad = [0, -5, 1.5, Number.NaN, Number.POSITIVE_INFINITY].map((paise) => ({ from: 'A', to: 'B', paise }))
    const result = net([...bad, ...payments, { from: 'A', to: 'B', paise: Number.MAX_SAFE_INTEGER }])
    expect(result.invalid).toBe(6)
    expect(nets(result)).toEqual(nets(net(payments)))
    checkInvariants(result)
  })

  it('lists the banks it is given first, even with nothing sent', () => {
    const empty = net([], BANKS)
    expect(empty.banks.map(({ bank, netPaise }) => [bank, netPaise])).toEqual(BANKS.map((bank) => [bank, 0]))
    expect(empty.flows).toHaveLength(16)
    expect(net(payments, ['C']).banks.map(({ bank }) => bank)).toEqual(['C', 'A', 'B'])
    expect(net([])).toMatchObject({ banks: [], flows: [], grossPaise: 0, movedPaise: 0 })
  })
})

describe("figure 6's day", () => {
  const day = dayOfPayments()

  it('is 200 payments of whole rupees between different banks', () => {
    expect(day).toHaveLength(200)
    expect(DAY_COUNT).toBe(200)
    for (const { from, to, paise } of day) {
      expect(from).not.toBe(to)
      expect(paise % 100).toBe(0)
      expect(paise).toBeGreaterThanOrEqual(1000)
    }
    expect(new Set(day.flatMap(({ from, to }) => [from, to]))).toEqual(new Set(BANKS))
  })

  it('is the same day every time, and another day for another seed', () => {
    expect(dayOfPayments(DAY_SEED)).toEqual(day)
    expect(dayOfPayments(DAY_SEED + 1)).not.toEqual(day)
    // Pinned so that a change to the figure's numbers is noticed. The invariants below check that they are right.
    expect(nets(net(day))).toEqual({ monsoon: -2752100, lantern: -1192300, peepal: 819300, jackfruit: 3125100 })
    expect(net(day)).toMatchObject({ grossPaise: 10643300, movedPaise: 3944400, counted: 200 })
  })

  it('runs in order through the settlement cycles, each payment inside its hours', () => {
    expect(day.map((payment) => payment.id)).toEqual(day.map((_, index) => index + 1))
    expect(new Set(day.map((payment) => payment.cycle)).size).toBe(10)
    day.forEach((payment, index) => {
      const cycle = SETTLEMENT_CYCLES[payment.cycle - 1]!
      expect(payment.minute).toBeGreaterThanOrEqual(cycle.fromHour * 60)
      expect(payment.minute).toBeLessThan(cycle.toHour * 60)
      const before = day[index - 1]
      if (before) expect(payment.cycle * 1440 + payment.minute).toBeGreaterThanOrEqual(before.cycle * 1440 + before.minute)
    })
  })

  it('keeps the invariants at every point while it is being sent, and for other seeds', () => {
    for (let sent = 0; sent <= day.length; sent++) checkInvariants(net(day.slice(0, sent), BANKS))
    for (let seed = 0; seed < 50; seed++) checkInvariants(net(dayOfPayments(seed), BANKS))
  })

  it('adds up to the same nets when settled one cycle at a time', () => {
    const byCycle = SETTLEMENT_CYCLES.map(({ id }) => net(day.filter((payment) => payment.cycle === id), BANKS))
    const totals = BANKS.map((_, index) => sum(byCycle.map((result) => result.banks[index]!.netPaise)))
    expect(totals).toEqual(net(day, BANKS).banks.map((bank) => bank.netPaise))
  })

  it('takes any count without throwing', () => {
    expect([0, -3, Number.NaN, 2.9].map((count) => dayOfPayments(1, count).length)).toEqual([0, 0, 0, 2])
  })
})

it('has the ten settlement cycles of the notes', () => {
  expect(SETTLEMENT_CYCLES.map(({ id, fromHour, toHour }) => [id, fromHour, toHour])).toEqual([
    [1, 21, 24],
    [2, 0, 5],
    [3, 5, 7],
    [4, 7, 9],
    [5, 9, 11],
    [6, 11, 13],
    [7, 13, 15],
    [8, 15, 17],
    [9, 17, 19],
    [10, 19, 21],
  ])
  expect(sum(SETTLEMENT_CYCLES.map(({ fromHour, toHour }) => toHour - fromHour))).toBe(24)
})
