import {
  boardPromised,
  canWalkIn,
  finishing,
  forecast,
  give,
  step,
  takeIn,
  type Around,
  type Call,
  type Car,
  type Rider,
} from './car'
import { FULL, PER_FLOOR } from './time'
import type { Going, Stretch } from './track'

export interface Building {
  /** The highest floor. The lowest is 0, the ground. */
  top: number
  /** Where a lift with nothing to do goes and waits. Without it, it stays where it is. */
  park?: number | null
}

export interface Start {
  floor: number
  /** Where the people already inside are going. The doors have just shut. */
  riders?: readonly number[]
  /** Which way it is going. If it is left out, it goes the first rider's way. */
  going?: Going
}

/**
 * 'first' and 'nearest' are the two bad rules, for one lift only: the oldest call first, and the closest one first.
 * The others move a lift by finishing one way before it turns, and differ in which lift answers: 'collective' sends
 * the one whose doors will be open soonest, 'closest' the one with the fewest floors to go, and under 'grouped'
 * people say their floor on the landing and are told a lift. With one lift, 'collective' and 'closest' are the same.
 */
export type Rule = 'first' | 'nearest' | 'collective' | 'closest' | 'grouped'

export interface Person {
  /** The whole second in which they come. */
  at: number
  from: number
  to: number
}

export interface Traveller extends Person {
  /** Their place in `people`. */
  id: number
  /** Was inside a lift when the clock started. */
  aboard: boolean
  /** The lift that took them. */
  lift: number
  /** When the doors were fully open where they got in and out, or the second in which they walked in. */
  boarded: number
  home: number
  /** The second that begins with them in the doorway, on the way in and on the way out. */
  steppedIn: number
  steppedOut: number
  wait: number
  journey: number
  /** How many floors they were carried away from where they were going. */
  astray: number
}

/** Why a lift went past somebody: it goes straight to the floor it has picked, it was going the other way, it was
 * full, or another lift had the call. */
export type PassReason = 'straight' | 'other-way' | 'full' | 'other-lift'

export type LiftEvent = { at: number } & (
  /** The button was dark and now it is lit, or somebody has said their floor and been told a lift. */
  | { kind: 'press'; person: number; floor: number; going: Going; lift: number; again: boolean }
  | { kind: 'leave'; lift: number; floor: number; going: Going }
  /** The lift decides at `at` not to stop. It is level with the floor PER_FLOOR seconds later, at `level`. */
  | { kind: 'pass'; lift: number; floor: number; going: Going; why: PassReason; level: number }
  /** Doors fully open. */
  | { kind: 'open'; lift: number; floor: number; going: Going; out: number[]; in: number[] }
  | { kind: 'walk-in'; lift: number; floor: number; person: number }
  | { kind: 'shut'; lift: number; floor: number }
)

/** A lit button, or under 'grouped' one person's promise. */
export interface Lamp {
  floor: number
  /** 0 when the landing has one button. */
  going: Going
  lift: number
  since: number
  until: number
}

export type RunProblem = 'bad-building' | 'bad-lift' | 'bad-person' | 'one-lift-rule'

export interface Facts {
  /** Means and maxima over everybody who came, without those who started inside a lift. 0 when nobody came. */
  averageWait: number
  longestWait: number
  averageJourney: number
  longestJourney: number
  /** How many times doors opened, over all lifts. */
  stops: number
  /** How many of them were carried away from their floor for part of the way. */
  astray: number
  /** The most people in one lift at once. */
  fullest: number
}

export interface Run extends Facts {
  /** Set when the input can't be run. Everything else is then empty. */
  problem: RunProblem | null
  building: Building
  rule: Rule
  /** The people passed in, in the same order, and after them the ones who started inside. */
  people: Traveller[]
  lifts: { floor: number; track: Stretch[]; stops: number }[]
  events: LiftEvent[]
  lamps: Lamp[]
  /** When the last lift came to rest. */
  end: number
}

interface Lit extends Call {
  lift: number
  lamp: Lamp
}

const isFloor = (floor: number, top: number) => Number.isInteger(floor) && floor >= 0 && floor <= top

function findProblem(building: Building, starts: readonly Start[], rule: Rule, people: readonly Person[]) {
  const { top, park = null } = building
  if (!Number.isInteger(top) || top < 1 || (park !== null && !isFloor(park, top))) return 'bad-building'
  const works = ({ floor, riders = [], going }: Start) =>
    isFloor(floor, top) && riders.length <= FULL && riders.every((to) => isFloor(to, top) && to !== floor) &&
    (going === undefined || Math.abs(going) <= 1)
  if (!starts.length || !starts.every(works)) return 'bad-lift'
  if (starts.length > 1 && (rule === 'first' || rule === 'nearest')) return 'one-lift-rule'
  const lives = ({ at, from, to }: Person) =>
    Number.isSafeInteger(at) && at >= 0 && isFloor(from, top) && isFloor(to, top) && from !== to
  return people.every(lives) ? null : 'bad-person'
}

/** Lifts as they stand when the clock starts, the doors just shut. */
export const makeCar = ({ floor, riders = [], going }: Start, firstRider: number): Car => ({
  floor,
  going: going || (Math.sign((riders[0] ?? floor) - floor) as Going),
  phase: 'shut',
  next: 0,
  opens: false,
  doorway: 0,
  riders: riders.map((to, i) => ({ person: firstRider + i, to, serial: firstRider + i })),
  calls: [],
  target: null,
})

/** The place of the lowest number, and the first of equals. */
export const lowest = (numbers: readonly number[]) => numbers.indexOf(Math.min(...numbers))

/** Runs lifts and people until everybody is home. Within a second people come first, then lift 0, lift 1 and so on. */
export function simulate(building: Building, starts: readonly Start[], rule: Rule, people: readonly Person[]): Run {
  const problem = findProblem(building, starts, rule, people)
  const events: LiftEvent[] = []
  const lamps: Lamp[] = []
  const travellers: Traveller[] = []
  const run: Run = {
    problem, building, rule, people: travellers, lifts: [], events, lamps, end: 0,
    averageWait: 0, longestWait: 0, averageJourney: 0, longestJourney: 0, stops: 0, astray: 0, fullest: 0,
  }
  if (problem) return run

  const queue = rule === 'first' || rule === 'nearest' ? rule : null
  const blank = { lift: 0, boarded: 0, home: 0, steppedIn: 0, steppedOut: 0, wait: 0, journey: 0, astray: 0 }
  people.forEach(({ at, from, to }, id) => travellers.push({ id, at, from, to, aboard: false, ...blank }))
  const cars = starts.map((start, lift) => {
    const car = makeCar(start, travellers.length)
    for (const { person: id, to } of car.riders) {
      travellers.push({ id, at: 0, from: start.floor, to, aboard: true, ...blank, lift, steppedIn: -1 })
    }
    run.lifts.push({ floor: start.floor, track: [], stops: 0 })
    return car
  })
  // Riders took the serials up to here, so whoever was inside has asked before anybody on a landing.
  let serial = travellers.length

  const waiting: Traveller[][] = Array.from({ length: building.top + 1 }, () => [])
  /** The lit buttons of the landings. Under 'grouped' there are none, and each lift keeps its own list. */
  let lit: Lit[] = []
  /** When and where each lift last left a floor or opened its doors. */
  const since = cars.map((car) => ({ time: 0, floor: car.floor }))

  /** Under 'grouped': `finishing` of each lift as it is. Nothing but a new promise can change it, because the lift
   * then does what the forecast said, so it is kept and not worked out again. */
  const promised = cars.map((car) => (rule === 'grouped' ? finishing(car, null, 0) : 0))

  const way = ({ from, to }: Person) => (queue ? 0 : Math.sign(to - from)) as Going

  function choose(call: Call, time: number, not: number | null): number {
    if (cars.length === 1) return 0
    if (rule === 'grouped') {
      const sums = cars.map((car) => finishing(car, call, time))
      const lift = lowest(sums.map((sum, i) => sum - promised[i]!))
      promised[lift] = sums[lift]!
      return lift
    }
    return lowest(
      cars.map((car, lift) => {
        if (lift === not) return Infinity
        return rule === 'closest' ? Math.abs(car.floor - call.floor) : forecast(car, call, time).opens
      }),
    )
  }

  const callOf = (person: Traveller): Call => ({
    floor: person.from,
    going: way(person),
    serial: serial++,
    to: rule === 'grouped' ? person.to : null,
    person: person.id,
  })

  function press(person: Traveller, time: number, again: boolean, told?: number) {
    const going = way(person)
    if (lit.some((call) => call.floor === person.from && call.going === going)) return
    const call = callOf(person)
    const lift = told ?? choose(call, time, null)
    events.push({ at: time, kind: 'press', person: person.id, floor: person.from, going, lift, again })
    light(call, lift, time)
  }

  function light(call: Call, lift: number, time: number) {
    const lamp: Lamp = { floor: call.floor, going: call.going, lift, since: time, until: Infinity }
    lamps.push(lamp)
    const now: Lit = Object.assign(call, { lift, lamp })
    if (rule !== 'grouped') lit.push(now)
    give(cars[lift]!, now, time)
  }

  function unlight(call: Lit, time: number) {
    call.lamp.until = time
    lit = lit.filter((each) => each !== call)
    const car = cars[call.lift]!
    car.calls = car.calls.filter((each) => each !== call)
  }

  function board(person: Traveller, lift: number, time: number, second: number) {
    Object.assign(person, { lift, boarded: time, steppedIn: second, wait: time - person.at })
    run.fullest = Math.max(run.fullest, cars[lift]!.riders.length)
  }

  const asRider = ({ id, to }: Traveller): Rider => ({ person: id, to, serial: serial++ })

  function walkIn(person: Traveller, lift: number, time: number) {
    board(person, lift, time, takeIn(cars[lift]!, asRider(person), way(person), time))
    events.push({ at: time, kind: 'walk-in', lift, floor: person.from, person: person.id })
  }

  function arrive(person: Traveller, time: number) {
    // Under 'grouped' only the lift they are told may take them, even if another stands open.
    const told = rule === 'grouped' ? choose(callOf(person), time, null) : undefined
    const lift = cars.findIndex(
      (car, i) => (told === undefined || told === i) && canWalkIn(car, person.from, way(person)),
    )
    if (lift >= 0) return walkIn(person, lift, time)
    if (told !== undefined) person.lift = told
    press(person, time, false, told)
    waiting[person.from]!.push(person)
  }

  let out: number[] = []
  const stretch = (lift: number, phase: Stretch['phase'], start: number, end: number, from: number, to = from) =>
    run.lifts[lift]!.track.push({ phase, start, end, from, to, going: cars[lift]!.going })

  const around = (lift: number): Around => ({
    queue,
    park: building.park ?? null,
    still: false,
    leave(car, time) {
      since[lift] = { time, floor: car.floor }
    },
    pass(car, time) {
      const tell = (going: Going, why: PassReason) =>
        events.push({ at: time, kind: 'pass', lift, floor: car.floor, going, why, level: time + PER_FLOOR })
      const why = (going: Going, answers: number): PassReason =>
        queue ? 'straight' : answers !== lift ? 'other-lift' : going !== car.going ? 'other-way' : 'full'
      if (rule === 'grouped') {
        const past = waiting[car.floor]!
        for (const going of [1, -1] as const) {
          const there = past.filter((person) => way(person) === going)
          const mine = there.some((person) => person.lift === lift)
          if (there.length) tell(going, why(going, mine ? lift : -1))
        }
        return
      }
      for (const call of lit.filter(({ floor }) => floor === car.floor)) {
        const reason = why(call.going, call.lift)
        tell(call.going, reason)
        if (reason !== 'full' || cars.length === 1) continue
        // The only time a call changes hands: its lift has gone past with no room.
        unlight(call, time)
        light(call, choose(call, time, lift), time)
      }
    },
    level(car, time) {
      const { time: start, floor: from } = since[lift]!
      stretch(lift, 'moving', start, time, from, car.floor)
      for (const { person, to } of car.riders) {
        // Whatever part of the ride did not bring them nearer took them away, and has to be ridden back.
        const nearer = Math.abs(to - from) - Math.abs(to - car.floor)
        travellers[person]!.astray += (Math.abs(car.floor - from) - nearer) / 2
      }
    },
    out(rider, time, second) {
      const person = travellers[rider.person]!
      Object.assign(person, { home: time, steppedOut: second, journey: time - person.at })
      out.push(rider.person)
      promised[lift]! -= time
    },
    enter(car, time) {
      since[lift] = { time, floor: car.floor }
      const here = waiting[car.floor]!
      const boarded: number[] = []
      const seen = (person: Traveller, second: number) => {
        board(person, lift, time, second)
        boarded.push(person.id)
      }
      if (rule === 'grouped') {
        boardPromised(car, time, (call, second) => {
          ;(call as Lit).lamp.until = time
          seen(travellers[call.person]!, second)
        })
      } else {
        for (const person of here) {
          if (canWalkIn(car, car.floor, way(person))) seen(person, takeIn(car, asRider(person), way(person), time))
        }
        // The lamp goes out even if there wasn't room for everybody. They press again when the doors have shut.
        lit.filter((call) => call.floor === car.floor && call.going === car.going).forEach((call) => unlight(call, time))
      }
      waiting[car.floor] = here.filter(({ id }) => !boarded.includes(id))
      run.lifts[lift]!.stops++
      events.push({ at: time, kind: 'open', lift, floor: car.floor, going: car.going, out, in: boarded })
      out = []
    },
    shut(car, time) {
      events.push({ at: time, kind: 'shut', lift, floor: car.floor })
      if (rule !== 'grouped') waiting[car.floor]!.forEach((person) => press(person, time, true))
    },
  })
  const arounds = cars.map((_, lift) => around(lift))

  const coming = travellers.filter(({ aboard }) => !aboard).sort((a, b) => a.at - b.at || a.id - b.id)
  let next = 0
  for (;;) {
    const time = Math.min(coming[next]?.at ?? Infinity, ...cars.map((car) => car.next))
    if (time === Infinity) break
    while (coming[next]?.at === time) arrive(coming[next++]!, time)
    cars.forEach((car, lift) => {
      while (car.next <= time) {
        const { phase, floor } = car
        step(car, arounds[lift]!)
        // Written down here because the rules don't know they are being drawn.
        if (car.phase === 'moving' && phase !== 'moving') {
          events.push({ at: time, kind: 'leave', lift, floor, going: car.going })
        } else if (car.phase === 'opening') {
          stretch(lift, 'opening', time, car.next, floor)
        } else if (phase === 'open') {
          stretch(lift, 'open', since[lift]!.time, time, floor)
          stretch(lift, 'closing', time, car.next, floor)
        }
        run.end = Math.max(run.end, time)
      }
    })
  }
  return Object.assign(run, facts(travellers.filter(({ aboard }) => !aboard)), {
    stops: run.lifts.reduce((sum, { stops }) => sum + stops, 0),
  })
}

function facts(people: readonly Traveller[]) {
  const mean = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0) / (numbers.length || 1)
  const waits = people.map(({ wait }) => wait)
  const journeys = people.map(({ journey }) => journey)
  return {
    averageWait: mean(waits),
    longestWait: Math.max(0, ...waits),
    averageJourney: mean(journeys),
    longestJourney: Math.max(0, ...journeys),
    astray: people.filter(({ astray }) => astray > 0).length,
  }
}
