/**
 * The numbers essay 7 prints, worked out by the library from the exact inputs its figures use. A caption, a readout, a
 * description, an end-to-end test or a sentence may state a number only if it is pinned here, and an "always" or a
 * "never" only if a test here goes through every case. If one of these fails, the words that quote it are wrong too.
 */
import { describe, expect, it } from 'vitest'
import { duration } from '@/kit/format'
import * as lift from '@/lib/lift'

const { simulate, trip } = lift
const lifts = (count: number): lift.Start[] => Array.from({ length: count }, () => ({ floor: 0 }))
const mean = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0) / numbers.length
const range = (from: number, to: number, step = 1) =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step)
/** Minutes and seconds as the figures print them, with plain spaces so that they can be read here. */
const print = (seconds: number) => duration(seconds * 1000).replaceAll('\u00a0', ' ')
const at = (run: lift.Run) => lift.moments(run).map(({ at }) => at)
const lengths = (run: lift.Run, pace: number) => Math.round((lift.lastOut(run) / pace) * 10) / 10

describe('what every figure rests on', () => {
  it('has a stop of 11 seconds: 2 to open, 3 open, 3 to close and 3 to slow down and start again', () => {
    const { opening, open, closing } = lift.DOORS
    expect([opening, open, closing, lift.START_STOP]).toEqual([2, 3, 3, 3])
    expect(opening + open + closing + lift.START_STOP).toBe(11)
  })

  it('has floors 3 metres apart, 1.5 metres a second, 2 seconds a floor, and a lift that is full at eight', () => {
    expect([lift.FLOOR_METRES, lift.SPEED, lift.PER_FLOOR, lift.FULL]).toEqual([3, 1.5, 2, 8])
  })

  it('has the paces that the figures print', () => {
    expect(lift.PACE).toEqual({ press: 6, callers: 8, stream: 60, trip: 8, answer: 8, queue: 12, building: 60 })
  })
})

describe('figure 1: press the button', () => {
  const run = (to: number, rule: lift.Rule) =>
    simulate({ top: 8 }, [{ floor: 8, riders: [0] }], rule, [{ at: 0, from: 3, to }])
  const press = (to: number, rule: lift.Rule) => {
    const { people } = run(to, rule)
    return [people[0]!.wait, people[0]!.home, people[1]!.home]
  }

  it('brings somebody going up home in the same second, from floor 6 up', () => {
    expect([press(7, 'collective'), press(7, 'nearest')]).toEqual([[38, 57, 21], [15, 57, 32]])
    for (const to of [6, 7, 8]) expect(press(to, 'collective')[1]).toBe(press(to, 'nearest')[1])
  })

  it('gets you in 23 seconds sooner and the other passenger out 11 seconds later by stopping', () => {
    const [passing, stopping] = [press(7, 'collective'), press(7, 'nearest')]
    expect([passing[0]! - stopping[0]!, stopping[2]! - passing[2]!]).toEqual([23, 11])
  })

  it('does not for 4 and 5, where the nearest rule takes them up before it takes the rider down', () => {
    expect([press(4, 'collective'), press(4, 'nearest')]).toEqual([[38, 51, 21], [15, 28, 47]])
    expect([press(5, 'collective'), press(5, 'nearest')]).toEqual([[38, 53, 21], [15, 30, 51]])
  })

  it('stops for somebody going down under both rules, and both are on the ground after 32 seconds', () => {
    expect([press(0, 'collective'), press(0, 'nearest')]).toEqual([[15, 32, 32], [15, 32, 32]])
  })

  it('steps through these moments, and passes you at 12 seconds with one of eight places taken', () => {
    expect(at(run(7, 'collective'))).toEqual([12, 21, 38, 57])
    expect(lift.moments(run(7, 'collective'))[0]).toEqual({ at: 12, kind: 'pass', lift: 0, floor: 3, who: [0] })
    expect(lift.look(run(7, 'collective'), 12).lifts[0]).toMatchObject({ floor: 3, riders: [1] })
    expect(at(run(7, 'nearest'))).toEqual([15, 32, 57])
    for (const rule of ['collective', 'nearest'] as const) expect(at(run(0, rule))).toEqual([15, 32])
  })

  it('is over within its axis of 60 seconds, after about 10 seconds of the reader’s', () => {
    expect([7, 0].map((to) => lift.lastOut(run(to, 'collective')))).toEqual([58, 34])
    expect(lengths(run(7, 'nearest'), lift.PACE.press)).toBe(9.7)
  })

  it('gives each state its words', () => {
    const tell = lift.tellPress
    expect(tell(null, 'collective', false, false)).toBe('start')
    expect([tell(7, 'collective', false, false), tell(0, 'nearest', false, true)]).toEqual(['running', 'running'])
    expect([tell(7, 'collective', true, false), tell(7, 'nearest', true, false)]).toEqual(['passed', 'stopped'])
    expect([tell(7, 'collective', true, true), tell(7, 'nearest', true, true)]).toEqual(['same', 'same'])
    expect(tell(0, 'collective', true, true)).toBe('down')
  })
})

describe('figure 2: three rules, three callers', () => {
  const callers = [{ at: 0, from: 6, to: 0 }, { at: 1, from: 2, to: 0 }, { at: 2, from: 8, to: 0 }]
  const by = (rule: lift.Rule) => simulate({ top: 8 }, [{ floor: 4 }], rule, callers)
  const RULES = ['first', 'nearest', 'collective'] as const

  it('passes the one who pressed first, and all three are home 16 seconds sooner than by age', () => {
    expect(by('collective').events).toContainEqual(
      expect.objectContaining({ kind: 'pass', at: 4, level: 6, floor: 6, why: 'other-way' }),
    )
    expect(RULES.map((rule) => by(rule).people.map(({ home }) => home))).toEqual([[78, 78, 78], [62, 62, 62], [62, 62, 62]])
  })

  it('has these waits, for Asha, Bilal and Chitra, and nearest first has the lowest average', () => {
    expect(RULES.map((rule) => by(rule).people.map(({ wait }) => wait))).toEqual([[9, 27, 49], [9, 46, 22], [28, 46, 11]])
    expect(RULES.map((rule) => by(rule).averageWait.toFixed(1))).toEqual(['28.3', '25.7', '28.3'])
  })

  it('stops on these floors at these moments, and passes only Asha', () => {
    const steps = (rule: lift.Rule) => lift.moments(by(rule)).map(({ at, kind, floor }) => [at, kind, floor])
    expect(steps('first')).toEqual([[9, 'open', 6], [28, 'open', 2], [51, 'open', 8], [78, 'open', 0]])
    expect(steps('nearest')).toEqual([[9, 'open', 6], [24, 'open', 8], [47, 'open', 2], [62, 'open', 0]])
    expect(steps('collective')).toEqual([
      [6, 'pass', 6], [13, 'open', 8], [28, 'open', 6], [47, 'open', 2], [62, 'open', 0],
    ])
    expect(lift.moments(by('collective'))[0]).toMatchObject({ who: [0] })
  })

  it('starts at second 3, when all three have pressed and the lift has set off the same way under every rule', () => {
    const [first, ...rest] = RULES.map((rule) => lift.look(by(rule), 3))
    expect(first!.lamps).toHaveLength(3)
    expect(first!.lifts[0]).toMatchObject({ phase: 'moving', riders: [] })
    for (const { lifts } of rest) expect(lifts[0]!.floor).toBe(first!.lifts[0]!.floor)
  })

  it('is over within an axis of 84 seconds, and not within one of 80', () => {
    expect(RULES.map((rule) => lift.lastOut(by(rule)))).toEqual([81, 65, 65])
    expect(lengths(by('first'), lift.PACE.callers)).toBe(10.1)
    for (const rule of RULES) expect(lift.look(by(rule), lift.lastOut(by(rule))).people.map(({ stage }) => stage)).toEqual(['home', 'home', 'home'])
  })
})

describe('figure 3: wait on the eighth floor', () => {
  const day = (rule: lift.Rule, every: number, until = 600) =>
    simulate({ top: 8 }, lifts(1), rule, [{ at: 1, from: 8, to: 0 }, ...lift.stream(every, until)])
  const zoya = (...of: Parameters<typeof day>) => day(...of).people[0]!.wait
  const others = (run: lift.Run) => lift.waitOfOthers(run, 0)
  const EVERY = range(15, 30).reverse()

  it('leaves her there for as long as the stream lasts, once it is dense enough', () => {
    expect(EVERY.map((every) => zoya('nearest', every))).toEqual([
      39, 39, 39, 39, 39, 39, 39, 81, 80, 162, 643, 655, 667, 650, 662, 645,
    ])
    expect([300, 600, 1200].map((until) => zoya('nearest', 20, until))).toEqual([326, 643, 1229])
    expect([81, 80, 162, 643].map(print)).toEqual(['1 min 21 s', '1 min 20 s', '2 min 42 s', '10 min 43 s'])
  })

  it('fetches her in 39 seconds under the lift rule, however many come', () => {
    for (const every of EVERY) expect(zoya('collective', every)).toBe(39)
  })

  it('has these waits for everybody else, 12 seconds on average under both rules at one every 20 seconds', () => {
    const averages = (rule: lift.Rule) => EVERY.map((every) => others(day(rule, every)).toFixed(1)).join(' ')
    expect(averages('nearest')).toBe(
      '7.0 7.2 7.0 7.3 8.1 8.9 10.2 9.4 6.4 13.1 11.5 14.2 14.6 16.3 16.8 17.7',
    )
    expect(averages('collective')).toBe(
      '7.0 7.2 7.7 8.0 8.8 10.1 11.4 13.0 11.6 22.4 11.7 21.7 21.1 19.2 18.7 18.9',
    )
    expect((['nearest', 'collective'] as const).map((rule) => Math.round(others(day(rule, 20))))).toEqual([12, 12])
  })

  it('is stepped through a minute at a time, and stops as the doors open for her', () => {
    const steps = (rule: lift.Rule) => {
      const run = day(rule, 20)
      const her = run.people[0]!
      return lift.minutesOf(run, her).map((time) => `${time} ${lift.tellWait(her, time)}`)
    }
    expect(steps('nearest')).toEqual([...range(60, 600, 60).map((time) => `${time} waiting`), '644 open', '660 gone'])
    expect(steps('collective')).toEqual(['40 open', ...range(60, 600, 60).map((time) => `${time} gone`)])
  })

  it('has as many waits as the figure has room for, none of them printed longer than 11 characters', () => {
    for (const every of EVERY) expect(print(zoya('nearest', every)).length).toBeLessThanOrEqual('10 min 43 s'.length)
  })

  it('shows in the average too, unless she is left out of it', () => {
    expect([day('nearest', 20), day('collective', 20)].map((run) => Math.round(run.averageWait))).toEqual([32, 13])
  })

  it('tells her wait in four ways, and never turns back once it is on its way to her', () => {
    const keys = EVERY.map((every) => lift.tellStream(day('nearest', every)))
    expect(keys.join(' ')).toBe(
      'steady steady steady steady steady steady steady slips slips slips stuck stuck stuck stuck stuck stuck',
    )
    for (const every of EVERY) {
      expect(lift.tellStream(day('collective', every))).toBe('ahead')
      const run = day('nearest', every)
      const { boarded } = run.people[0]!
      const before = run.lifts[0]!.track.filter(({ phase, end }) => phase === 'moving' && end < boarded)
      expect(before.filter(({ to }) => to > 2)).toHaveLength(1)
      // It leaves for her when nobody nearer is calling, and there was always somebody each time the doors shut before.
      const start = before.at(-1)!.start
      expect(lift.look(run, start).lamps.map(({ floor }) => floor)).toEqual([8])
      for (const event of run.events) {
        if (event.kind !== 'shut' || event.at >= start) continue
        const { lamps, lifts } = lift.look(run, event.at)
        expect(lifts[0]!.riders.length + lamps.filter(({ floor }) => floor < 8).length).toBeGreaterThan(0)
      }
    }
  })

  it('has the last short trip start 30 seconds or less before the end of the ten minutes, and ends within the axis', () => {
    for (const every of EVERY) {
      const { people } = day('nearest', every)
      const last = Math.max(...people.map(({ at }) => at))
      expect(last).toBeGreaterThanOrEqual(570)
      expect(last).toBeLessThan(600)
      for (const rule of ['nearest', 'collective'] as const) expect(lift.lastOut(day(rule, every))).toBeLessThanOrEqual(696)
    }
  })

  it('is not a matter of a bad average: over 60 days of each kind nearest first has the shortest average wait', () => {
    for (const when of ['morning', 'lunch', 'evening'] as const) {
      for (const perMinute of [2, 4]) {
        const average = (rule: lift.Rule) =>
          mean(
            range(0, 59).map(
              (seed) => simulate({ top: 10 }, lifts(1), rule, lift.crowd({ top: 10, when, perMinute, minutes: 20, seed })).averageWait,
            ),
          )
        const nearest = average('nearest')
        expect(nearest).toBeLessThan(average('collective'))
        expect(nearest).toBeLessThan(average('first'))
      }
    }
  })
})

describe('figure 4: count what a stop costs', () => {
  const four = [2, 4, 6, 8]
  const SETS = range(0, 511).map((bits) => range(1, 9).filter((floor) => (bits >> (floor - 1)) & 1))
  const SPEEDS = range(1, 3, 0.25)

  it('has four stops cost 44 seconds, and twice the speed give back 2 of them', () => {
    expect(trip(0, 10, four)).toMatchObject({ seconds: 69, direct: 25, lost: 44, stop: 11, worth: 5.5 })
    expect(trip(0, 10, [5])).toMatchObject({ seconds: 36, lost: 11 })
    expect(trip(0, 10, four, 3)).toMatchObject({ seconds: 67, direct: 17, lost: 50, stop: 12.9, worth: 12.9 })
    expect(trip(0, 10, [2, 4, 6])).toMatchObject({ seconds: 58, direct: 25, lost: 33 })
  })

  it('takes 25 seconds and 11 more for each stop but the last at 1.5 metres a second, wherever the stops are', () => {
    const at = (stops: number) => [...new Set(SETS.filter((set) => set.length === stops).map((set) => trip(0, 10, set).seconds))]
    expect(range(0, 9).map(at)).toEqual([[25], [36], [47], [58], [69], [80], [91], [102], [113], [124]])
  })

  it('gives back this many seconds at twice the speed, wherever the stops are', () => {
    const saved = (stops: number) => {
      const all = SETS.filter((set) => set.length === stops).map((set) => trip(0, 10, set).seconds - trip(0, 10, set, 3).seconds)
      return [Math.min(...all), Math.max(...all)]
    }
    expect(range(0, 9).map(saved)).toEqual([[8, 8], [6, 7], [4, 6], [3, 5], [2, 4], [1, 3], [1, 2], [1, 1], [0, 0], [0, 0]])
  })

  it('never gets up to 3 metres a second over two floors, and does on the whole trip', () => {
    /** Seconds at a steady speed, between gathering it and slowing down again. None means that it never got there. */
    const steady = (to: number, speed: number) => {
      const { start, end, shape } = trip(0, to, [], speed).track[0]!
      return end - start - shape!.delay - 2 * shape!.ramp
    }
    expect(steady(2, 3)).toBeCloseTo(0, 9)
    expect([steady(2, 1.5), steady(10, 3)].map((seconds) => seconds > 1)).toEqual([true, true])
    // It tops out at 2: the ramp is the speed over 0.8, and half a second.
    expect((trip(0, 2, [], 3).track[0]!.shape!.ramp - 0.5) * 0.8).toBeCloseTo(2, 9)
  })

  it('never has the stops and the ride take the same time, and never takes longer than 128 seconds', () => {
    let longest = 0
    for (const set of SETS) {
      for (const speed of SPEEDS) {
        const { lost, direct, seconds } = trip(0, 10, set, speed)
        expect(lost).not.toBe(direct)
        longest = Math.max(longest, seconds)
      }
    }
    expect(longest).toBe(128)
    expect(trip(0, 10, range(1, 9), 1).seconds).toBe(128)
  })

  it('spends most of a stop on the doors, at every speed', () => {
    const { opening, open, closing } = lift.DOORS
    for (const speed of SPEEDS) {
      expect((opening + open + closing) / trip(0, 10, [5], speed).stop).toBeGreaterThan(0.6)
      for (const stop of range(1, 9)) expect(trip(0, 10, [stop], speed).lost).toBeLessThan(2 * (opening + open + closing))
    }
  })

  it('gives each state its words', () => {
    const verdict = (stops: number[], speed?: number) => lift.tellTrip(trip(0, 10, stops, speed))
    expect([verdict([]), verdict([5]), verdict([2, 4, 6]), verdict(four)]).toEqual(['none', 'ride', 'stops', 'stops'])
    for (const set of SETS) expect(lift.tellTrip(trip(0, 10, set)) === 'none').toBe(set.length === 0)
    expect(lift.sayTrip(null, four, 1.5)).toBe('start')
    expect([[], [5], four].map((stops) => lift.sayTrip('stop', stops, 3))).toEqual(['none', 'one', 'some'])
    expect([lift.sayTrip('speed', four, 3), lift.sayTrip('speed', four, 1.5)]).toEqual(['speed', 'some'])
    expect(lift.sayTrip('speed', range(1, 9), 3)).toBe('speed-same')
  })

  it('prints these for one stop at each speed: what it costs, and the floors the lift could ride in that time', () => {
    const prices = SPEEDS.map((speed) => lift.ride(four, speed)).map(({ speed, stop, worth }) => [speed, stop, worth])
    expect(prices).toEqual([
      [1, 10.4, 3.5], [1.25, 10.7, 4.5], [1.5, 11, 5.5], [1.75, 11.3, 6.6], [2, 11.6, 7.8],
      [2.25, 11.9, 9], [2.5, 12.3, 10.2], [2.75, 12.6, 11.5], [3, 12.9, 12.9],
    ])
  })

  it('opens its doors at the stops and at the end', () => {
    expect(lift.tripMoments(trip(0, 10, four)).map(Math.round)).toEqual([9, 24, 39, 54, 69])
  })

  it('has eight people lose 88 seconds between them, a minute and a half', () => {
    expect(8 * trip(0, 10, [5]).stop).toBe(88)
  })
})

describe('figure 5: which lift should answer?', () => {
  const START: lift.Start[] = [
    { floor: 9 }, { floor: 7, riders: [6] }, { floor: 3, riders: [5, 8] }, { floor: 0, riders: [2, 6] },
  ]
  const ask = (starts: lift.Start[]) => lift.assign(starts, 4, -1)
  const some = (floors: number[]) =>
    range(1, 2 ** floors.length - 1)
      .map((bits) => floors.filter((_, i) => (bits >> i) & 1))
      .filter((set) => set.length <= 4)
  /** Every lift the panel can make: ten floors, and at most four pressed, all on one side. */
  const STATES = range(0, 9).flatMap((floor): lift.Start[] => [
    { floor },
    ...some(range(0, 9).filter((each) => each > floor)).map((riders) => ({ floor, riders })),
    ...some(range(0, 9).filter((each) => each < floor)).map((riders) => ({ floor, riders })),
  ])
  const ANSWERS = STATES.map((state) => ask([state]).answers[0]!)

  it('has the closest of three lifts come last, 30 seconds after the soonest', () => {
    expect(ask(START.slice(0, 3))).toEqual({
      answers: [
        { seconds: 15, stops: [], floors: 5 },
        { seconds: 22, stops: [6], floors: 3 },
        { seconds: 45, stops: [5, 8], floors: 1 },
      ],
      soonest: 0,
      closest: 2,
    })
    expect(ask(START).answers[3]).toEqual({ seconds: 43, stops: [2, 6], floors: 4 })
    expect([2, 3, 4].map((count) => lift.tellAnswer(ask(START.slice(0, count))))).toEqual([
      { key: 'last', near: 1, soon: 0 },
      { key: 'last', near: 2, soon: 0 },
      { key: 'last', near: 2, soon: 0 },
    ])
  })

  it('has every lift arrive, when it runs alone, in the second that was forecast', () => {
    STATES.forEach((state, i) => {
      const run = simulate({ top: 9 }, [state], 'collective', [{ at: 0, from: 4, to: 0 }])
      expect(run.people[0]!.boarded).toBe(ANSWERS[i]!.seconds)
    })
  })

  it('has 1,264 states for a lift, and none takes longer than 77 seconds', () => {
    expect(STATES).toHaveLength(1264)
    expect(Math.max(...ANSWERS.map(({ seconds }) => seconds))).toBe(77)
  })

  it('never has a closer lift lose unless it had a stop to make first', () => {
    // The slowest lift without a stop at each distance, against the fastest of all that are further away.
    for (const floors of range(0, 5)) {
      const plain = ANSWERS.filter((answer) => answer.floors === floors && !answer.stops.length).map(({ seconds }) => seconds)
      const further = ANSWERS.filter((answer) => answer.floors > floors).map(({ seconds }) => seconds)
      if (further.length) expect(Math.max(...plain)).toBeLessThanOrEqual(Math.min(...further))
      // Nor one that is as close: without a stop it takes the least that this distance allows.
      expect(Math.max(...plain)).toBe(Math.min(...ANSWERS.filter((answer) => answer.floors === floors).map(({ seconds }) => seconds)))
    }
  })

  it('names the soonest of the lifts that are equally close, and no loser that is as soon as the winner', () => {
    const near = [{ floor: 5, riders: [8] }, { floor: 3 }]
    expect(ask(near)).toMatchObject({ closest: 0, soonest: 1 })
    expect(lift.tellAnswer(ask(near))).toEqual({ key: 'closest', near: 1, soon: 1 })
    const pairs = STATES.flatMap((a, i) => STATES.slice(0, 200).map((b, j) => [i, j, a, b] as const))
    let ties = 0
    for (const [i, j] of pairs) {
      const assignment = { answers: [ANSWERS[i]!, ANSWERS[j]!], soonest: ANSWERS[j]!.seconds < ANSWERS[i]!.seconds ? 1 : 0, closest: 0 }
      const { key, near, soon } = lift.tellAnswer(assignment)
      const [n, s] = [assignment.answers[near]!, assignment.answers[soon]!]
      if (ANSWERS[i]!.seconds === ANSWERS[j]!.seconds) ties++
      if (key === 'closest') expect(near).toBe(soon)
      else {
        expect(n.floors).toBeLessThan(s.floors)
        expect(n.seconds).toBeGreaterThan(s.seconds)
        expect(n.stops.length).toBeGreaterThan(0)
      }
    }
    expect(ties).toBeGreaterThan(0)
  })

  it('counts a guess as right when no other lift is sooner', () => {
    expect([0, 1, 2].map((guess) => lift.isSoonest(ask(START.slice(0, 3)), guess))).toEqual([true, false, false])
    expect([0, 1].map((guess) => lift.isSoonest(ask([{ floor: 6 }, { floor: 2 }]), guess))).toEqual([true, true])
  })

  it('ends its test with lift 3 empty on your floor, there after 2 seconds', () => {
    const moved = lift.moveLift(START[2]!, 4)
    expect(moved).toEqual({ floor: 4, riders: [5, 8] })
    const empty = lift.pressFloor(lift.pressFloor(moved, 5), 8)
    expect(empty).toEqual({ floor: 4, riders: [] })
    const assignment = ask([START[0]!, START[1]!, empty])
    expect(assignment.answers[2]).toEqual({ seconds: 2, stops: [], floors: 0 })
    expect(lift.tellAnswer(assignment)).toEqual({ key: 'closest', near: 2, soon: 2 })
    // With the two still inside it is on your floor and goes away first.
    expect(ask([START[0]!, START[1]!, moved]).answers[2]).toMatchObject({ stops: [5, 8], floors: 0, seconds: 43 })
  })

  it('has 1,024 ways to give five calls to four lifts', () => {
    expect(4 ** 5).toBe(1024)
  })
})

describe('figure 6: say your floor first', () => {
  const day = (when: 'morning' | 'lunch') => {
    const people = lift.crowd({ top: 10, when, perMinute: 24, minutes: 1, seed: 122 })
    return (['collective', 'grouped'] as const).map((rule) => simulate({ top: 10 }, lifts(3), rule, people)) as [lift.Run, lift.Run]
  }
  const [buttons, floors] = day('morning')
  const lunch = day('lunch')
  const waitingBelow = (run: lift.Run, time: number) =>
    lift.look(run, time).people.filter(({ stage }, i) => stage === 'waiting' && run.people[i]!.from === 0).length
  /** What each lift has pressed as it leaves the ground. */
  const leaving = (run: lift.Run) =>
    run.events.flatMap((event) => {
      if (event.kind !== 'shut' || event.floor !== 0) return []
      const { riders, pressed } = lift.look(run, event.at).lifts[event.lift]!
      return [{ aboard: riders.length, floors: pressed }]
    })

  it('has these sums, and the ride is what is left of the trip when both are rounded', () => {
    const sums = ({ stops, averageWait, averageJourney }: lift.Run) => [stops, averageWait.toFixed(1), averageJourney.toFixed(1)]
    expect([buttons, floors, ...lunch].map(sums)).toEqual([
      [25, '29.4', '74.8'], [23, '33.4', '62.6'], [24, '40.0', '73.7'], [24, '37.4', '66.6'],
    ])
    const bars = ({ averageWait, averageJourney }: lift.Run) => {
      const [wait, whole] = [Math.round(averageWait), Math.round(averageJourney)]
      return [wait, whole - wait, whole]
    }
    expect([buttons, floors, ...lunch].map(bars)).toEqual([[29, 46, 75], [33, 30, 63], [40, 34, 74], [37, 30, 67]])
  })

  it('makes the trip 12 seconds shorter after a wait 4 seconds longer, and 7 shorter at lunch, where the wait falls too', () => {
    const gain = ([a, b]: [lift.Run, lift.Run]) => [
      Math.round(b.averageWait - a.averageWait), Math.round(b.averageJourney - a.averageJourney),
    ]
    expect([gain([buttons, floors]), gain(lunch)]).toEqual([[4, -12], [-3, -7]])
  })

  it('has 9 of 24 wait longer and get there sooner, and 6 get there later; at lunch 3 and 7', () => {
    expect(lift.compare(buttons, floors)).toEqual({ waitLonger: 17, waitLess: 5, homeSooner: 14, homeLater: 6, both: 9 })
    expect(lift.compare(...lunch)).toEqual({ waitLonger: 9, waitLess: 14, homeSooner: 16, homeLater: 7, both: 3 })
  })

  it('starts with 15 of the 17 who begin on the ground waiting there at 60 seconds, and no lift there', () => {
    expect(buttons.people).toHaveLength(24)
    expect(buttons.people.filter(({ from }) => from === 0)).toHaveLength(17)
    expect(waitingBelow(buttons, 60)).toBe(15)
    expect(lift.look(buttons, 60).lifts.every(({ floor }) => floor > 0)).toBe(true)
  })

  it('sends eight people off with seven floors to visit, and never more than three once they have said them', () => {
    expect(leaving(buttons)).toContainEqual({ aboard: 8, floors: [1, 2, 3, 6, 8, 9, 10] })
    expect(Math.max(...leaving(floors).map(({ floors }) => floors.length))).toBe(3)
    expect(Math.max(...leaving(lunch[1]).map(({ floors }) => floors.length))).toBe(3)
  })

  it('has a shorter queue on the ground at lunch', () => {
    const longest = (run: lift.Run) => Math.max(...range(0, 190).map((time) => waitingBelow(run, time)))
    expect([buttons, floors, ...lunch].map(longest)).toEqual([15, 14, 10, 10])
  })

  it('is over within its axis of 190 seconds, and not within one of 180', () => {
    expect([buttons, floors, ...lunch].map(({ end }) => end)).toEqual([178, 145, 190, 167])
    expect([buttons, floors, ...lunch].map(lift.lastOut)).toEqual([173, 140, 185, 162])
  })

  it('gives each state its words', () => {
    expect([lift.tellQueue('morning', 'collective'), lift.tellQueue('lunch', 'grouped')]).toEqual(['morning-buttons', 'lunch-floors'])
  })

  it('has Next stop every ten seconds and at the end, and says who is where', () => {
    expect(lift.stepsTo(buttons.end, 10)).toEqual([...range(0, 170, 10), 178])
    expect(lift.stepsTo(lunch[0].end, 10)).toEqual(range(0, 190, 10))
    expect([60, 70, 80].map((time) => lift.peopleAt(buttons, time))).toEqual([
      { waiting: 18, inside: 3 }, { waiting: 2, inside: 16 }, { waiting: 2, inside: 15 },
    ])
    for (const run of [buttons, floors, ...lunch]) {
      for (const time of lift.stepsTo(run.end, 10)) {
        const { waiting, inside } = lift.peopleAt(run, time)
        const out = run.people.filter(({ steppedOut }) => steppedOut <= time).length
        const come = run.people.filter(({ at }) => at <= time).length
        expect(waiting + inside + out, String(time)).toBe(come)
      }
    }
  })
})

describe('figure 7: run the building', () => {
  type Park = null | 0 | 5
  const PEOPLE = range(2, 16, 2)
  const TIMES = ['morning', 'lunch', 'evening'] as const
  const run = (perMinute: number, count = 3, park: Park = null, when: lift.TimeOfDay = 'morning', rule: lift.Rule = 'collective', minutes = 20) =>
    simulate({ top: 10, park }, lifts(count), rule, lift.crowd({ top: 10, when, perMinute, minutes, seed: 194 }))
  const wait = (...of: Parameters<typeof run>) => Math.round(run(...of).averageWait)
  const curve = (...rest: [count?: number, park?: Park, when?: lift.TimeOfDay, rule?: lift.Rule]) =>
    PEOPLE.map((perMinute) => wait(perMinute, ...rest))
  /** Every setting the reader can choose: 72 curves of eight crowds, and four runs in a row differ in the lifts alone. */
  const GRID = TIMES.flatMap((when) =>
    (['collective', 'grouped'] as const).flatMap((rule) =>
      ([null, 0, 5] as const).flatMap((park) =>
        PEOPLE.flatMap((perMinute) =>
          range(1, 4).map((count) => ({ of: [perMinute, count, park, when, rule] as const, run: run(perMinute, count, park, when, rule) })),
        ),
      ),
    ),
  )

  it('keeps the wait low and then lets it jump', () => {
    expect(curve()).toEqual([12, 11, 12, 16, 22, 41, 108, 165])
  })

  it('has these other curves', () => {
    expect(curve(2)).toEqual([14, 20, 27, 43, 145, 285, 397, 462])
    expect(curve(4)).toEqual([11, 11, 10, 12, 12, 14, 19, 37])
    expect(curve(3, null, 'morning', 'grouped')).toEqual([11, 14, 13, 20, 24, 27, 42, 77])
    expect(curve(3, 0)).toEqual([4, 7, 11, 15, 23, 35, 85, 163])
    expect(curve(3, null, 'lunch')).toEqual([9, 12, 13, 20, 29, 27, 41, 42])
    expect(curve(3, null, 'evening')).toEqual([15, 15, 20, 25, 27, 29, 39, 57])
  })

  it('is saved by a fourth lift when it is full, and by sending idle lifts down when it is quiet', () => {
    expect([wait(14, 3), wait(14, 4)]).toEqual([108, 19])
    expect([wait(2, 3), wait(2, 3, 0)]).toEqual([12, 4])
  })

  it('has the middle of the building as the better place to wait on a quiet evening, and not on a busy one', () => {
    expect(([null, 0, 5] as const).map((park) => wait(2, 3, park, 'evening'))).toEqual([15, 15, 11])
    expect(([null, 0, 5] as const).map((park) => wait(16, 3, park, 'evening'))).toEqual([57, 57, 74])
  })

  it('has 576 settings, the longest wait among them 53 min 5 s and the longest average 25 min 10 s', () => {
    expect(GRID).toHaveLength(576)
    expect(print(Math.max(...GRID.map(({ run }) => run.longestWait)))).toBe('53 min 5 s')
    expect(print(Math.max(...GRID.map(({ run }) => run.averageWait)))).toBe('25 min 10 s')
  })

  it('never prints a longer average for one more lift', () => {
    let pairs = 0
    GRID.forEach(({ of, run }, i) => {
      if (of[1] === 4) return
      pairs++
      expect(Math.round(GRID[i + 1]!.run.averageWait), of.join()).toBeLessThanOrEqual(Math.round(run.averageWait))
    })
    expect(pairs).toBe(432)
  })

  it('tells how the lifts do in three ways', () => {
    const count = (key: string) => GRID.filter(({ run }) => lift.tellBuilding(run) === key).length
    expect(['keeps-up', 'slow', 'swamped'].map(count)).toEqual([282, 121, 173])
    expect([8, 10, 12, 14].map((perMinute) => lift.tellBuilding(run(perMinute)))).toEqual(['keeps-up', 'keeps-up', 'slow', 'swamped'])
    expect(lift.tellBuilding(run(14, 4))).toBe('keeps-up')
  })

  it('leaves more people waiting than the lifts hold when it is swamped, never fewer than nine', () => {
    const left = GRID.filter(({ run }) => lift.tellBuilding(run) === 'swamped').map(({ run }) => lift.waitingAt(run, 1200))
    expect(Math.min(...left)).toBe(9)
    expect([14, 16].map((perMinute) => lift.waitingAt(run(perMinute), 1200))).toEqual([40, 63])
  })

  it('has longer waits in a longer run in every setting that is swamped', () => {
    for (const { of, run: short } of GRID) {
      if (lift.tellBuilding(short) === 'swamped') expect(run(...of, 40).averageWait, of.join()).toBeGreaterThan(short.averageWait)
    }
  })

  it('says that nothing changed when the average prints the same', () => {
    expect([lift.sayChange(run(14), run(14, 4)), lift.sayChange(run(4), run(4, 4))]).toEqual(['changed', 'same'])
  })

  it('has 222 people in the longest queue on one floor', () => {
    let longest = 0
    for (const { run } of GRID) {
      for (const floor of range(0, 10)) {
        const here = run.people.filter(({ from }) => from === floor)
        for (const { at: now } of here) {
          if (now >= 1170) longest = Math.max(longest, here.filter(({ at, boarded }) => at <= now && now < boarded).length)
        }
      }
    }
    expect(longest).toBe(222)
  })

  it('has a caption for the start, for a new crowd and for a new setting', () => {
    expect(lift.sayBuilding(null, run(8), null)).toBe('start')
    expect([8, 12, 14].map((perMinute) => lift.sayBuilding('crowd', run(perMinute), run(perMinute, 4)))).toEqual(['keeps-up', 'slow', 'swamped'])
    expect(lift.sayBuilding('setting', run(14, 4), run(14))).toBe('changed')
    expect(lift.sayBuilding('setting', run(4, 4), run(4))).toBe('same')
  })

  it('counts the queues that it draws', () => {
    for (const { run } of GRID) {
      for (const time of [600, 1200]) {
        const queues = lift.queuesAt(run, lift.look(run, time))
        const doorway = lift.look(run, time).people.filter(({ stage, through }) => stage === 'entering' && !through).length
        expect(queues).toHaveLength(11)
        expect(queues.reduce((a, b) => a + b)).toBe(lift.waitingAt(run, time) + doorway)
      }
    }
    expect(lift.queuesAt(run(14), lift.look(run(14), 600))).toEqual([19, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0])
  })

  it('has Next stop at every minute, and says who is where at the eleventh', () => {
    expect(lift.stepsTo(1260, 60)).toEqual(range(0, 1260, 60))
    expect([660, 1260].map((time) => lift.peopleAt(run(8), time))).toEqual([{ waiting: 2, inside: 4 }, { waiting: 0, inside: 1 }])
  })

  it('has saying your floor make the wait longer at four a minute', () => {
    expect([wait(4), wait(4, 3, null, 'morning', 'grouped')]).toEqual([11, 14])
  })
})

it('has the still’s lift bring you to the fourth floor before its line ends at 49 seconds', () => {
  const run = simulate({ top: 4 }, [{ floor: 4, riders: [0] }], 'collective', [{ at: 0, from: 2, to: 4 }])
  expect(run.people[0]!.home).toBeLessThanOrEqual(49)
})
