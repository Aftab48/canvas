import { describe, expect, it } from 'vitest'
import * as lift from '@/lib/lift'
import { createRandom } from '@/lib/random'

const RULES: lift.Rule[] = ['first', 'nearest', 'collective', 'closest', 'grouped']
const TIMES: lift.TimeOfDay[] = ['morning', 'lunch', 'evening']

/** Lifts with people inside, all going one way, as `simulate` allows them to be put. */
function randomLifts(random: ReturnType<typeof createRandom>, count: number, top: number): lift.Start[] {
  return Array.from({ length: count }, () => {
    const floor = random.int(0, top)
    const up = floor === 0 || (floor < top && random.int(0, 1) === 1)
    const riders = Array.from({ length: random.pick([0, 1, 2, 3, 8]) }, () =>
      up ? random.int(floor + 1, top) : random.int(0, floor - 1),
    )
    return { floor, riders }
  })
}

/** Days of every kind, each with the lifts and people it was run with. */
const days = Array.from({ length: 300 }, (_, seed) => {
  const random = createRandom(seed)
  const rule = RULES[seed % RULES.length]!
  const top = random.int(2, 12)
  const count = rule === 'first' || rule === 'nearest' ? 1 : random.int(1, 4)
  const lifts = randomLifts(random, count, top)
  const park = random.pick([null, 0, top])
  const people = lift.crowd({ top, when: random.pick(TIMES), perMinute: random.int(1, 6 * count), minutes: 8, seed })
  return { seed, rule, top, lifts, people, run: lift.simulate({ top, park }, lifts, rule, people) }
})

describe('every day', () => {
  it('brings everybody home, and never has more than eight aboard', () => {
    for (const { run, people, lifts } of days) {
      expect(run.problem).toBeNull()
      expect(run.people).toHaveLength(people.length + lifts.flatMap(({ riders }) => riders ?? []).length)
      for (const person of run.people) {
        const { at, boarded, home, steppedIn, steppedOut, aboard } = person
        expect(boarded).toBeGreaterThanOrEqual(at)
        expect(home).toBeGreaterThan(boarded)
        expect(steppedOut).toBeGreaterThanOrEqual(home)
        if (!aboard) expect(steppedIn).toBeGreaterThanOrEqual(boarded)
        expect(person.wait + (home - boarded)).toBe(person.journey)
      }
      expect(run.fullest).toBeLessThanOrEqual(lift.FULL)
      expect(run.lamps.every(({ since, until }) => until >= since && until < Infinity)).toBe(true)
    }
  })

  it('carries nobody the wrong way unless the rule is one of the two bad ones', () => {
    const wrong = (bad: boolean) =>
      days.filter(({ rule }) => (rule === 'first' || rule === 'nearest') === bad).reduce((n, { run }) => n + run.astray, 0)
    expect(wrong(false)).toBe(0)
    expect(wrong(true)).toBeGreaterThan(100)
  })

  it('passes a call only for the reason it gives', () => {
    const seen = new Set<string>()
    for (const { run } of days) {
      for (const event of run.events) {
        if (event.kind !== 'pass') continue
        seen.add(event.why)
        const now = lift.look(run, event.at).lifts[event.lift]!
        if (event.why === 'full') expect(now.riders).toHaveLength(lift.FULL)
        if (event.why === 'other-way') expect(event.going).not.toBe(now.going)
        // It is level with the floor when the event says so.
        expect(lift.look(run, event.level).lifts[event.lift]!.floor).toBeCloseTo(event.floor, 9)
      }
    }
    expect([...seen].sort()).toEqual(['full', 'other-lift', 'other-way', 'straight'])
  })

  it('gives the same answer twice, and leaves what it was given alone', () => {
    for (const { run, rule, lifts, people } of days.slice(0, 25)) {
      const before = JSON.stringify([lifts, people])
      expect(lift.simulate(run.building, lifts, rule, people)).toEqual(run)
      expect(JSON.stringify([lifts, people])).toBe(before)
    }
  })

  it('moves without a jump, with its doors shut, and one at a time through them', () => {
    const STEP = 0.125
    let faults = 0
    let looks = 0
    for (const { run } of days.slice(0, 40)) {
      let last = lift.look(run, 0)
      for (let time = STEP; time <= Math.min(run.end + 1, 400); time += STEP) {
        const now = lift.look(run, time)
        now.lifts.forEach((place, i) => {
          const before = last.lifts[i]!
          looks++
          if (Math.abs(place.floor - before.floor) > STEP / lift.PER_FLOOR + 1e-9) faults++
          if (Math.abs(place.doors - before.doors) > STEP / lift.DOORS.opening + 1e-9) faults++
          if (place.doors > 0 && !Number.isInteger(place.floor)) faults++
        })
        for (let i = 0; i < run.lifts.length; i++) {
          const crossing = now.people.filter(
            ({ through }, id) => run.people[id]!.lift === i && through > 0 && through < 1,
          ).length
          if (crossing > 1 || (crossing && now.lifts[i]!.doors < 1)) faults++
        }
        last = now
      }
    }
    expect(faults).toBe(0)
    expect(looks).toBeGreaterThan(100_000)
  })

  it('ends with everybody home and every lamp out', () => {
    for (const { run } of days) {
      const { people, lifts, lamps } = lift.look(run, run.end)
      expect(people.every(({ stage }) => stage === 'home')).toBe(true)
      expect(lifts.every(({ phase, riders }) => phase === 'idle' && !riders.length)).toBe(true)
      expect(lamps).toEqual([])
    }
  })
})

describe('the forecast', () => {
  it('is what then happens', () => {
    const random = createRandom(5)
    for (let i = 0; i < 400; i++) {
      const lifts = randomLifts(random, random.int(1, 4), 9)
      const from = random.int(0, 9)
      const going = from === 0 ? 1 : from === 9 ? -1 : random.pick([1, -1] as const)
      const { answers, soonest, closest } = lift.assign(lifts, from, going)
      const person = { at: 0, from, to: going > 0 ? 9 : 0 }
      const all = lift.simulate({ top: 9 }, lifts, 'collective', [person])
      expect(all.people[0]).toMatchObject({ lift: soonest, wait: answers[soonest]!.seconds })
      answers.forEach(({ seconds, stops }, i) => {
        const run = lift.simulate({ top: 9 }, [lifts[i]!], 'collective', [person])
        expect(run.people[0]!.wait).toBe(seconds)
        const opened = run.events.flatMap((event) =>
          event.kind === 'open' && event.at < run.people[0]!.boarded ? [event.floor] : [],
        )
        expect(opened).toEqual(stops)
      })
      const near = lift.simulate({ top: 9 }, lifts, 'closest', [person]).people[0]!.wait
      expect(near).toBeGreaterThanOrEqual(answers[soonest]!.seconds)
      expect(near).toBeLessThanOrEqual(answers[closest]!.seconds)
    }
  })
})

describe('the cases the research left open', () => {
  const simulate = (lifts: lift.Start[], rule: lift.Rule, people: lift.Person[], park?: number) =>
    lift.simulate({ top: 8, park }, lifts, rule, people)
  const p = (at: number, from: number, to: number) => ({ at, from, to })

  it('opens again for somebody who presses while the doors shut and nothing is ahead', () => {
    // Out at 13, the doors begin to close at 16 and are shut at 19. A person at 17 is left outside and pressed.
    const run = simulate([{ floor: 0, riders: [4] }], 'collective', [p(17, 4, 0)])
    expect(run.people[0]).toMatchObject({ boarded: 21, wait: 4 })
  })

  it('holds the doors a second for each person who walks in at the last moment', () => {
    const run = simulate([{ floor: 0 }], 'collective', [p(0, 0, 5), p(5, 0, 5), p(5, 0, 5)])
    expect(run.people.map(({ steppedIn }) => steppedIn)).toEqual([2, 5, 6])
    // Two people after the doors were due to close: shut at 7 + 3, and 15 seconds later open on 5.
    expect(run.people[0]!.home).toBe(25)
  })

  it('stops without opening when another lift has taken its only call', () => {
    // Lift 0 is the closest and has the call. While it comes back from 7, lift 1 opens on 4 for its last rider at
    // 22 with nowhere to go, and the caller gets in. Lift 0 finds that out at 23, when it decides about 5.
    const lifts: lift.Start[] = [{ floor: 3, riders: [7] }, { floor: 7, riders: [6, 4] }]
    const run = simulate(lifts, 'closest', [p(0, 4, 0)])
    expect(run.people[0]).toMatchObject({ lift: 1, boarded: 22 })
    expect(run.lamps).toEqual([{ floor: 4, going: -1, lift: 0, since: 0, until: 22 }])
    expect(run.lifts[0]!.stops).toBe(1)
    expect(run.lifts[0]!.track.at(-1)).toMatchObject({ phase: 'moving', from: 7, to: 5, end: 26 })
  })

  it('goes and waits on its parking floor with the doors shut, and turns back for a call behind it', () => {
    const parked = simulate([{ floor: 5 }], 'collective', [], 0)
    expect(parked.lifts[0]).toMatchObject({ stops: 0, track: [{ phase: 'moving', from: 5, to: 0, start: 0, end: 13 }] })
    // It decides about 4, 3 and 2 at 2, 4 and 6. At 5 somebody calls from 7, so it stands still on 2 at 9.
    const back = simulate([{ floor: 5 }], 'collective', [p(5, 7, 0)], 0)
    expect(back.lifts[0]!.track.slice(0, 2)).toMatchObject([{ from: 5, to: 2, end: 9 }, { from: 2, to: 7, end: 22 }])
    expect(back.people[0]!.boarded).toBe(24)
  })

  it('gives a call to another lift when the first goes past with no room', () => {
    // When the person on 3 calls, nobody knows yet that eight will get in at the ground.
    const lifts: lift.Start[] = [{ floor: 0 }, { floor: 8, riders: [6] }]
    const people = [...Array.from({ length: 8 }, () => p(0, 0, 7)), p(0, 3, 7)]
    const run = simulate(lifts, 'collective', people)
    expect(run.events.filter(({ kind }) => kind === 'pass')).toContainEqual(expect.objectContaining({ why: 'full' }))
    expect(run.people[8]).toMatchObject({ lift: 1, boarded: 30 })
    expect(run.lamps.filter(({ floor }) => floor === 3).map((lamp) => lamp.lift)).toEqual([0, 1])
  })

  it('answers bad input with a problem and an empty run', () => {
    const problem = (top: number, lifts: lift.Start[], rule: lift.Rule, people: lift.Person[], park?: number) => {
      const run = lift.simulate({ top, park }, lifts, rule, people)
      if (run.problem) expect(run).toMatchObject({ people: [], lifts: [], events: [], end: 0 })
      return run.problem
    }
    expect(problem(0, [{ floor: 0 }], 'collective', [])).toBe('bad-building')
    expect(problem(8, [{ floor: 0 }], 'collective', [], 9)).toBe('bad-building')
    expect(problem(8, [], 'collective', [])).toBe('bad-lift')
    expect(problem(8, [{ floor: 3, riders: [3] }], 'collective', [])).toBe('bad-lift')
    expect(problem(8, [{ floor: 0, riders: Array(9).fill(1) }], 'collective', [])).toBe('bad-lift')
    expect(problem(8, [{ floor: 0 }, { floor: 0 }], 'nearest', [])).toBe('one-lift-rule')
    expect(problem(8, [{ floor: 0 }], 'collective', [p(0, 3, 3)])).toBe('bad-person')
    expect(problem(8, [{ floor: 0 }], 'collective', [p(0.5, 3, 4)])).toBe('bad-person')
    expect(problem(8, [{ floor: 0 }], 'collective', [])).toBeNull()
  })
})

describe('the motion', () => {
  it('agrees with the seconds at both ends and at every floor it passes', () => {
    for (let floors = 1; floors <= 12; floors++) {
      const seconds = lift.runSeconds(floors)
      expect(lift.travelled(floors, seconds, 0)).toBe(0)
      expect(lift.travelled(floors, seconds, seconds)).toBeCloseTo(floors, 12)
      for (let passed = 1; passed < floors; passed++) {
        expect(lift.travelled(floors, seconds, 2 + 2 * passed)).toBeCloseTo(passed, 12)
      }
    }
  })
})

describe('the crowd', () => {
  const day = { top: 10, when: 'morning', perMinute: 10, minutes: 20, seed: 3 } as const

  it('has as many people as it says, in order, and grows without being dealt again', () => {
    const people = lift.crowd(day)
    expect(people).toHaveLength(200)
    expect(people.every(({ at }, i) => at < 1200 && at >= (people[i - 1]?.at ?? 0))).toBe(true)
    const bigger = lift.crowd({ ...day, perMinute: 12 }).map((person) => JSON.stringify(person))
    for (const person of people) expect(bigger).toContain(JSON.stringify(person))
    expect(lift.crowd({ ...day, seed: 4 })).not.toEqual(people)
  })

  it('keeps to its mix', () => {
    for (const when of TIMES) {
      const people = lift.crowd({ ...day, when, perMinute: 500 })
      const share = (test: (person: lift.Person) => boolean) => (100 * people.filter(test).length) / people.length
      const { up, down, between } = lift.MIX[when]
      expect(up + down + between).toBe(100)
      expect(Math.abs(share(({ from }) => from === 0) - up)).toBeLessThan(1.5)
      expect(Math.abs(share(({ to }) => to === 0) - down)).toBeLessThan(1.5)
      expect(people.every(({ from, to }) => from !== to)).toBe(true)
      expect(new Set(people.map(({ to }) => to)).size).toBe(11)
    }
  })

  it('works in a house of one upper floor', () => {
    const people = lift.crowd({ ...day, top: 1 })
    expect(lift.simulate({ top: 1 }, [{ floor: 0 }], 'collective', people).problem).toBeNull()
  })
})

describe('one trip', () => {
  it('takes as long as the simulation says, whatever the stops', () => {
    for (let mask = 0; mask < 512; mask++) {
      const stops = Array.from({ length: 9 }, (_, i) => i + 1).filter((floor) => mask & (1 << (floor - 1)))
      if (stops.length > 7) continue
      const run = lift.simulate({ top: 10 }, [{ floor: 0, riders: [...stops, 10] }], 'collective', [])
      expect(lift.trip(0, 10, stops).seconds).toBe(Math.max(...run.people.map(({ home }) => home)))
    }
  })

  it('is never slower in a faster lift, and its track joins up', () => {
    for (const stops of [[], [5], [2, 4, 6, 8], [1, 2, 3, 4, 5, 6, 7, 8, 9]]) {
      let last = Infinity
      for (let speed = 0.5; speed <= 6; speed += 0.25) {
        const { seconds, track, direct, lost } = lift.trip(10, 0, stops, speed)
        expect(seconds).toBeLessThanOrEqual(last)
        expect(seconds).toBe(direct + lost)
        last = seconds
        track.forEach((stretch, i) => {
          expect(stretch.start).toBe(track[i - 1]?.end ?? 0)
          if (stretch.phase !== 'moving') return
          expect(lift.placeAt(track, 10, stretch.start + 1e-9).floor).toBeCloseTo(stretch.from, 6)
          expect(lift.placeAt(track, 10, stretch.end - 1e-9).floor).toBeCloseTo(stretch.to, 6)
          const { delay, ramp } = stretch.shape!
          expect(delay + 2 * ramp).toBeLessThanOrEqual(stretch.end - stretch.start + 1e-9)
        })
      }
    }
  })
})
