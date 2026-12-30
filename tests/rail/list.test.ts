import { describe, expect, it } from 'vitest'
import * as rail from '@/lib/rail'
import { createRandom } from '@/lib/random'
import { kinds, requests, tickets } from './helpers'

describe('example 2 of the research: the same list, two different cancellations', () => {
  const train = rail.makeTrain(['GN', 'GN'], 1, requests('AF AC CF AF AF AF BF CE'))

  it('books as worked by hand', () => {
    expect(tickets(train)).toEqual(['CNF 1', 'CNF 2', 'CNF 2', 'RAC 1', 'RAC 2', 'WL 1', 'WL 2', 'WL 3'])
  })

  it('gives a short gap to the last in the queue', () => {
    const { train: after, steps } = rail.cancel(train, 2)
    expect(tickets(after)).toEqual(['CNF 1', 'CNF 2', 'CAN', 'RAC 1', 'RAC 2', 'WL 1', 'WL 2', 'CNF 2'])
    expect(kinds(steps)).toEqual([['cancelled', 2], ['promoted', 7]])
  })

  it('moves everybody up one when a berth opens for the whole route', () => {
    const { train: after, steps } = rail.cancel(train, 0)
    expect(tickets(after)).toEqual(['CAN', 'CNF 2', 'CNF 2', 'CNF 1', 'RAC 1', 'RAC 2', 'WL 1', 'WL 2'])
    expect(kinds(steps)).toEqual([['cancelled', 0], ['promoted', 3], ['promoted', 5]])
    // Each step holds the train as it was then: after the second, the seat is still empty.
    expect(tickets(steps[1]!.train).slice(3)).toEqual(['CNF 1', 'RAC 1', 'WL 1', 'WL 2', 'WL 3'])
  })

  it('leaves the short gap empty when nobody may be skipped, and moves the same people for the long one', () => {
    expect(tickets(rail.cancel(train, 2, { skip: false }).train)).toEqual(
      ['CNF 1', 'CNF 2', 'CAN', 'RAC 1', 'RAC 2', 'WL 1', 'WL 2', 'WL 3'],
    )
    expect(rail.cancel(train, 0, { skip: false })).toEqual(rail.cancel(train, 0))
  })
})

describe('example 3 of the research: two queues, and the chart', () => {
  const train = rail.makeTrain(['GN', 'GN', 'PQ'], 0, requests('AF AF AF AF AC PQ:BE PQ:CF'))

  it('moves one queue at a time, then releases the unused quota', () => {
    expect(tickets(train)).toEqual(['CNF 1', 'CNF 2', 'WL 1', 'WL 2', 'WL 3', 'CNF 3', 'WL 1'])
    const one = rail.cancel(train, 1).train
    expect(tickets(one)).toEqual(['CNF 1', 'CAN', 'CNF 2', 'WL 1', 'WL 2', 'CNF 3', 'WL 1'])
    const two = rail.cancel(one, 5).train
    expect(tickets(two)).toEqual(['CNF 1', 'CAN', 'CNF 2', 'WL 1', 'WL 2', 'CAN', 'CNF 3'])
    const { train: charted, steps } = rail.chart(two)
    expect(tickets(charted)).toEqual(['CNF 1', 'CAN', 'CNF 2', 'DROPPED', 'CNF 3', 'CAN', 'CNF 3'])
    expect(kinds(steps)).toEqual([['released'], ['promoted', 4], ['dropped', 3]])
  })
})

describe('when nobody may be skipped', () => {
  const block = { skip: false }

  it('lets the first with a seat hold up the berths and not the seats', () => {
    // RAC 1 wants the whole way and is stuck. RAC 2 leaves, and the seat goes to the first who waits.
    const train = rail.makeTrain(['GN', 'GN'], 1, requests('AF AC CF AF AF BF CF'))
    const gap = rail.cancel(train, 2, block).train
    expect(tickets(gap)).toEqual(['CNF 1', 'CNF 2', 'CAN', 'RAC 1', 'RAC 2', 'WL 1', 'WL 2'])
    expect(tickets(rail.cancel(gap, 4, block).train)).toEqual(['CNF 1', 'CNF 2', 'CAN', 'RAC 1', 'CAN', 'RAC 2', 'WL 1'])
  })

  it('moves the others when the one in the way gives up', () => {
    const train = rail.makeTrain(['GN', 'GN'], 0, requests('AF AC CF AF CE'))
    const gap = rail.cancel(train, 2, block).train
    expect(rail.why(gap, gap.passengers[4]!.trip).reason).toBe('free')
    expect(kinds(rail.cancel(gap, 3, block).steps)).toEqual([['cancelled', 3], ['promoted', 4]])
  })

  it('keeps one queue from holding up the other before the chart, and has one line after it', () => {
    const train = rail.makeTrain(['GN', 'PQ'], 0, requests('AF PQ:BF AF PQ:CF'))
    expect(tickets(rail.cancel(train, 1, block).train)).toEqual(['CNF 1', 'CAN', 'WL 1', 'CNF 2'])
    const short = rail.makeTrain(['GN', 'PQ'], 0, requests('AF PQ:BF AF AB'))
    expect(tickets(rail.chart(short, block).train)).toEqual(['CNF 1', 'CNF 2', 'DROPPED', 'DROPPED'])
    expect(tickets(rail.chart(short).train)).toEqual(['CNF 1', 'CNF 2', 'DROPPED', 'CNF 2'])
  })
})

describe('the chart', () => {
  it('asks RAC first, then the general list, then the pooled one', () => {
    // The pooled berth is empty from A to C, and all four want just that.
    const train = rail.makeTrain(['GN', 'PQ'], 1, requests('AF PQ:CF PQ:AF AC AC AC'))
    expect(tickets(train)).toEqual(['CNF 1', 'CNF 2', 'WL 1', 'RAC 1', 'RAC 2', 'WL 1'])
    expect(kinds(rail.chart(train).steps)).toEqual([['released'], ['promoted', 3], ['promoted', 5], ['dropped', 2]])
  })

  it('lets the pooled list have an RAC seat once there is one pool', () => {
    const train = rail.makeTrain(['GN', 'PQ'], 1, requests('AF PQ:AF AF PQ:AF'))
    expect(tickets(train)).toEqual(['CNF 1', 'CNF 2', 'RAC 1', 'WL 1'])
    // RAC is one queue, whichever list somebody came from.
    expect(tickets(rail.chart(train).train)).toEqual(['CNF 1', 'CNF 2', 'RAC 1', 'RAC 2'])
  })

  it('can be made once, and says nobody was dropped by leaving that step out', () => {
    const { train, steps } = rail.chart(rail.makeTrain(['GN'], 0, requests('AF')))
    expect(kinds(steps)).toEqual([['released']])
    expect(rail.chart(train)).toEqual({ train, steps: [] })
  })

  it('is followed by no-shows, whose berth goes to somebody with a seat', () => {
    const { train } = rail.chart(rail.makeTrain(['GN'], 1, requests('AF AF AF AF')))
    expect(tickets(train)).toEqual(['CNF 1', 'RAC 1', 'RAC 2', 'DROPPED'])
    expect(tickets(rail.cancel(train, 0).train)).toEqual(['CAN', 'CNF 1', 'RAC 1', 'DROPPED'])
  })
})

it('does nothing for somebody who has gone or was never there', () => {
  const gone = rail.cancel(rail.makeTrain(['GN'], 0, requests('AF AF')), 0).train
  for (const id of [0, -1, 2, 0.5]) {
    expect(rail.cancel(gone, id).train).toBe(gone)
    expect(rail.cancel(gone, id).steps).toEqual([])
  }
})

/**
 * The research wants two things that can't both hold: numbers in booking order, and numbers that never go up. Somebody
 * who booked early may wait while a later, shorter trip gets a seat. When they get one too, they stand before it.
 */
it('can put an RAC number up when somebody who booked earlier gets a seat', () => {
  const train = rail.makeTrain(['GN'], 1, requests('AF AF AD AB BD DF'))
  expect(tickets(train)).toEqual(['CNF 1', 'RAC 1', 'RAC 2', 'WL 1', 'WL 2', 'RAC 3'])
  expect(tickets(rail.cancel(train, 1).train)).toEqual(['CNF 1', 'CAN', 'RAC 1', 'RAC 2', 'RAC 3', 'RAC 4'])
})

describe('on 4,000 trains at random, with skipping and without', () => {
  const RANK = { CNF: 0, RAC: 1, WL: 2, DROPPED: 3, CAN: 3 }

  /** Every step of a train that sells, loses passengers and is charted, with the train before each step. */
  function* life(seed: number, skip: boolean) {
    const random = createRandom(seed)
    const quota = () => random.pick(['GN', 'GN', 'PQ'] as const)
    let train = rail.makeTrain(Array.from({ length: random.int(1, 5) }, quota), random.int(0, 2))
    for (let i = random.int(8, 30); i > 0; i--) {
      if (train.passengers.length === 0 || random.float() < 0.7) {
        const next = rail.book(train, { trip: random.pick(rail.TRIPS), quota: quota() })
        yield { kind: 'booked', by: -1, before: train, after: next, settled: false }
        train = next
        continue
      }
      const id = random.int(0, train.passengers.length - 1)
      const { steps } = rail.cancel(train, id, { skip })
      for (const step of steps) {
        yield { kind: step.kind, by: step.passengers[0]!, before: train, after: step.train, settled: step === steps.at(-1) }
        train = step.train
      }
    }
    const { steps } = rail.chart(train, { skip })
    for (const [i, step] of steps.entries()) {
      const settled = step.kind !== 'dropped' && (i === steps.length - 1 || steps[i + 1]!.kind === 'dropped')
      yield { kind: step.kind, by: step.passengers[0] ?? -1, before: train, after: step.train, settled }
      train = step.train
    }
  }

  /** Counted leg by leg, without the library's own arithmetic. */
  const heldTwice = ({ passengers }: rail.Train) => {
    const held = passengers.flatMap(({ place, trip }) =>
      place ? Array.from({ length: trip.to - trip.from }, (_, i) => `${place.on} ${place.index} ${trip.from + i}`) : [],
    )
    return new Set(held).size !== held.length
  }

  for (const skip of [true, false]) {
    it(skip ? 'with' : 'without', () => {
      const broken = new Set<string>()
      const must = (rule: string, holds: boolean, seed: number) => void (holds || broken.add(`${rule}, seed ${seed}`))
      const seen: Record<string, number> = {}
      for (let seed = 1; seed <= 4000; seed++) {
        for (const { kind, by, before, after, settled } of life(seed, skip)) {
          seen[kind] = (seen[kind] ?? 0) + 1
          must('no leg is held twice', !heldTwice(after), seed)
          must('a berth goes to its own quota until the chart', after.charted || after.passengers.every(
            ({ place, quota }) => !place || (place.on === 'berth' ? after.berths[place.index] : 'GN') === quota), seed)

          for (const { passenger, was, now } of rail.moved(before, after)) {
            if (!was) continue
            const own = kind === 'cancelled' && passenger === by
            must('nobody gets a worse status', own || now.status === 'DROPPED' || RANK[now.status] <= RANK[was.status], seed)
            must('nobody is dropped before the chart', now.status !== 'DROPPED' || kind === 'dropped', seed)
            must('a berth is never changed', was.status !== 'CNF' || own, seed)
            if (now.status !== was.status) continue
            // A waiting number only falls. An RAC number rises by one if somebody who booked earlier takes a seat.
            const overtaken = kind === 'promoted' && by < passenger && rail.standing(after, by).status === 'RAC'
            must('a number never goes up', now.number! < was.number! || (was.status === 'RAC' && overtaken), seed)
          }

          if (!settled) continue
          const waiting = after.passengers.map((p, id) => ({ ...p, id })).filter((p) => ['RAC', 'WL'].includes(rail.statusOf(p)))
          const better = ({ trip, quota, place }: rail.Passenger) =>
            Boolean(rail.findBerth(after, trip, quota) ?? (place ? null : rail.findSeat(after, trip, quota)))
          if (skip) must('nobody who waits fits anything', !waiting.some(better), seed)
          else {
            const queues = after.charted ? [waiting] : [waiting.filter((p) => p.quota === 'GN'), waiting.filter((p) => p.quota === 'PQ')]
            for (const queue of queues) {
              const list = queue.filter((p) => !p.place)
              const next = list.find((p) => p.quota === 'GN') ?? list[0]
              const first = queue.find((p) => p.place) ?? next
              must('the first in the line fits nothing', !first || !better(first), seed)
              must('the first in the waiting list fits no seat', !next || !rail.findSeat(after, next.trip, next.quota), seed)
            }
          }
        }
      }
      expect([...broken]).toEqual([])
      for (const kind of ['booked', 'cancelled', 'promoted', 'released', 'dropped']) expect(seen[kind], kind).toBeGreaterThan(1500)
    })
  }

  it('gives the same answer twice and leaves its input alone', () => {
    const freeze = <T extends object>(value: T): T => {
      for (const part of Object.values(value)) if (part && typeof part === 'object') freeze(part)
      return Object.freeze(value)
    }
    for (let seed = 1; seed <= 100; seed++) {
      const once = [...life(seed, true)]
      expect([...life(seed, true)]).toEqual(once)
      const train = freeze(once.find(({ kind }) => kind === 'booked')!.after)
      expect(rail.cancel(train, 0)).toEqual(rail.cancel(train, 0))
      expect(rail.chart(train)).toEqual(rail.chart(train))
    }
  })
})
