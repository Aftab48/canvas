/**
 * One lift and its rules. `step` takes a lift through one change. The simulation drives real lifts with it, and the
 * two forecasts at the end drive copies with nobody else arriving, so a forecast can never follow other rules than
 * the lift it speaks for.
 */
import { DOORS, FULL, PER_FLOOR, START_STOP } from './time'
import type { Going } from './track'

/** The two rules with one queue of floors, which nobody should use and which the others are compared with. */
export type Queue = 'first' | 'nearest'

export interface Call {
  floor: number
  /** 0 under the queue rules, whose landings have one button. */
  going: Going
  /** Goes up by one with each floor registered, on a landing or inside. */
  serial: number
  /** Where that person is going, when they say it on the landing. */
  to: number | null
  person: number
}

export interface Rider {
  person: number
  to: number
  serial: number
}

export interface Car {
  /** While it moves: the floor it decided about last. */
  floor: number
  going: Going
  phase: 'shut' | 'moving' | 'stopping' | 'opening' | 'open' | 'closing'
  /** When the phase ends. Infinity while it stands idle. */
  next: number
  /** Whether the doors open at the floor it is stopping at. */
  opens: boolean
  /** The first second in which the doorway is free. One person passes in a second. */
  doorway: number
  riders: Rider[]
  calls: Call[]
  /** Under a queue rule: the floor it goes straight to. */
  target: number | null
}

/** What surrounds a lift: the real building, or the empty one of a forecast. */
export interface Around {
  queue: Queue | null
  /** Where an idle lift waits, or null to stay where it is. */
  park: number | null
  /** Nobody else arrives, so the lift may be moved to its next stop at once. */
  still: boolean
  leave?(car: Car, time: number): void
  /** It goes past `car.floor`. */
  pass?(car: Car, time: number): void
  level?(car: Car, time: number): void
  out(rider: Rider, time: number, second: number): void
  /** The doors are fully open and those for this floor are out: lets people in, and settles the calls it answers. */
  enter(car: Car, time: number): void
  /** The doors have shut. */
  shut?(car: Car, time: number): void
}

export const isFull = (car: Car) => car.riders.length >= FULL
const sign = (difference: number) => Math.sign(difference) as Going

const isAhead = (car: Car, going: Going) =>
  car.riders.some(({ to }) => (to - car.floor) * going > 0) ||
  (!isFull(car) && car.calls.some(({ floor }) => (floor - car.floor) * going > 0))

/** Rules 1 and 2: the oldest floor asked for, or the nearest. A full lift looks at its riders' floors only. */
function pick(car: Car, queue: Queue): number | null {
  const wanted = [
    ...car.riders.map(({ to, serial }) => ({ floor: to, serial })),
    ...(isFull(car) ? [] : car.calls),
  ]
  if (!wanted.length) return null
  const far = (floor: number) => (queue === 'nearest' ? Math.abs(floor - car.floor) : 0)
  return wanted.reduce((a, b) => (far(b.floor) - far(a.floor) || b.serial - a.serial) < 0 ? b : a).floor
}

/** Rule 3: the next stop at or beyond this floor, the way it is going. The last call the other way is where it turns. */
function ahead(car: Car): number | null {
  const { floor: here, going } = car
  let near = Infinity
  let turn = -Infinity
  for (const { to } of car.riders) {
    const away = (to - here) * going
    if (away >= 0 && away < near) near = away
  }
  if (!isFull(car)) {
    for (const call of car.calls) {
      const away = (call.floor - here) * going
      if (away < 0) continue
      if (call.going === going) near = Math.min(near, away)
      else turn = Math.max(turn, away)
    }
  }
  const away = near < Infinity ? near : turn
  return away >= 0 ? here + away * going : null
}

/** With the doors shut, what now? */
function depart(car: Car, time: number, around: Around) {
  const { floor: here, going } = car
  const open = () => {
    car.phase = 'opening'
    car.next = time + DOORS.opening
  }
  const leave = (way: Going) => {
    around.leave?.(car, time)
    car.going = way
    car.phase = 'moving'
    car.next = time + PER_FLOOR
  }

  if (around.queue) {
    const goal = pick(car, around.queue)
    if (goal === here) return open()
    if (goal !== null) {
      car.target = goal
      return leave(sign(goal - here))
    }
  } else if (going && isAhead(car, going)) {
    return leave(going)
  } else if (going && !isFull(car) && car.calls.some(({ floor }) => floor === here)) {
    return open()
  } else if (going && isAhead(car, -going as Going)) {
    return leave(-going as Going)
  } else if (car.calls.length) {
    const { floor } = oldest(car.calls)
    return floor === here ? open() : leave(sign(floor - here))
  }

  if (around.park !== null && around.park !== here) return leave(sign(around.park - here))
  car.going = 0
  car.phase = 'shut'
  car.next = Infinity
}

const oldest = (calls: readonly Call[]) => calls.reduce((a, b) => (b.serial < a.serial ? b : a))

/** At the point where it has to decide about the next floor: stop there, or go past. */
function decide(car: Car, time: number, around: Around) {
  car.floor += car.going
  const { floor: here, going } = car
  const goal = around.queue ? (car.target ??= pick(car, around.queue)) : ahead(car)
  const parks = !car.riders.length && !car.calls.length && around.park !== null ? around.park : null
  const stop = goal ?? parks
  // Somebody called from behind while it ran to its parking floor, or another lift took the only call it had.
  const lost = stop === null || (stop - here) * going < 0

  if (lost || stop === here) {
    car.phase = 'stopping'
    car.next = time + START_STOP
    car.opens = !lost && goal !== null
    if (lost) car.target = null
  } else if (around.still) {
    const floors = Math.abs(stop - here)
    car.floor = stop
    car.phase = 'stopping'
    car.next = time + PER_FLOOR * floors + START_STOP
    car.opens = goal !== null
  } else {
    car.next = time + PER_FLOOR
    around.pass?.(car, time)
  }
}

/** Which way a lift will go once its doors have shut. Only people going that way may get in. */
function turn(car: Car): Going {
  const { going } = car
  if (!going) {
    const here = car.calls.filter(({ floor }) => floor === car.floor)
    return here.length ? oldest(here).going : 0
  }
  const goes = (way: Going) =>
    isAhead(car, way) || car.calls.some((call) => call.floor === car.floor && call.going === way)
  return goes(going) ? going : goes(-going as Going) ? (-going as Going) : 0
}

/** Takes the lift through the change that is due at `car.next`. */
export function step(car: Car, around: Around) {
  const time = car.next
  switch (car.phase) {
    case 'shut':
      return depart(car, time, around)
    case 'moving':
      return decide(car, time, around)
    case 'stopping':
      around.level?.(car, time)
      if (!car.opens) return depart(car, time, around)
      car.phase = 'opening'
      car.next = time + DOORS.opening
      return
    case 'opening': {
      const out = car.riders.filter(({ to }) => to === car.floor)
      if (out.length) car.riders = car.riders.filter(({ to }) => to !== car.floor)
      out.forEach((rider, i) => around.out(rider, time, time + i))
      car.target = null
      car.going = around.queue ? 0 : turn(car)
      car.phase = 'open'
      car.doorway = time + out.length
      around.enter(car, time)
      car.next = Math.max(time + DOORS.open, car.doorway)
      return
    }
    case 'open':
      car.phase = 'closing'
      car.next = time + DOORS.closing
      return
    case 'closing':
      around.shut?.(car, time)
      return depart(car, time, around)
  }
}

/** Gives the lift a call to answer. An idle one starts in the same second. */
export function give(car: Car, call: Call, time: number) {
  car.calls.push(call)
  if (car.next === Infinity) car.next = time
}

/** Somebody who comes to open doors walks in, if the lift has room and isn't going the other way. */
export const canWalkIn = (car: Car, floor: number, going: Going) =>
  car.phase === 'open' && car.floor === floor && !isFull(car) && (!going || !car.going || car.going === going)

/** Takes somebody in and returns the second in which they pass the doorway, which holds the doors open for them. */
export function takeIn(car: Car, rider: Rider, going: Going, time: number): number {
  const second = Math.max(time, car.doorway)
  car.doorway = second + 1
  car.next = Math.max(car.next, car.doorway)
  car.riders.push(rider)
  car.going ||= going
  return second
}

const copy = (car: Car): Car => ({ ...car, riders: car.riders.slice(), calls: car.calls.slice() })

export interface Forecast {
  /** When the doors will be fully open for this call. */
  opens: number
  /** The floors where it opens its doors before that, in order. */
  stops: number[]
}

/**
 * Rule 4: when would this lift answer, if nobody else came? A call in the copy is one person who says no floor, so
 * each adds a stop and no more.
 */
export function forecast(car: Car, call: Call, time: number): Forecast {
  const ghost = copy(car)
  const stops: number[] = []
  let opens: number | null = null
  give(ghost, call, time)
  const around: Around = {
    queue: null,
    park: null,
    still: true,
    out: () => {},
    enter(lift, now) {
      const answered = lift.calls.filter(({ floor, going }) => floor === lift.floor && going === lift.going)
      if (answered.includes(call)) opens = now
      else stops.push(lift.floor)
      lift.calls = lift.calls.filter((each) => !answered.includes(each))
      lift.doorway += answered.length
    },
  }
  while (opens === null) step(ghost, around)
  return { opens, stops }
}

/** Rule 5: the finishing times of everybody this lift carries or has been promised, added up, if nobody else came. */
export function finishing(car: Car, more: Call | null, time: number): number {
  const ghost = copy(car)
  let sum = 0
  if (more) {
    if (canWalkIn(ghost, more.floor, more.going)) takeIn(ghost, { ...more, to: more.to! }, more.going, time)
    else give(ghost, more, time)
  }
  const around: Around = {
    queue: null,
    park: null,
    still: true,
    out: (_, now) => {
      sum += now
    },
    enter: (lift, now) => boardPromised(lift, now),
  }
  while (ghost.riders.length || ghost.calls.length) step(ghost, around)
  return sum
}

/** Under rule 5: those promised this lift get in, in the order they came, and the rest go on waiting for it. */
export function boardPromised(car: Car, time: number, seen?: (call: Call, second: number) => void) {
  car.calls = car.calls.filter((call) => {
    if (!canWalkIn(car, call.floor, call.going)) return true
    const second = takeIn(car, { person: call.person, to: call.to!, serial: call.serial }, call.going, time)
    seen?.(call, second)
    return false
  })
}
