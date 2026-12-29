/** What the brief says each figure lets the reader find out, tried on the train the figure opens with. */
import { describe, expect, it } from 'vitest'
import * as rail from '@/lib/rail'
import { berth, kinds, nameOf, tickets, trip } from './helpers'

/** The ids of everybody whose ticket changed, leaving out the one who cancelled. */
const others = (train: rail.Train, id: number, rule?: rail.ListRule) =>
  rail.moved(train, rail.cancel(train, id, rule).train).map(({ passenger }) => passenger).filter((other) => other !== id)

describe('figure 1, cancel somebody', () => {
  const { train, you } = rail.CANCEL_SOMEBODY
  const confirmed = [0, 1, 2, 3, 4, 5, 6]
  const yours = (rule?: rail.ListRule) => confirmed.map((id) => tickets(rail.cancel(train, id, rule).train)[you])

  it('opens on four full berths with the reader third of four in the queue', () => {
    expect(tickets(train)).toEqual(['CNF 1', 'CNF 2', 'CNF 3', 'CNF 1', 'CNF 3', 'CNF 1', 'CNF 4', 'WL 1', 'WL 2', 'WL 3', 'WL 4'])
    expect([0, 1, 2, 3].map((index) => rail.freeLegs(train, berth(index)))).toEqual([[], [], [], []])
  })

  it('confirms the reader, or moves their number, or does nothing for them', () => {
    expect(yours()).toEqual(['CNF 1', 'WL 2', 'CNF 3', 'WL 3', 'WL 3', 'WL 3', 'WL 2'])
    // The nothing comes in two kinds: the person behind the reader gets in, or nobody does.
    expect([3, 4, 5].map((id) => others(train, id))).toEqual([[10], [10], []])
  })

  it('confirms the reader at once only because the list skips', () => {
    expect(yours({ skip: false })).toEqual(['WL 3', 'WL 2', 'WL 3', 'WL 3', 'WL 3', 'WL 3', 'WL 2'])
  })
})

describe('figure 2, share one berth', () => {
  const { train, trips } = rail.SHARE_ONE_BERTH
  const five = trips.slice(0, 5)

  it('fits five passengers on two berths, and no sixth', () => {
    expect(tickets(trips.map((t) => ({ trip: t })).reduce(rail.book, train))).toEqual(
      ['CNF 1', 'CNF 1', 'CNF 2', 'CNF 2', 'CNF 2', 'WL 1'],
    )
  })

  it('leaves only one way to sort the five, so a reader can put one in the wrong place', () => {
    const ways = Array.from({ length: 2 ** 5 }, (_, bits) =>
      five.reduce<rail.Train | null>((now, t, i) => {
        const index = (bits >> i) & 1
        return now && rail.fits(now, berth(index), t) ? rail.book(now, { trip: t, berth: index }) : null
      }, train),
    ).flatMap((full) => (full ? [tickets(full).join()] : []))
    // The same way twice, with the two berths changed over.
    expect(ways.sort()).toEqual(['CNF 1,CNF 1,CNF 2,CNF 2,CNF 2', 'CNF 2,CNF 2,CNF 1,CNF 1,CNF 1'])
  })
})

describe('figure 3, find a berth for the whole way', () => {
  const { train, trip: long } = rail.WHOLE_WAY

  it('has an empty berth on every leg and none for the whole way', () => {
    expect([0, 1, 2].map((index) => rail.freeLegs(train, berth(index)))).toEqual([[0, 1], [1, 2, 3], [3, 4]])
    expect(rail.why(train, long).reason).toBe('split')
    expect(tickets(rail.book(train, { trip: long })).at(-1)).toBe('WL 1')
  })

  it('confirms the shorter trip, once it is short enough', () => {
    const fitting = rail.TRIPS.filter((t) => rail.why(train, t).reason === 'free').map(nameOf)
    expect(fitting).toEqual(['AB', 'AC', 'BC', 'BD', 'BE', 'CD', 'CE', 'DE', 'DF', 'EF'])
    expect(rail.TRIPS.every((t) => rail.why(train, t).reason !== 'full')).toBe(true)
    for (const t of rail.TRIPS) {
      expect(tickets(rail.book(train, { trip: t })).at(-1)!.startsWith('CNF')).toBe(fitting.includes(nameOf(t)))
    }
  })
})

describe('figure 4, two to a berth', () => {
  const train = rail.TWO_TO_A_BERTH

  it('moves three people when a berth opens for the whole route', () => {
    expect(tickets(train)).toEqual(['CNF 1', 'CNF 2', 'CNF 2', 'RAC 1', 'RAC 2', 'WL 1'])
    const { train: after, steps } = rail.cancel(train, 0)
    expect(tickets(after)).toEqual(['CAN', 'CNF 2', 'CNF 2', 'CNF 1', 'RAC 1', 'RAC 2'])
    expect(kinds(steps)).toEqual([['cancelled', 0], ['promoted', 3], ['promoted', 5]])
    expect(others(train, 0)).toEqual([3, 4, 5])
  })

  it('moves two people or nobody for the other berths', () => {
    expect(others(train, 1)).toEqual([])
    expect(tickets(rail.cancel(train, 2).train)).toEqual(['CNF 1', 'CNF 2', 'CAN', 'RAC 1', 'CNF 2', 'RAC 2'])
  })
})

it('figure 5, two number ones: only the queue of the berth that was cancelled moves', () => {
  const train = rail.TWO_NUMBER_ONES
  expect(tickets(train)).toEqual(['CNF 1', 'CNF 2', 'CNF 3', 'CNF 4', 'WL 1', 'WL 1', 'WL 2', 'WL 2'])
  for (const id of [0, 1, 2, 3]) {
    const { quota } = train.passengers[id]!
    const queue = quota === 'GN' ? [4, 6] : [5, 7]
    expect(others(train, id)).toEqual(queue)
    expect(queue.map((other) => tickets(rail.cancel(train, id).train)[other])).toEqual([`CNF ${id + 1}`, 'WL 1'])
  }
})

describe('figure 6, make the chart', () => {
  const { train, leaving } = rail.MAKE_THE_CHART
  const ready = leaving.reduce((now, id) => rail.cancel(now, id).train, train)

  it('runs up to the chart with the queue moving', () => {
    expect(tickets(train).slice(6)).toEqual(['RAC 1', 'RAC 2', 'WL 1', 'WL 2', 'WL 3', 'WL 4', 'WL 5', 'WL 1'])
    expect(tickets(ready).slice(6)).toEqual(['CNF 2', 'RAC 1', 'RAC 2', 'CAN', 'WL 1', 'WL 2', 'WL 3', 'WL 1'])
    expect([3, 4].map((index) => rail.freeLegs(ready, berth(index)))).toEqual([[0, 1], [0]])
  })

  it('releases the pooled berths, lets the last of the general queue in and drops the rest', () => {
    const { train: after, steps } = rail.chart(ready)
    expect(kinds(steps)).toEqual([['released'], ['promoted', 12], ['dropped', 10, 11, 13]])
    expect(tickets(after).slice(6)).toEqual(['CNF 2', 'RAC 1', 'RAC 2', 'CAN', 'DROPPED', 'DROPPED', 'CNF 4', 'DROPPED'])
  })

  it('lets nobody in when the list may not skip', () => {
    expect(kinds(rail.chart(ready, { skip: false }).steps)).toEqual([['released'], ['dropped', 10, 11, 12, 13]])
  })
})

describe('figure 7, fill the train', () => {
  const crowd = rail.makeCrowd()
  const run = (name: string, quota: rail.Quota, cancellations: number, skip = true) =>
    rail.run(crowd, { trip: trip(name), quota, cancellations, skip })
  const end = (...input: Parameters<typeof run>) => rail.statusOf(run(...input).charted.passengers[crowd.you]!)

  it('gives the reader WL 6 whatever they pick', () => {
    for (const quota of ['GN', 'PQ'] as const) {
      for (const t of rail.TRIPS) expect(tickets(run(nameOf(t), quota, 0).booked)[crowd.you]).toBe('WL 6')
    }
  })

  it('ends differently by stretch, by queue and by rule', () => {
    expect(['DE', 'CD', 'AF'].map((name) => end(name, 'GN', 12))).toEqual(['CNF', 'RAC', 'DROPPED'])
    expect(end('CD', 'PQ', 12)).toBe('DROPPED')
    expect(end('DE', 'GN', 12, false)).toBe('DROPPED')
  })

  it('has losers as well as winners when the list may skip', () => {
    // The long trip waits while shorter ones pass it, and gets a seat when they can't.
    expect([end('AD', 'GN', 14), end('AD', 'GN', 14, false)]).toEqual(['DROPPED', 'RAC'])
  })

  it('takes nothing back from the reader as more people cancel, up to 20', () => {
    const rank = { DROPPED: 0, RAC: 1, CNF: 2, WL: -1, CAN: -1 }
    for (const skip of [true, false]) for (const quota of ['GN', 'PQ'] as const) for (const t of rail.TRIPS) {
      const ranks = Array.from({ length: 21 }, (_, n) => rank[end(nameOf(t), quota, n, skip)])
      expect(ranks, `${nameOf(t)} ${quota} ${skip}`).toEqual([...ranks].sort((a, b) => a - b))
    }
  })

  it('lets nobody in without a cancellation, and levels off without coming to a stop', () => {
    const counts = (skip: boolean) => Array.from({ length: 21 }, (_, n) => run('AF', 'GN', n, skip).gotIn.length)
    expect(counts(true)).toEqual([0, 0, 0, 2, 2, 2, 2, 2, 2, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5])
    expect(counts(false)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2])
    // Level in number only: at 18 cancellations it is not the same four people as at 10.
    expect([run('AF', 'GN', 10).gotIn, run('AF', 'GN', 18).gotIn]).toEqual([[28, 42, 48, 53], [28, 46, 48, 53]])
  })
})
