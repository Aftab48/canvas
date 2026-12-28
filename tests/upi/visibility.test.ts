import { describe, expect, it } from 'vitest'
import { ACTORS, FIELDS, HOPS, MAIN_HOPS, SAMPLE_PAYMENT, pinProblem, reveal, run, visibility } from '@/lib/upi'
import type { Access, Actor, Field, SightNote } from '@/lib/upi'

// The notes' table "What each party can read": the settled answer, the number of the hop that brings it (0 when it
// was known all along or never comes) and the qualification beside it.
type Cell = [Access, number, SightNote?]
const TABLE: Record<Field, Record<Actor, Cell>> = {
  shopAddress: {
    you: ['reads', 1],
    app: ['reads', 1],
    switch: ['reads', 2],
    yourBank: ['unconfirmed', 0],
    theirBank: ['unconfirmed', 0],
    shopApp: ['reads', 0],
  },
  shopName: {
    you: ['reads', 5],
    app: ['reads', 1],
    switch: ['reads', 4],
    yourBank: ['unconfirmed', 0],
    theirBank: ['reads', 0, 'inferred'],
    shopApp: ['reads', 0],
  },
  shopAccount: {
    you: ['no', 0, 'appShowsLastFour'],
    app: ['unconfirmed', 0, 'notNeeded'],
    switch: ['reads', 9],
    yourBank: ['unconfirmed', 0],
    theirBank: ['reads', 12],
    shopApp: ['reads', 0],
  },
  yourAddress: {
    you: ['reads', 0],
    app: ['reads', 0],
    switch: ['reads', 7],
    yourBank: ['unconfirmed', 0],
    theirBank: ['unconfirmed', 0],
    shopApp: ['reads', 8],
  },
  yourAccount: {
    you: ['reads', 0],
    app: ['masked', 0, 'appBankKeepsDetails'],
    switch: ['reads', 7, 'orReference'],
    yourBank: ['reads', 0],
    theirBank: ['unconfirmed', 0],
    shopApp: ['no', 0],
  },
  amount: {
    you: ['reads', 1, 'inCodeOrTyped'],
    app: ['reads', 1, 'inCodeOrTyped'],
    switch: ['reads', 7],
    yourBank: ['reads', 10],
    theirBank: ['reads', 12],
    shopApp: ['reads', 8],
  },
  pin: {
    you: ['reads', 6, 'typedIt'],
    app: ['sealed', 6],
    switch: ['reads', 7, 'opensAndRelocks'],
    yourBank: ['reads', 10, 'opensAndChecks'],
    theirBank: ['no', 0],
    shopApp: ['no', 0],
  },
}
const cells = FIELDS.flatMap((field) =>
  ACTORS.map((actor) => {
    const [access, hop, note = null] = TABLE[field][actor]
    return { field, actor, access, hop, note }
  }),
)

describe('visibility', () => {
  it.each(cells)('$field, $actor: $access from hop $hop', ({ field, actor, access, hop, note }) => {
    const since = hop === 0 ? null : MAIN_HOPS[hop - 1]!
    expect(visibility(actor)[field]).toEqual({ access, note, since, later: access })
    // Before that hop nothing has arrived, and from it on the answer stands.
    MAIN_HOPS.forEach((id, index) => {
      expect(visibility(actor, id)[field].access).toBe(index + 1 < hop ? 'notYet' : access)
    })
    expect(visibility(actor, 'start')[field].access).toBe(hop > 0 ? 'notYet' : access)
    expect(visibility(actor, 'start')[field].later).toBe(access)
  })

  it('matches the hop records of a run at every step', () => {
    const { start, steps } = run(SAMPLE_PAYMENT)
    for (const actor of ACTORS) {
      expect(start.sees[actor]).toEqual(visibility(actor, 'start'))
      MAIN_HOPS.forEach((id, index) => expect(steps[index]!.sees[actor]).toEqual(visibility(actor, id)))
    }
  })

  it('agrees with what each hop carries: the receiver of a field has it, open, masked or sealed', () => {
    for (const id of MAIN_HOPS)
      for (const item of HOPS[id].carries)
        if ((FIELDS as readonly string[]).includes(item)) {
          const { access } = visibility(HOPS[id].to, id)[item as Field]
          expect(['reads', 'sealed'], `${id} ${item}`).toContain(access)
        }
  })

  it('never turns an open question into a no', () => {
    const open = cells.filter(({ access }) => access === 'unconfirmed')
    expect(open).toHaveLength(8)
    for (const { field, actor } of open)
      for (const at of ['start', ...MAIN_HOPS, 'end'] as const)
        expect(visibility(actor, at)[field].access).toBe('unconfirmed')
  })
})

describe('reveal', () => {
  const shown = (actor: Actor, field: Field, pin?: string) => reveal(SAMPLE_PAYMENT, field, visibility(actor)[field], pin)

  it('shows what is readable, the last four digits of what is masked, and nothing else', () => {
    expect(shown('app', 'shopAddress')).toBe('meenastores@examplepay')
    expect(shown('switch', 'shopAccount')).toBe('000000004271')
    expect(shown('app', 'yourAccount')).toBe('8036')
    expect(shown('app', 'shopAccount')).toBeNull()
    expect(shown('you', 'shopAccount')).toBeNull()
    expect(shown('theirBank', 'amount')).toBe('180.00')
    expect(reveal(SAMPLE_PAYMENT, 'amount', visibility('theirBank', 'debitReply').amount)).toBeNull()
  })

  it('shows the PIN to you, the switch and your bank only', () => {
    expect(ACTORS.map((actor) => shown(actor, 'pin', '2580'))).toEqual(['2580', null, '2580', '2580', null, null])
  })
})

it('accepts a PIN of four or six digits', () => {
  expect(['2580', '258013'].map(pinProblem)).toEqual([null, null])
  expect(['', '258', '25801', '2580134'].map(pinProblem)).toEqual(['empty', 'length', 'length', 'length'])
  expect(['25a0', '25 0', '२५८०'].map(pinProblem)).toEqual(['notDigits', 'notDigits', 'notDigits'])
})
