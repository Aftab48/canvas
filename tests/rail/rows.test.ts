import { describe, expect, it } from 'vitest'
import * as rail from '@/lib/rail'
import { berth, nameOf, trip } from './helpers'

const { train: FULL, you: YOU } = rail.CANCEL_SOMEBODY
const [MEERA, FARHAN, TARA, KAVYA, SUNITA, ROHAN, NIKHIL] = [0, 1, 5, 3, 6, 7, 10] as const

/** Cancels these people in turn, as a reader does in figures 1, 4 and 5. */
const cancelled = (ids: readonly number[], opening = FULL) =>
  ids.reduce<{ train: rail.Train; left: rail.Leaver[] }>(
    ({ train, left }, passenger) => ({ train: rail.cancel(train, passenger).train, left: [...left, { passenger, place: train.passengers[passenger]!.place! }] }),
    { train: opening, left: [] },
  )
const shown = (ids: readonly number[]) => {
  const { train, left } = cancelled(ids)
  return rail.traces(train, left).map(({ passenger, place, stretch, whole }) => [passenger, place.index + 1, nameOf(stretch), whole])
}

/** Every order in which a reader can cancel up to this many people. */
function* orders(opening: rail.Train, you: number, most: number, ids: readonly number[] = []): Generator<readonly number[]> {
  yield ids
  if (ids.length === most) return
  const { train } = cancelled(ids, opening)
  for (const [id, passenger] of train.passengers.entries())
    if (id !== you && rail.statusOf(passenger) === 'CNF') yield* orders(opening, you, most, [...ids, id])
}

describe('the rows of the drawing', () => {
  it('reads a berth from end to end', () => {
    expect(rail.rowOf(FULL, berth(0)).map(({ trip: t, passenger }) => [nameOf(t), passenger])).toEqual([['AC', MEERA], ['CD', TARA], ['DF', KAVYA]])
    const { train } = cancelled([TARA])
    expect(rail.rowOf(train, berth(0)).map(({ trip: t, passenger }) => [nameOf(t), passenger])).toEqual([['AC', MEERA], ['CD', null], ['DF', KAVYA]])
    expect(rail.rowOf(rail.makeTrain(['GN']), berth(0))).toEqual([{ trip: trip('AF'), passenger: null }])
  })

  it('reads a queue in order, each quota by itself', () => {
    expect(rail.queueOf(FULL, 'GN')).toEqual([ROHAN, 8, YOU, NIKHIL])
    expect(rail.queueOf(FULL, 'PQ')).toEqual([])
    expect(rail.queueOf(rail.TWO_NUMBER_ONES, 'PQ')).toEqual([5, 7])
    expect(rail.queueOf(cancelled([FARHAN]).train, 'GN')).toEqual([8, YOU, NIKHIL])
  })
})

describe('who shares', () => {
  it('is in the order of the numbers, whichever seat they have', () => {
    const { train } = cancelled([0], rail.TWO_TO_A_BERTH)
    for (const now of [rail.TWO_TO_A_BERTH, train]) {
      const ids = rail.sharersOf(now)
      expect(ids.map((id) => rail.standing(now, id))).toMatchObject([{ status: 'RAC', number: 1 }, { status: 'RAC', number: 2 }])
    }
    expect(rail.sharersOf(train)).toEqual([4, 5])
    expect(rail.sharersOf(FULL)).toEqual([])
  })
})

describe('what still shows of a cancelled ticket', () => {
  it('is all of it while nobody has the stretch, and nothing once somebody has', () => {
    expect(shown([TARA])).toEqual([[TARA, 1, 'CD', true]])
    expect(shown([MEERA])).toEqual([])
  })

  it('is the part that is still empty when whoever comes next needs less', () => {
    // Rohan gets Farhan's berth and Latika Sunita's, and then Rohan leaves to you and Nikhil what the two of you need.
    expect(shown([FARHAN, SUNITA, ROHAN])).toEqual([[SUNITA, 4, 'EF', false], [ROHAN, 2, 'CD', false]])
  })

  it('is the later of two tickets that lay on the same stretch', () => {
    expect(shown([FARHAN, SUNITA, ROHAN, NIKHIL])).toEqual([[SUNITA, 4, 'EF', false], [ROHAN, 2, 'CD', false], [NIKHIL, 2, 'DF', true]])
  })

  it('marks every stretch that has come free once, in every order of up to four cancellations', () => {
    let count = 0
    for (const [opening, you] of [[FULL, YOU], [rail.TWO_TO_A_BERTH, 5], [rail.TWO_NUMBER_ONES, 5]] as const)
      for (const ids of orders(opening, you, 4)) {
        const { train, left } = cancelled(ids, opening)
        const all = rail.traces(train, left)
        train.berths.forEach((_, index) => {
          const legs = all.flatMap(({ place, stretch: { from, to } }) => (place.index === index ? Array.from({ length: to - from }, (_leg, i) => from + i) : []))
          // Nobody ever had the first stretch of the pooled berths in figure 5.
          const neverSold = rail.freeLegs(opening, berth(index))
          expect(legs.toSorted()).toEqual(rail.freeLegs(train, berth(index)).filter((leg) => !neverSold.includes(leg)))
          const row = rail.rowOf(train, berth(index))
          expect(row.map(({ trip: { from } }) => from)).toEqual([0, ...row.slice(0, -1).map(({ trip: { to } }) => to)])
          expect(row.at(-1)!.trip.to).toBe(rail.LEGS)
        })
        count += 1
      }
    expect(count).toBeGreaterThan(2000)
  })
})
