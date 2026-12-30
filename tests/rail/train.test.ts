import { describe, expect, it } from 'vitest'
import * as rail from '@/lib/rail'
import { berth, requests, tickets, trip } from './helpers'

describe('example 1 of the research: two berths, five passengers', () => {
  const train = rail.makeTrain(['GN', 'GN'], 0, requests('AC CF BD AB DF EF'))

  it('puts five people on two berths and leaves the sixth waiting', () => {
    expect(tickets(train)).toEqual(['CNF 1', 'CNF 1', 'CNF 2', 'CNF 2', 'CNF 2', 'WL 1'])
    expect([rail.freeLegs(train, berth(0)), rail.freeLegs(train, berth(1))]).toEqual([[], []])
    expect(rail.why(train, trip('EF'))).toEqual({ reason: 'full', berth: null, fullLegs: [4] })
  })

  it('makes a long trip wait although one berth is empty on every leg', () => {
    let twist = rail.makeTrain(['GN', 'GN'], 0, requests('AF CF'))
    twist = rail.cancel(twist, 0).train
    twist = requests('AC AF').reduce(rail.book, twist)
    expect(tickets(twist)).toEqual(['CAN', 'CNF 2', 'CNF 1', 'WL 1'])
    expect([rail.freeLegs(twist, berth(0)), rail.freeLegs(twist, berth(1))]).toEqual([[2, 3, 4], [0, 1]])
    expect(rail.why(twist, trip('AF'))).toEqual({ reason: 'split', berth: null, fullLegs: [] })
  })
})

describe('fits', () => {
  const train = rail.makeTrain(['GN'], 0, requests('BD'))

  it('lets trips touch at a station and not overlap', () => {
    const fitting = rail.TRIPS.filter((t) => rail.fits(train, berth(0), t))
    expect(fitting).toEqual([trip('AB'), trip('DE'), trip('DF'), trip('EF')])
  })

  it('says no to a trip that is none and to a berth that is not there', () => {
    for (const [from, to] of [[2, 2], [3, 1], [-1, 2], [4, 6], [0.5, 2], [NaN, 2]] as const) {
      expect(rail.fits(train, berth(0), { from, to })).toBe(false)
      expect(rail.book(train, { trip: { from, to } })).toBe(train)
    }
    expect(rail.fits(train, berth(1), trip('AB'))).toBe(false)
    expect(rail.freeLegs(train, berth(1))).toEqual([])
  })
})

describe('book', () => {
  it('gives a berth, then an RAC seat, then a number', () => {
    const train = rail.makeTrain(['GN'], 1, requests('AF AF AF AF AF'))
    expect(tickets(train)).toEqual(['CNF 1', 'RAC 1', 'RAC 2', 'WL 1', 'WL 2'])
    expect(train.passengers.map((p) => p.place?.index ?? null)).toEqual([0, 0, 1, null, null])
  })

  it('keeps RAC and every berth to its own quota', () => {
    const train = rail.makeTrain(['GN', 'PQ'], 1, requests('PQ:AF PQ:AF AF AF'))
    expect(tickets(train)).toEqual(['CNF 2', 'WL 1', 'CNF 1', 'RAC 1'])
  })

  it('gives the berth somebody asks for if it is free, and the first free one if it is not', () => {
    let train = rail.makeTrain(['GN', 'GN', 'PQ'])
    for (const wish of [1, 1, 2, 9]) train = rail.book(train, { trip: trip('AB'), berth: wish })
    expect(tickets(train)).toEqual(['CNF 2', 'CNF 1', 'WL 1', 'WL 2'])
  })

  it('confirms a newcomer whose trip fits while somebody with a longer one waits', () => {
    expect(tickets(rail.makeTrain(['GN'], 0, requests('AC AF CF')))).toEqual(['CNF 1', 'WL 1', 'CNF 1'])
  })

  it('remembers what the ticket said when it was booked', () => {
    const train = rail.makeTrain(['GN'], 0, requests('AF AF AF AF'))
    const later = rail.cancel(rail.cancel(train, 0).train, 2).train
    expect(later.passengers[3]!.bookedAs).toEqual({ status: 'WL', number: 3, place: null })
    expect(rail.standing(later, 3)).toEqual({ status: 'WL', number: 1, place: null })
  })

  it('sells nothing once the chart is made', () => {
    const { train } = rail.chart(rail.makeTrain(['GN']))
    expect(rail.book(train, { trip: trip('AB') })).toBe(train)
  })
})

it('names the legs that are full, and only within the trip and the quota', () => {
  const train = rail.makeTrain(['GN', 'GN', 'PQ'], 0, requests('BD BC DE'))
  expect(rail.why(train, trip('AF'))).toEqual({ reason: 'full', berth: null, fullLegs: [1] })
  expect(rail.why(train, trip('CF'))).toEqual({ reason: 'free', berth: berth(1), fullLegs: [] })
  expect(rail.why(train, trip('AF'), 'PQ')).toEqual({ reason: 'free', berth: berth(2), fullLegs: [] })
})

it('tells who moved, from what to what', () => {
  const before = rail.makeTrain(['GN'], 0, requests('AF AF'))
  const after = rail.book(before, { trip: trip('AF') })
  expect(rail.moved(before, after)).toEqual([{ passenger: 2, was: null, now: { status: 'WL', number: 2, place: null } }])
  expect(rail.moved(after, rail.cancel(after, 0).train)).toEqual([
    { passenger: 0, was: rail.standing(after, 0), now: { status: 'CAN', number: null, place: null } },
    { passenger: 1, was: rail.standing(after, 1), now: { status: 'CNF', number: null, place: berth(0) } },
    { passenger: 2, was: rail.standing(after, 2), now: { status: 'WL', number: 1, place: null } },
  ])
  expect(() => rail.standing(after, 3)).toThrow(RangeError)
})
