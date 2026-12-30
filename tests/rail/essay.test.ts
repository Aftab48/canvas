/**
 * The numbers essay 6 prints, worked out by the library from the exact inputs its figures use. A caption, a readout, a
 * description, an end-to-end test or a sentence may state a number only if it is pinned here. If one of these fails,
 * the words that quote it are wrong too. That each opening train does what the brief wants is in figures.test.ts.
 */
import { describe, expect, it } from 'vitest'
import * as rail from '@/lib/rail'
import { berth, kinds, nameOf, tickets, trip } from './helpers'

const status = (train: rail.Train, id: number) => rail.statusOf(train.passengers[id]!)
const ids = (train: rail.Train) => train.passengers.map((_, id) => id)
const has = (train: rail.Train, what: rail.Status) => ids(train).filter((id) => status(train, id) === what)
const promoted = (steps: readonly rail.Step[]) => steps.flatMap(({ kind, passengers }) => (kind === 'promoted' ? passengers : []))
const seats = (train: rail.Train) => train.passengers.map(({ trip: t, place }) => [nameOf(t), place && `${place.on} ${place.index + 1}`])
const overlap = (a: rail.Trip, b: rail.Trip) => a.from < b.to && b.from < a.to
const tally = <K extends string>(keys: readonly K[]) =>
  Object.fromEntries([...new Set(keys)].sort().map((key) => [key, keys.filter((other) => other === key).length]))

interface Tap {
  before: rail.Train
  after: rail.Train
  by: number
  steps: readonly rail.Step[]
}
/** Every cancellation a reader can make in figures 1, 4 and 5: anybody with a whole berth but themselves, in any order. */
function everyTap(opening: rail.Train, you: number) {
  const taps: Tap[] = []
  const known = new Set<string>()
  const visit = (before: rail.Train) => {
    const key = JSON.stringify(before.passengers.map(({ place, gone }) => [place, gone]))
    if (known.has(key)) return
    known.add(key)
    for (const by of has(before, 'CNF')) {
      if (by === you) continue
      const { train: after, steps } = rail.cancel(before, by)
      taps.push({ before, after, by, steps })
      visit(after)
    }
  }
  visit(opening)
  return { taps, states: known.size }
}

describe('figure 1, Cancel somebody', () => {
  const { train, you } = rail.CANCEL_SOMEBODY
  const { taps, states } = everyTap(train, you)
  const news = ({ before, after }: Tap) => rail.cancelNews(before, after, you)
  const having = (...keys: rail.CancelKey[]) => taps.filter((tap) => keys.includes(news(tap).key))

  it('opens on these eleven people, seven confirmed and four waiting', () => {
    expect(seats(train)).toEqual([
      ['AC', 'berth 1'],
      ['AF', 'berth 2'],
      ['AC', 'berth 3'],
      ['DF', 'berth 1'],
      ['CF', 'berth 3'],
      ['CD', 'berth 1'],
      ['AF', 'berth 4'],
      ['AF', null],
      ['AE', null],
      ['AC', null],
      ['DF', null],
    ])
    expect(rail.standing(train, you)).toMatchObject({ status: 'WL', number: 3 })
    expect(nameOf(train.passengers[you]!.trip)).toBe('AC')
  })

  it('has two taps that confirm you, two that only move your number and three that do nothing for you', () => {
    const first = [0, 1, 2, 3, 4, 5, 6].map((by) => rail.cancelNews(train, rail.cancel(train, by).train, you))
    expect(first).toEqual([
      { key: 'in-past', by: 0, other: null, ahead: 2, number: null },
      { key: 'up', by: 1, other: 7, ahead: 2, number: 2 },
      { key: 'in-past', by: 2, other: null, ahead: 2, number: null },
      { key: 'passed', by: 3, other: 10, ahead: 2, number: 3 },
      { key: 'passed', by: 4, other: 10, ahead: 2, number: 3 },
      { key: 'nobody', by: 5, other: null, ahead: 2, number: 3 },
      { key: 'up', by: 6, other: 7, ahead: 2, number: 2 },
    ])
  })

  it('reaches every caption, over all 2,608 states', () => {
    expect(states).toBe(2608)
    expect(Object.keys(tally(taps.map((tap) => news(tap).key)))).toEqual(
      ['had-nobody', 'had-other', 'in-first', 'in-past', 'in-with', 'no-queue', 'nobody', 'passed', 'up'],
    )
  })

  it('gives what somebody left to one other person at most, on that same berth', () => {
    for (const tap of taps) {
      const { by, other } = news(tap)
      expect(by).toBe(tap.by)
      expect(promoted(tap.steps).filter((id) => id !== you)).toEqual(other === null ? [] : [other])
      for (const id of promoted(tap.steps)) expect(tap.after.passengers[id]!.place).toEqual(tap.before.passengers[by]!.place)
    }
  })

  it('confirms you past the people ahead only when what was left is too short for them', () => {
    for (const { before, after, by } of having('in-past', 'in-first', 'in-with')) {
      const { ahead } = rail.cancelNews(before, after, you)
      const left = rail.cancel(before, by).steps[0]!.train
      expect(has(before, 'WL').filter((id) => id < you)).toHaveLength(ahead)
      for (const id of has(before, 'WL').filter((other) => other < you))
        expect(rail.fits(left, before.passengers[by]!.place!, before.passengers[id]!.trip)).toBe(false)
    }
    expect(new Set(having('in-past').map((tap) => news(tap).ahead))).toEqual(new Set([1, 2]))
    // "Nikhil fits on the rest of it": always Nikhil.
    expect(new Set(having('in-with').map((tap) => news(tap).other))).toEqual(new Set([10]))
  })

  it('moves your number by one when somebody ahead gets in, and leaves it when somebody behind does', () => {
    for (const { before, after } of having('up'))
      expect(rail.standing(after, you).number).toBe(rail.standing(before, you).number! - 1)
    expect(new Set(having('up').map((tap) => news(tap).number))).toEqual(new Set([1, 2]))
    for (const { before, after, by, steps } of having('passed')) {
      expect(rail.standing(after, you)).toEqual(rail.standing(before, you))
      expect(rail.fits(steps[0]!.train, before.passengers[by]!.place!, before.passengers[you]!.trip)).toBe(false)
    }
  })

  it('moves nothing when nobody fits, and never takes your berth back', () => {
    for (const { before, after, by } of having('nobody', 'had-nobody', 'no-queue'))
      expect(rail.moved(before, after).map(({ passenger }) => passenger)).toEqual([by])
    for (const tap of having('no-queue')) expect(has(tap.before, 'WL')).toEqual([])
    for (const { after } of having('had-other', 'had-nobody', 'no-queue')) expect(status(after, you)).toBe('CNF')
  })
})

describe('figure 2, Share one berth', () => {
  const { train, trips } = rail.SHARE_ONE_BERTH
  const [asha, gopal, rukhsar, peter, manju, yusuf] = [0, 1, 2, 3, 4, 5] as const
  const lands = (on: rail.Shares, id: number, to: number) => rail.fits(rail.share(on, id), berth(to), trips[id]!)
  /** Every way to put any of the six on the two berths. */
  const ways: rail.Shares[] = Array.from({ length: 3 ** 6 }, (_, code) => trips.map((_, id) => [null, 0, 1][Math.floor(code / 3 ** id) % 3]!)).filter(
    (on) => on.every((to, id) => to === null || lands(on, id, to)),
  )
  const seated = (on: rail.Shares) => on.filter((to) => to !== null).length
  const off = (on: rail.Shares) => trips.map((_, id) => id).filter((id) => on[id] === null)
  const canLand = (on: rail.Shares, id: number) => [0, 1].some((to) => lands(on, id, to))
  const settled = (key: rail.ShareKey) => ways.flatMap((on) => trips.flatMap((_, last) => (rail.shareNews(on, last, false) === key ? [{ on, last }] : [])))

  it('has six people, none of whom goes the whole way', () => {
    expect(trips.map(nameOf)).toEqual(['AC', 'CF', 'BD', 'AB', 'DF', 'EF'])
    expect(trips.every(({ from, to }) => to - from < rail.LEGS)).toBe(true)
  })

  it('never seats more than five', () => {
    expect(Math.max(...ways.map(seated))).toBe(5)
    expect(rail.shareNews(trips.map(() => null), null, false)).toBe('start')
    expect(rail.shareNews(trips.map(() => null), asha, false)).toBe('start')
  })

  it('leaves only Yusuf out when every stretch is sold', () => {
    const full = settled('full')
    expect(new Set(full.map(({ on }) => off(on).join()))).toEqual(new Set([`${yusuf}`]))
    for (const { on } of full) expect([0, 1].map((to) => rail.freeLegs(rail.share(on), berth(to)))).toEqual([[], []])
  })

  it('leaves out Gopal or Manju otherwise, and no gap is long enough; it can be more than one gap', () => {
    const five = settled('five')
    expect(new Set(five.map(({ on }) => off(on).join()))).toEqual(new Set([`${gopal}`, `${manju}`]))
    for (const { on } of five) expect(canLand(on, off(on)[0]!)).toBe(false)
    const left = (on: rail.Shares) => [0, 1].flatMap((to) => rail.gaps(rail.share(on), berth(to)).map(nameOf))
    // So "the only gap left is too short" would be false.
    expect(new Set(five.map(({ on }) => left(on).sort().join()))).toEqual(new Set(['DE', 'CE', 'CD,DE']))
  })

  it('is stuck only with four people on, when nobody who waits has a berth to go to', () => {
    const stuck = settled('stuck')
    expect(new Set(stuck.map(({ on }) => seated(on)))).toEqual(new Set([4]))
    for (const { on } of stuck) expect(off(on).some((id) => canLand(on, id))).toBe(false)
  })

  it('says of whoever moved last only what is true of their berth', () => {
    const beside = (on: rail.Shares, last: number) => on.filter((to, id) => id !== last && to === on[last]).length
    for (const { on, last } of settled('placed')) expect([on[last] !== null, beside(on, last)]).toEqual([true, 0])
    for (const { on, last } of settled('shared')) expect(on[last] !== null && beside(on, last) > 0).toBe(true)
    for (const { on, last } of settled('off')) expect(on[last]).toBeNull()
  })

  it('refuses a berth because somebody on it overlaps', () => {
    for (const on of ways) for (const id of off(on)) for (const to of [0, 1]) {
      const inTheWay = trips.some((t, other) => on[other] === to && overlap(t, trips[id]!))
      expect(lands(on, id, to)).toBe(!inTheWay)
    }
    expect(rail.shareNews([0, null, null, null, null, null], rukhsar, true)).toBe('refused')
  })

  it('is solved by the keys of the end-to-end test', () => {
    const end = [asha, asha, gopal, gopal, rukhsar, peter, manju].reduce<rail.Shares>(
      (on, id) => on.map((to, other) => (other === id ? rail.climb(on, id, 'up')!.to : to)),
      trips.map(() => null),
    )
    expect(end).toEqual([0, 0, 1, 1, 1, null])
    expect(rail.shareNews(end, manju, false)).toBe('full')
    // Both berths are tried, berth 1 last.
    expect(rail.climb(end, yusuf, 'up')).toEqual({ to: null, refused: 0 })
  })

  it('counts who shares: two on one berth, and five only ever on two', () => {
    expect(rail.seated([0, 0, null, null, null, null])).toEqual({ people: 2, berths: 1 })
    expect(Math.max(...ways.filter((on) => rail.seated(on).berths === 1).map((on) => rail.seated(on).people))).toBe(3)
    for (const on of ways) expect(rail.seated(on).people).toBe(seated(on))
    for (const on of ways) if (seated(on) === 5) expect(rail.seated(on).berths).toBe(2)
  })

  it('has somebody in the way exactly where there is no room, and hatches only what both want', () => {
    for (const on of ways) for (const [id, own] of trips.entries()) for (const to of [0, 1]) {
      const found = rail.inTheWay(on, id, to)
      expect(found.length === 0).toBe(rail.hasRoom(on, id, to))
      for (const { passenger, stretch } of found) for (const both of [own, trips[passenger]!]) expect(overlap(both, stretch) && both.from <= stretch.from && stretch.to <= both.to).toBe(true)
    }
  })

  it('sends a ticket by the keys past a berth with no room, and home again', () => {
    const on: rail.Shares = [1, null, null, null, null, null]
    expect(rail.climb(on, rukhsar, 'up')).toEqual({ to: 0, refused: null })
    expect(rail.climb([null, null, 0, null, null, null], rukhsar, 'up')).toBeNull()
    expect(rail.climb([1, null, 0, null, null, null], rukhsar, 'down')).toEqual({ to: null, refused: null })
    expect(rail.climb([null, null, 0, null, null, null], rukhsar, 'down')).toEqual({ to: 1, refused: null })
    expect(rail.climb(on, asha, 'first')).toEqual({ to: null, refused: null })
    expect(rail.climb([0, null, null, null, null, null], rukhsar, 'last')).toEqual({ to: null, refused: 0 })
  })

  it('starts from two empty berths', () => {
    expect([0, 1].map((to) => rail.gaps(train, berth(to)).map(nameOf))).toEqual([['AF'], ['AF']])
  })
})

describe('figure 3, Find a berth for the whole way', () => {
  const { train, trip: long } = rail.WHOLE_WAY
  const ticket = (t: rail.Trip) => tickets(rail.book(train, { trip: t }))[4]

  it('has these four on three berths, and these gaps', () => {
    expect(seats(train)).toEqual([['CF', 'berth 1'], ['AB', 'berth 2'], ['EF', 'berth 2'], ['AD', 'berth 3']])
    expect([0, 1, 2].map((index) => rail.gaps(train, berth(index)).map(nameOf))).toEqual([['AC'], ['BE'], ['DF']])
  })

  it('makes five trips wait at WL 1 and confirms the other ten', () => {
    expect(nameOf(long)).toBe('AF')
    const waiting = rail.TRIPS.filter((t) => ticket(t) === 'WL 1').map(nameOf)
    expect(waiting).toEqual(['AD', 'AE', 'AF', 'BF', 'CF'])
    expect(rail.TRIPS.filter((t) => ticket(t)!.startsWith('CNF'))).toHaveLength(10)
  })

  it('has an empty berth on every leg of every trip, whether or not you wait', () => {
    for (const t of rail.TRIPS) {
      expect(rail.why(train, t).fullLegs).toEqual([])
      expect(rail.why(train, t).reason).toBe(ticket(t) === 'WL 1' ? 'split' : 'free')
    }
  })

  it('would take two changes of berth, for example at the third and the fourth station', () => {
    const empty = [0, 1, 2].flatMap((index) => rail.gaps(train, berth(index)))
    // The first leg is empty on one berth only and so is the last, and the two gaps don't meet.
    expect(empty.filter(({ from }) => from === 0)).toEqual([trip('AC')])
    expect(empty.filter(({ to }) => to === rail.LEGS)).toEqual([trip('DF')])
    expect([rail.fits(train, berth(0), trip('AC')), rail.fits(train, berth(1), trip('CD')), rail.fits(train, berth(2), trip('DF'))]).toEqual([true, true, true])
  })

  it('answers the keys of the end-to-end test', () => {
    expect(['AE', 'AD', 'AC'].map((name) => ticket(trip(name)))).toEqual(['WL 1', 'WL 1', 'CNF 1'])
    expect(['BF', 'CF', 'DF'].map((name) => ticket(trip(name)))).toEqual(['WL 1', 'WL 1', 'CNF 3'])
  })
})

describe('figure 4, Two to a berth', () => {
  const [train, you] = [rail.TWO_TO_A_BERTH, 5]
  const [pooja, anand, zoya, bashir, divya] = [0, 1, 2, 3, 4] as const
  const { taps, states } = everyTap(train, you)
  const news = ({ before, after }: Tap) => rail.seatNews(before, after, you)

  it('opens on these six', () => {
    expect(seats(train)).toEqual([['AF', 'berth 1'], ['AB', 'berth 2'], ['BF', 'berth 2'], ['AF', 'seat 1'], ['BF', 'seat 2'], ['AE', null]])
    expect(tickets(train)).toEqual(['CNF 1', 'CNF 2', 'CNF 2', 'RAC 1', 'RAC 2', 'WL 1'])
  })

  it('moves three with one cancellation, or two, or nobody', () => {
    const first = [pooja, anand, zoya].map((by) => rail.seatNews(train, rail.cancel(train, by).train, you))
    expect(first.map(({ key, other, number }) => [key, other, number])).toEqual([['chain', bashir, 2], ['nobody', null, 1], ['chain-second', divya, 2]])
    expect(tickets(rail.cancel(train, pooja).train)).toEqual(['CAN', 'CNF 2', 'CNF 2', 'CNF 1', 'RAC 1', 'RAC 2'])
    expect(tickets(rail.cancel(train, anand).train).slice(3)).toEqual(['RAC 1', 'RAC 2', 'WL 1'])
  })

  it('reaches every caption over all 31 states, and each is true there', () => {
    expect(states).toBe(31)
    expect(Object.keys(tally(taps.map((tap) => news(tap).key)))).toEqual(['chain', 'chain-second', 'had', 'in', 'nobody', 'up'])
    for (const tap of taps) {
      const { before, after, by, steps } = tap
      const { key, other, number } = news(tap)
      const [was, now] = [rail.standing(before, you), rail.standing(after, you)]
      const left = steps[0]!.train
      if (key === 'chain' || key === 'chain-second') {
        // You take the seat that the other one leaves, and whoever still shares is RAC 1.
        expect(after.passengers[other!]!.place).toEqual(before.passengers[by]!.place)
        expect(now.place).toEqual(before.passengers[other!]!.place)
        const stays = other === bashir ? divya : bashir
        // The captions call the one who stays, and the one passed over, by name.
        expect(other).toBe(key === 'chain' ? bashir : divya)
        if (key === 'chain-second') expect([by, rail.gaps(left, before.passengers[by]!.place!).map(nameOf)]).toEqual([zoya, ['BF']])
        expect([rail.standing(before, stays), rail.standing(after, stays)]).toMatchObject([
          { status: 'RAC', number: key === 'chain' ? 2 : 1 },
          { status: 'RAC', number: 1 },
        ])
        expect(rail.fits(left, before.passengers[by]!.place!, before.passengers[stays]!.trip)).toBe(key === 'chain')
      }
      if (key === 'up') expect([was.status, now.status, number]).toEqual(['RAC', 'RAC', was.number! - 1])
      if (key === 'in') expect(now.place).toEqual(before.passengers[by]!.place)
      if (key === 'nobody') expect(rail.moved(before, after)).toHaveLength(1)
      if (key === 'had') expect(now).toEqual(was)
    }
    // "Falls to RAC 1": nothing else can stand there.
    expect(new Set(taps.map(news).filter(({ key }) => key === 'up').map(({ number }) => number))).toEqual(new Set([1]))
  })
})

describe('figure 5, Two number ones', () => {
  const [train, vikram, you] = [rail.TWO_NUMBER_ONES, 4, 5]
  const { taps, states } = everyTap(train, you)
  const news = ({ before, after }: Tap) => rail.quotaNews(before, after, you, vikram)

  it('opens on these eight, two number ones among them', () => {
    expect(seats(train)).toEqual([
      ['AF', 'berth 1'],
      ['AF', 'berth 2'],
      ['BF', 'berth 3'],
      ['CF', 'berth 4'],
      ['AF', null],
      ['CF', null],
      ['AD', null],
      ['DF', null],
    ])
    expect(train.passengers.map(({ quota }) => quota)).toEqual(['GN', 'GN', 'PQ', 'PQ', 'GN', 'PQ', 'GN', 'PQ'])
    expect(tickets(train).slice(4)).toEqual(['WL 1', 'WL 1', 'WL 2', 'WL 2'])
  })

  it('moves only the queue of the berth, in all 98 states', () => {
    expect(states).toBe(98)
    for (const { before, after, by } of taps) {
      const others = rail.moved(before, after).filter(({ passenger }) => passenger !== by)
      for (const { passenger } of others) expect(before.passengers[passenger]!.quota).toBe(before.passengers[by]!.quota)
    }
  })

  it('reaches every caption, and each is true there', () => {
    expect(Object.keys(tally(taps.map((tap) => news(tap).key)))).toEqual(['goes', 'nobody', 'theirs', 'yours', 'yours-only'])
    for (const tap of taps) {
      const { key, by, other } = news(tap)
      const quota = tap.before.passengers[by]!.quota
      expect(promoted(tap.steps)).toEqual(key === 'nobody' ? [] : [key.startsWith('yours') ? you : other])
      if (key === 'theirs') expect([quota, tickets(tap.before)[you], tickets(tap.after)[you]]).toEqual(['GN', 'WL 1', 'WL 1'])
      if (key.startsWith('yours')) expect([quota, tickets(tap.before)[you], status(tap.before, vikram) === 'WL']).toEqual(['PQ', 'WL 1', key === 'yours'])
      if (key === 'goes') expect(status(tap.before, you)).toBe('CNF')
      // "Nobody left in that queue fits it", whether or not anybody is left.
      if (key === 'nobody')
        for (const id of rail.queueOf(tap.after, quota))
          expect(rail.fits(tap.after, tap.before.passengers[by]!.place!, tap.after.passengers[id]!.trip)).toBe(false)
    }
  })

  it('answers the taps of the end-to-end test', () => {
    const first = rail.cancel(train, 0).train
    expect([rail.quotaNews(train, first, you, vikram).key, tickets(first)[vikram], tickets(first)[you]]).toEqual(['theirs', 'CNF 1', 'WL 1'])
    const second = rail.cancel(first, 2).train
    expect([rail.quotaNews(first, second, you, vikram).key, tickets(second)[you]]).toEqual(['yours-only', 'CNF 3'])
  })
})

describe('the replay of figures 1, 4 and 5', () => {
  it('shows one person moving in three pictures, and figure 4’s chain in five', () => {
    const { train } = rail.CANCEL_SOMEBODY
    expect(rail.replay(train, rail.cancel(train, 0).steps).map(({ lift, placed }) => [lift, placed])).toEqual([[null, []], [9, [9]], [null, [9]]])
    expect(rail.replay(train, rail.cancel(train, 5).steps)).toHaveLength(1)
    const chain = rail.replay(rail.TWO_TO_A_BERTH, rail.cancel(rail.TWO_TO_A_BERTH, 0).steps)
    expect(chain.map(({ lift, placed }) => [lift, placed])).toEqual([[null, []], [3, [3]], [null, [3]], [5, [3, 5]], [null, [3, 5]]])
    // The reader's row changes in the fourth, and the number with it. A seat says its number, not the queue's.
    expect(chain.map((shot) => rail.seen(shot, 5)).map(({ status: s, number }) => `${s} ${number}`)).toEqual(['WL 1', 'WL 1', 'WL 1', 'RAC 2', 'RAC 2'])
    expect(chain.map((shot) => rail.seen(shot, 4).number)).toEqual([2, 1, 1, 1, 1])
  })

  it('holds the queue still while somebody goes up, and ends on the train as it is', () => {
    const { train, you } = rail.CANCEL_SOMEBODY
    const shots = rail.replay(train, rail.cancel(train, 1).steps)
    expect(shots.map((shot) => rail.seen(shot, you).number)).toEqual([3, 3, 2])
    for (const [opening, reader] of [[train, you], [rail.TWO_TO_A_BERTH, 5], [rail.TWO_NUMBER_ONES, 5]] as const)
      for (const { before, after, steps } of everyTap(opening, reader).taps)
        expect(rail.replay(before, steps).at(-1)).toEqual({ train: after, queue: after, lift: null, placed: promoted(steps) })
  })
})

describe('figure 6, Make the chart', () => {
  const { train, leaving } = rail.MAKE_THE_CHART
  const [ravi, mina, ajay, noor, gita, paul, you, asif] = [6, 7, 8, 9, 10, 11, 12, 13] as const
  const second = rail.cancel(train, leaving[0]!)
  const third = rail.cancel(second.train, leaving[1]!)
  const chart = rail.chart(third.train)
  const trains = [train, second.train, third.train, ...chart.steps.map((step) => step.train)]

  it('has six steps, and these tickets for the reader', () => {
    expect(trains).toHaveLength(6)
    expect(kinds(chart.steps)).toEqual([['released'], ['promoted', you], ['dropped', gita, paul, asif]])
    expect(trains.map((now) => tickets(now)[you])).toEqual(['WL 5', 'WL 4', 'WL 3', 'WL 3', 'CNF 4', 'CNF 4'])
    expect(train.passengers[you]!.bookedAs).toMatchObject({ status: 'WL', number: 5 })
    expect(leaving).toEqual([1, noor])
  })

  it('opens on these fourteen', () => {
    expect([train.berths.length, train.racBerths]).toEqual([5, 1])
    expect(seats(train).map(([name]) => name)).toEqual(['AF', 'AF', 'AD', 'DF', 'CF', 'BF', 'AF', 'AF', 'AF', 'BF', 'AE', 'AF', 'AC', 'BE'])
    expect(tickets(train)).toEqual(['CNF 1', 'CNF 2', 'CNF 3', 'CNF 3', 'CNF 4', 'CNF 5', 'RAC 1', 'RAC 2', 'WL 1', 'WL 2', 'WL 3', 'WL 4', 'WL 5', 'WL 1'])
  })

  it('has berth 4 empty for you from the start, in the other quota', () => {
    expect(rail.fits(train, berth(3), trip('AC'))).toBe(true)
    expect([train.berths[3], train.passengers[you]!.quota]).toEqual(['PQ', 'GN'])
  })

  it('gives Ravi a berth and Ajay his seat in step 2, and frees nothing in step 3', () => {
    expect(promoted(second.steps)).toEqual([ravi, ajay])
    expect([ravi, mina, ajay, noor].map((id) => tickets(second.train)[id])).toEqual(['CNF 2', 'RAC 1', 'RAC 2', 'WL 1'])
    expect(second.train.passengers[ajay]!.place).toEqual(train.passengers[ravi]!.place)
    expect(promoted(third.steps)).toEqual([])
    expect([gita, paul, you].map((id) => tickets(third.train)[id])).toEqual(['WL 1', 'WL 2', 'WL 3'])
  })

  it('releases berths too short for Gita, Paul and Asif, and long enough for you', () => {
    const released = trains[3]!
    expect([3, 4].map((index) => rail.gaps(released, berth(index)).map(nameOf))).toEqual([['AC'], ['AB']])
    for (const id of [gita, paul, asif]) {
      expect(rail.findBerth(released, released.passengers[id]!.trip, 'GN')).toBeNull()
      expect(rail.findSeat(released, released.passengers[id]!.trip, 'GN')).toBeNull()
    }
    expect(released.passengers.map(({ place }) => place)).toEqual(trains[2]!.passengers.map(({ place }) => place))
  })

  it('leaves Mina and Ajay on the two halves of one berth', () => {
    expect([mina, ajay].map((id) => trains[5]!.passengers[id]!.place)).toEqual([{ on: 'seat', index: 1 }, { on: 'seat', index: 0 }])
  })

  it('is drawn in these pictures, step by step', () => {
    const steps = rail.chartSteps(rail.MAKE_THE_CHART)
    expect(steps.map(({ shots }) => shots.at(-1)!.train)).toEqual(trains)
    // Sana goes, Ravi gets the berth, and then Ajay the seat. Noor's row is empty before it closes.
    expect(steps.map(({ shots }) => shots.map(({ lift }) => lift))).toEqual([[null], [null, ravi, null, ajay, null], [null, null], [null], [you, null], [null]])
    expect(steps.map(({ shots }) => shots.at(-1)!.placed)).toEqual([[], [ravi, ajay], [], [], [you], []])
    expect(steps.map(({ shots }) => shots.map((shot) => rail.seen(shot, you)).map(({ status: s, number }) => (number ? `${s} ${number}` : s)))).toEqual([
      ['WL 5'],
      ['WL 5', 'WL 5', 'WL 5', 'WL 5', 'WL 4'],
      ['WL 4', 'WL 3'],
      ['WL 3'],
      ['CNF', 'CNF'],
      ['CNF'],
    ])
    expect(steps.map(({ opened }) => opened.map(({ berth: index, stretch }) => `${index + 1} ${nameOf(stretch)}`))).toEqual([[], [], [], ['4 AC', '5 AB'], [], []])
    // Whoever is dropped is still seen in the row they had, both of them ahead of where you stood.
    const last = steps[5]!.shots[0]!
    expect([gita, paul, asif].map((id) => rail.standing(last.queue, id).number)).toEqual([1, 2, 1])
  })

  it('lets you in however many of the two have cancelled', () => {
    for (const now of trains.slice(0, 3)) expect(tickets(rail.chart(now).train)[you]).toBe('CNF 4')
  })
})

describe('figure 7, Fill the train', () => {
  const crowd = rail.makeCrowd()
  const { you } = crowd
  const QUOTAS = ['GN', 'PQ'] as const
  const COUNTS = Array.from({ length: 21 }, (_, n) => n)
  const run = (name: string, quota: rail.Quota, cancellations: number, skip = true) =>
    rail.run(crowd, { trip: trip(name), quota, cancellations, skip })
  const ends = (of: rail.Run) => [of.waiting, of.charted].map((train) => tickets(train)[you]!.replace(/^CNF.*/, 'CNF')).join(' > ')
  /** Every setting of the figure: 15 trips, two queues, two rules, 0 to 20 cancellations. */
  const settings = QUOTAS.flatMap((quota) =>
    [true, false].flatMap((skip) => rail.TRIPS.flatMap((t) => COUNTS.map((n) => ({ name: nameOf(t), quota, skip, n, run: run(nameOf(t), quota, n, skip) })))),
  )
  const news = ({ run: of }: (typeof settings)[number]) => rail.runNews(of, you)
  const having = (...keys: rail.RunKey[]) => settings.filter((setting) => keys.includes(news(setting)))

  it('has eight berths, one shared, 54 people and 1,260 settings', () => {
    expect([crowd.train.berths.length, crowd.train.racBerths, you, settings.length]).toEqual([8, 1, 41, 1260])
    expect(run('CD', 'GN', 0).booked.passengers).toHaveLength(54)
    expect(crowd.train.berths).toEqual(['GN', 'GN', 'GN', 'GN', 'GN', 'PQ', 'PQ', 'PQ'])
  })

  it('starts on WL 6, RAC 2 and a seat, with 4 of 23 in and 13 dropped', () => {
    const rest = run('CD', 'GN', 12)
    expect([tickets(rest.booked)[you], ends(rest), rail.runNews(rest, you)]).toEqual(['WL 6', 'RAC 2 > RAC 2', 'seat'])
    expect([rest.gotIn.length, has(rest.booked, 'WL').length, has(rest.charted, 'DROPPED').length]).toEqual([4, 23, 13])
  })

  it('books you as WL 6 behind 23 on the lists in every setting', () => {
    for (const { run: of } of settings) {
      expect(tickets(of.booked)[you]).toBe('WL 6')
      expect(has(of.booked, 'WL')).toHaveLength(23)
    }
  })

  it('lets nobody in and drops all 23 when nobody cancels', () => {
    for (const { n, run: of } of settings.filter((setting) => setting.n === 0))
      expect([n, of.gotIn.length, has(of.charted, 'DROPPED').length]).toEqual([0, 0, 23])
  })

  it('gives the table of section 7.2', () => {
    const cell = (name: string, n: number) => {
      const [last, end] = ends(run(name, 'GN', n)).split(' > ')
      return end === 'CNF' ? 'C' : end!.startsWith('RAC') ? 'r' : last!.replace('WL ', '.')
    }
    expect(Object.fromEntries(['AB', 'AD', 'AF', 'CD', 'DE'].map((name) => [name, [0, 5, 10, 12, 14, 18, 20].map((n) => cell(name, n)).join(' ')]))).toEqual({
      AB: '.6 r r C C C C',
      AD: '.6 .2 .2 .2 .1 r r',
      AF: '.6 .2 .2 .2 .1 .1 .1',
      CD: '.6 .2 r r r r r',
      DE: '.6 .2 C C C C C',
    })
  })

  it('drops a WL 1 and confirms a WL 5: the two settings the prose sends the reader to', () => {
    expect(COUNTS.filter((n) => ends(run('AD', 'GN', n)) === 'WL 1 > DROPPED')).toEqual([14, 15, 16, 17])
    // Exactly 10: with 7 to 9 it is a seat, and from 11 a berth before the chart.
    expect(COUNTS.filter((n) => ends(run('BC', 'PQ', n)) === 'WL 5 > CNF')).toEqual([10])
    expect([ends(run('BC', 'PQ', 9)), ends(run('BC', 'PQ', 11))]).toEqual(['WL 5 > RAC 4', 'CNF > CNF'])
  })

  it('answers the keys of the end-to-end test', () => {
    expect([ends(run('AD', 'GN', 12)), ends(run('AD', 'GN', 14))]).toEqual(['WL 2 > DROPPED', 'WL 1 > DROPPED'])
  })

  it('reaches every caption, and "held up" only with the switch off', () => {
    expect(tally(settings.map(news))).toEqual({
      'at-chart': 47,
      berth: 60,
      'fell-dropped': 543,
      'first-dropped': 72,
      'held-up': 254,
      'never-moved': 84,
      'no-cancel': 60,
      outranked: 6,
      seat: 119,
      'seat-to-berth': 15,
    })
    expect(having('held-up').every(({ skip }) => !skip)).toBe(true)
    expect(having('at-chart', 'seat-to-berth').every(({ skip }) => skip)).toBe(true)
  })

  it('had nothing for whoever is dropped "with nothing empty", at the moment the quotas became one', () => {
    for (const { quota, run: of } of having('first-dropped', 'never-moved', 'fell-dropped')) {
      const released = of.steps.find(({ kind }) => kind === 'released')!.train
      const { trip: t } = released.passengers[you]!
      expect(rail.findBerth(released, t, quota) ?? rail.findSeat(released, t, quota)).toBeNull()
    }
    expect(new Set(having('first-dropped').map(({ run: of }) => tickets(of.waiting)[you]))).toEqual(new Set(['WL 1']))
    expect(new Set(having('never-moved').map(({ run: of }) => tickets(of.waiting)[you]))).toEqual(new Set(['WL 6']))
    expect(new Set(having('fell-dropped').map(({ run: of }) => tickets(of.waiting)[you]))).toEqual(new Set(['WL 2', 'WL 3', 'WL 4', 'WL 5']))
  })

  it('gives a pooled reader’s seat to the general queue in six settings', () => {
    const lost = having('outranked')
    expect(lost.map(({ name, quota, n }) => `${name} ${quota} ${n}`)).toEqual(['CD', 'CE'].flatMap((name) => [18, 19, 20].map((n) => `${name} PQ ${n}`)))
    for (const { name, run: of } of lost) {
      const released = of.steps.find(({ kind }) => kind === 'released')!.train
      expect(rail.findBerth(released, trip(name), 'PQ')).toBeNull()
      const seat = rail.findSeat(released, trip(name), 'PQ')!
      const winner = of.charted.passengers.find(({ trip: t, place }) => place?.on === 'seat' && place.index === seat.index && overlap(t, trip(name)))!
      const before = released.passengers[of.charted.passengers.indexOf(winner)]!
      expect([before.quota, rail.statusOf(before)]).toEqual(['GN', 'WL'])
    }
  })

  it('holds you up behind somebody who doesn’t fit, while a place is empty for you', () => {
    for (const { quota, run: of } of having('held-up')) {
      const { trip: t } = of.charted.passengers[you]!
      expect(rail.findBerth(of.charted, t, quota) ?? rail.findSeat(of.charted, t, quota)).not.toBeNull()
      const stands = (id: number) => (status(of.waiting, id) === 'RAC' ? 0 : of.waiting.passengers[id]!.quota === 'GN' ? 1 : 2)
      const inTheWay = ids(of.charted).filter((id) => {
        const p = of.charted.passengers[id]!
        const waits = status(of.charted, id) === 'RAC' || status(of.charted, id) === 'DROPPED'
        const isAhead = stands(id) < stands(you) || (stands(id) === stands(you) && id < you)
        return waits && isAhead && !rail.findBerth(of.charted, p.trip, p.quota)
      })
      expect(inTheWay.length).toBeGreaterThan(0)
    }
  })

  it('gets you in by the pool and nothing else when you still waited at the chart', () => {
    for (const { quota, run: of } of having('at-chart')) {
      const { trip: t } = of.waiting.passengers[you]!
      expect(rail.findBerth(of.waiting, t, quota) ?? rail.findSeat(of.waiting, t, quota)).toBeNull()
    }
    // A berth from the other quota, and a seat and a berth of your own for the last two.
    for (const { run: of } of having('seat-to-berth')) expect(of.charted.berths[of.charted.passengers[you]!.place!.index]).toBe('PQ')
    for (const { quota, run: of } of having('berth')) expect(of.charted.berths[of.waiting.passengers[you]!.place!.index]).toBe(quota)
    for (const { run: of } of having('seat')) expect([of.waiting, of.charted].map((train) => status(train, you))).toEqual(['RAC', 'RAC'])
  })

  it('has room in the drawing and in the readouts for the longest', () => {
    const numbers = (what: rail.Status, of: (setting: (typeof settings)[number]) => [rail.Train, number][]) =>
      Math.max(...settings.flatMap(of).map(([train, id]) => (status(train, id) === what ? rail.standing(train, id).number! : 0)))
    // The longest queue just before the chart, whichever of the two is drawn.
    expect(numbers('WL', ({ run: of }) => ids(of.waiting).map((id) => [of.waiting, id]))).toBe(16)
    expect(numbers('RAC', ({ run: of }) => [[of.waiting, you], [of.charted, you]])).toBe(7)
    expect(Math.max(...settings.map(({ run: of }) => of.gotIn.length))).toBe(6)
  })

  it('ends better for you with skipping in 145 of 630 cases, worse in 16 and the same in the rest', () => {
    const rank: Record<rail.Status, number> = { DROPPED: 0, RAC: 1, CNF: 2, WL: 0, CAN: 0 }
    const changes = settings.filter(({ skip }) => skip).map(({ name, quota, n, run: of }) => ({
      name,
      quota,
      n,
      by: rank[status(of.charted, you)] - rank[status(run(name, quota, n, false).charted, you)],
    }))
    expect([changes.length, changes.filter(({ by }) => by > 0).length, changes.filter(({ by }) => by < 0).length]).toEqual([630, 145, 16])
    expect([ends(run('AD', 'GN', 14)), ends(run('AD', 'GN', 14, false))]).toEqual(['WL 1 > DROPPED', 'RAC 4 > RAC 4'])
  })

  it('never moves more than five people on the train for one more cancellation in the settings of the prose, so a drag doesn’t flicker', () => {
    for (const [name, quota] of [['CD', 'GN'], ['AD', 'GN'], ['BC', 'PQ']] as const) {
      const places = COUNTS.map((n) => run(name, quota, n).charted.passengers.map(({ place }) => place && `${place.on} ${place.index}`))
      for (const [i, before] of places.slice(0, -1).entries())
        expect(places[i + 1]!.filter((place, id) => place !== before[id]).length).toBeLessThanOrEqual(5)
    }
  })

  it('never lets anybody in without a cancellation once every stretch is sold, on 200 crowds and by both rules', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { train, later } = rail.makeCrowd(seed)
      // Everybody who comes later, and then every trip in either queue once more.
      const more = [...later, ...QUOTAS.flatMap((quota) => rail.TRIPS.map((t) => ({ trip: t, quota })))]
      const booked = more.reduce(rail.book, train)
      expect(has(booked, 'CNF').length + has(booked, 'RAC').length).toBe(has(train, 'CNF').length + has(train, 'RAC').length)
      for (const skip of [true, false]) expect(promoted(rail.chart(booked, { skip }).steps)).toEqual([])
    }
  })
})

describe('the prose', () => {
  it('counts trips: 15 between six stations and 190 between twenty', () => {
    expect(rail.TRIPS).toHaveLength(15)
    const trips = (stations: number) => (stations * (stations - 1)) / 2
    expect([trips(rail.STATIONS), trips(20)]).toEqual([15, 190])
  })

  it('puts 7.5 per cent as 3 in every 40, and 7 shared berths as 14 people', () => {
    expect([(7.5 / 100) * 40, 7 * 2]).toEqual([3, 14])
  })
})
