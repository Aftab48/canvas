import { memo, useMemo, useRef, type ReactNode, type SVGAttributes } from 'react'
import { fmt } from '@/kit/format'
import { moveTo } from '@/kit/objects/ways'
import * as lift from '@/lib/lift'
import { Body, doorOf, frosted, frostedYellow, ink, leavesOf, legsOf, roofOf, yOf, type House } from './building'
import { usePaint, useRead, type Time } from './time'

/**
 * SVG attributes of one word, and `className`: the clock writes them without React, which would turn `strokeWidth` into
 * stroke-width. A name that is there at one time has to be there at every time.
 */
type Attributes = Record<string, string | number | undefined>

interface MovedProps extends Omit<SVGAttributes<SVGElement>, 'children'> {
  as: 'g' | 'path' | 'rect' | 'svg'
  time: Time
  /** What the element looks like at a time. React writes it into the page once, and the clock from then on. */
  at: (now: number) => Attributes
  children?: ReactNode
}

/** An element that a figure's clock moves. */
export function Moved({ as: Tag, time, at, ...props }: MovedProps) {
  const element = useRef<SVGElement>(null)
  usePaint(time, () => {
    for (const [name, value] of Object.entries(at(time.now))) {
      const attribute = name === 'className' ? 'class' : name
      if (value === undefined) element.current!.removeAttribute(attribute)
      // Most people stand still most of the time.
      else if (element.current!.getAttribute(attribute) !== String(value)) element.current!.setAttribute(attribute, String(value))
    }
  })
  return <Tag ref={element as never} {...props} {...at(time.now)} />
}

/** For something that is there only from one time to another, both of them included: a name, a mark. */
export const While = ({ time, from = -Infinity, until = Infinity, children }: { time: Time; from?: number; until?: number; children: ReactNode }) =>
  useRead(time, (now) => from <= now && now <= until) && children

/** Remembers the last answer, because many elements ask for the same moment. */
function once<T>(work: (now: number) => T) {
  let last: { now: number; value: T } | undefined
  return (now: number) => (last?.now === now ? last : (last = { now, value: work(now) })).value
}

/** The places of up to three people in a car, from its middle and in widths of it. A fuller one has eight in a row. */
const ROOMY = [-0.2, 0.2, 0]
/** Steps on the way through a doorway. Somebody who walks off takes one in so much of their own height. */
const STEPS = 3
const STEP = 0.5
/** How much of their height somebody rises with each step, and how much of it they walk in a second. */
const RISE = 0.05
const WALK = 0.8
/** Seconds that somebody takes to walk past the first doors to those of a lift further on, so as to be there when their turn comes. */
const LEAD = 3

/** Where each person of a run stands in their car, from its middle and in widths of it. */
export function seatsIn(run: lift.Run) {
  const seats = lift.seatsOf(run)
  const isRoomy = Math.max(...seats) < ROOMY.length
  return seats.map((seat) => (isRoomy ? ROOMY[seat]! : (seat - 3.5) / 8.4))
}

type Sight = (now: number) => ReturnType<typeof lift.look>

/** Where everybody is at a time: on a landing, on the way through a doorway, or in a lift. */
function placesOf(house: House, run: lift.Run, sight: Sight, stay = false, come = false) {
  const { car, gap, left, person: height, shafts, stand } = house
  const seats = seatsIn(run)
  const earlier = lift.outBefore(run)
  /** The place in the queue that each of them walks to. */
  const arrivals = come ? run.people.map(({ id, at }) => lift.queueOf(run, lift.look(run, at))[id] ?? 0) : []
  const first = doorOf(house) - stand
  /** Where somebody stands before they step into a lift, and after they have stepped out. */
  const doorstep = (which: number) => first + (come ? shafts[which]! - shafts[0]! : 0)
  const seatOf = (id: number) => seats[id]! * car.width + shafts[run.people[id]!.lift]!

  return once((now) => {
    const { lifts, people } = sight(now)
    const queue = lift.queueOf(run, sight(now))
    return people.map(({ stage, through }, id) => {
      const { at, boarded, from, lift: which, steppedIn, steppedOut, to } = run.people[id]!
      const isInside = stage === 'riding'
      const isOut = stage === 'leaving' || stage === 'home'
      /** Seconds since they were through the doors, for somebody who walks off. */
      const off = stage === 'home' && !stay ? now - steppedOut - 1 : 0
      /** Seconds until they get to the queue, for somebody who walks in. */
      const still = stage === 'away' && come ? at - now : 0
      const walk = off + still
      const place = isOut ? (stay ? earlier[id]! : 0) : (queue[id] ?? (still ? arrivals[id]! : 0))
      const standing = (isOut ? doorstep(which) : first) - place * gap - walk * WALK * height
      /** Along the landing to the doors, for somebody whose lift isn't the first. The one who is first through them is there as they open. */
      const setOff = Math.max(at, steppedIn - LEAD)
      const there = steppedIn === boarded ? steppedIn - 1 : steppedIn
      // Whoever comes too late for that goes straight in.
      const along = come && which > 0 && !isOut && there > setOff ? Math.min(Math.max(now - setOff, 0) / (there - setOff), 1) : 0
      const landing = standing + (doorstep(which) - standing) * along
      const x = landing + (seatOf(id) - landing) * through
      const y = isInside ? house.ground - lifts[which]!.floor * house.pitch : yOf(house, isOut ? to : from)
      const stride = isInside ? 0 : Math.abs(Math.sin((walk ? (walk * WALK) / STEP : (along + through) * STEPS) * Math.PI))
      return {
        isHidden: (stage === 'away' && !still) || (walk > 0 && x < left + height / 4),
        isOff: walk > 0,
        isAboard: through > 0.5,
        stride,
        transform: moveTo(x, y - stride * RISE * height),
      }
    })
  })
}

interface PeopleProps {
  house: House
  run: lift.Run
  time: Time
  sight: Sight
}

interface EachProps extends Pick<MovingProps, 'house' | 'run' | 'time' | 'inked' | 'without' | 'picked'> {
  places: ReturnType<typeof placesOf>
  /** The lift they take. */
  lift: number
}

/** Everybody who takes one lift, one by one. */
const Each = ({ house, run, time, places, lift: which, inked, without, picked }: EachProps) =>
  run.people.map(
    ({ id, lift: taken }) =>
      taken === which &&
      id !== without && (
        <Moved
          key={id}
          as="g"
          time={time}
          at={(now) => {
            const { isHidden, isOff, isAboard, transform } = places(now)[id]!
            return { transform, display: isHidden ? 'none' : undefined, className: isOff ? 'line-context' : picked && isAboard ? 'on-signal' : undefined }
          }}
        >
          <Body
            height={house.person}
            inked={id === inked}
            legs={<Moved as="path" time={time} at={(now) => ({ d: legsOf(house.person, places(now)[id]!.stride) })} />}
          />
        </Moved>
      ),
  )

/** A row of people that small has no legs. The first stands at `x`, and the rest `step` further along each. */
function rowOf(count: number, x: number, y: number, step: number, height: number) {
  const [half, head] = [fmt(0.19 * height), fmt(0.14 * height)]
  return Array.from({ length: count }, (_, i) => {
    const middle = x + i * step
    return (
      `M${fmt(middle - half)} ${fmt(y)}v${fmt(-0.52 * height)}a${half} ${half} 0 0 1 ${fmt(2 * half)} 0v${fmt(0.52 * height)}Z` +
      `M${fmt(middle - head)} ${fmt(y - 0.84 * height)}a${head} ${head} 0 1 0 ${fmt(2 * head)} 0a${head} ${head} 0 1 0 ${fmt(-2 * head)} 0`
    )
  }).join('')
}

/** A crowd that is too large to be drawn one by one: a path for each landing and each lift, drawn again when a count changes. */
function Crowd({ house, run, time, sight, room }: PeopleProps & { room: number }) {
  const { car, gap, ground, person: height, pitch, shafts, stand, top } = house
  const counts = useRead(time, (now) => {
    const { lifts, people } = sight(now)
    /** Whoever still has to walk in is on a landing. */
    const isInside = (id: number) => people[id]!.stage !== 'entering' || people[id]!.through > 0
    return [...lift.queuesAt(run, sight(now)), ...lifts.map(({ riders }) => riders.filter(isInside).length)].join()
  })
    .split(',')
    .map(Number)
  const first = doorOf(house) - stand
  return (
    <g className="line-detail">
      <path className="solid" d={counts.slice(0, top + 1).map((count, floor) => rowOf(Math.min(count, room), first, yOf(house, floor), -gap, height)).join('')} />
      {counts.slice(top + 1).map((count, i) => (
        <Moved key={i} as="g" time={time} at={(now) => ({ transform: moveTo(shafts[i], ground - sight(now).lifts[i]!.floor * pitch) })}>
          <path className="solid" d={rowOf(count, (-3.5 * car.width) / 8.4, 0, car.width / 8.4, height)} />
        </Moved>
      ))}
    </g>
  )
}

const WHEEL = 8
/** How far over a car its cable ends, at the yoke that the car hangs from. */
const YOKE = 5

/** The wheel on the roof that a lift hangs from. It turns as far as the cable runs over it, on the side of the cable. */
const Wheel = ({ time, x, y, turn }: { time: Time; x: number; y: number; turn: (now: number) => number }) => (
  <g transform={moveTo(x, y)}>
    <path className="line-context" d="M-12 12L-6 5M12 12L6 5" />
    <circle className="solid" r={WHEEL} />
    <Moved as="g" time={time} at={(now) => ({ transform: `rotate(${fmt(turn(now))})` })}>
      <path className="line-detail" d={`M${-WHEEL} 0H${WHEEL}M0 ${-WHEEL}V${WHEEL}`} />
    </Moved>
  </g>
)

export interface MovingProps {
  house: House
  run: lift.Run
  time: Time
  /** Who is filled with ink: the reader, or the one person that the figure is about. */
  inked?: number
  /** Whoever gets out stays on the landing. Otherwise they walk off to the left, in softer ink, and are gone at the wall. */
  stay?: boolean
  /**
   * People walk all of their way: in from the left, in softer ink, so as to be at their place in the queue in the second they
   * press, and along the landing between the queue and the doors of their own lift. Otherwise they are in the queue from
   * then on, and go from there to their lift in the second they step in.
   */
  come?: boolean
  /** Somebody whom the figure draws itself. */
  without?: number
  /** Draws a crowd by its numbers and not one by one, at most this many to a landing. */
  room?: number
  /** A wheel over each shaft, and a yoke on each car. */
  wheels?: boolean
  /** The second in which everything in this run stops, however far the clock goes. */
  until?: number
  /** The cars are yellow: the reader has picked this lift. */
  picked?: boolean
}

/** The lifts of a run and everybody in it: cars, cables, doors that let through who is inside, people who walk. */
export const Moving = memo(function Moving({ house, run, time, wheels, room, picked, until = Infinity, stay, come, ...people }: MovingProps) {
  const sight = useMemo(() => once((now) => lift.look(run, Math.min(now, until))), [run, until])
  const places = useMemo(() => (room === undefined ? placesOf(house, run, sight, stay, come) : null), [house, run, sight, stay, come, room])
  const { car, ground, pitch, shafts } = house
  const top = wheels ? roofOf(house) - 12 : roofOf(house)
  const footOf = (i: number, now: number) => ground - sight(now).lifts[i]!.floor * pitch
  const back = (i: number) => {
    const x = shafts[i]!
    return (
      <g key={`back ${i}`}>
        {wheels && <Wheel time={time} x={x + WHEEL} y={top} turn={(now) => ((ground - footOf(i, now)) / WHEEL / Math.PI) * 180} />}
        <Moved as="path" time={time} className="line-context" at={(now) => ({ d: `M${x} ${top}V${fmt(footOf(i, now) - car.height - (wheels ? YOKE : 0))}` })} />
        <Moved
          as="rect"
          time={time}
          className={picked ? 'live' : 'solid'}
          stroke="none"
          x={x - car.width / 2}
          width={car.width}
          height={car.height}
          at={(now) => ({ y: fmt(footOf(i, now) - car.height) })}
        />
      </g>
    )
  }
  const front = (i: number) => (
    <Moved key={`front ${i}`} as="g" time={time} at={(now) => ({ transform: moveTo(shafts[i], footOf(i, now)) })}>
      {[0, 1].map((side) => (
        <Moved key={side} as="rect" time={time} {...(picked ? frostedYellow : frosted)} at={(now) => ({ ...leavesOf(car, sight(now).lifts[i]!.doors)[side]! })} />
      ))}
      {wheels && <path className="line-detail" d={`M${-YOKE} ${-car.height}L0 ${-car.height - YOKE}L${YOKE} ${-car.height}`} />}
      <rect x={-car.width / 2} y={-car.height} width={car.width} height={car.height} />
    </Moved>
  )
  const shaftsOf = run.lifts.map((_, i) => i)
  if (!places) {
    return (
      <>
        {shaftsOf.map(back)}
        <Crowd house={house} run={run} time={time} sight={sight} room={room!} />
        {shaftsOf.map(front)}
      </>
    )
  }
  // One lift with its people after the other, because whoever goes to the third walks past the doors of the first two.
  return shaftsOf.map((i) => [
    back(i),
    <Each key={`people ${i}`} {...people} picked={picked} house={house} run={run} time={time} places={places} lift={i} />,
    front(i),
  ])
})

/** The floors pressed inside each lift: a square in its shaft at every one, half a floor up, which the car covers as it gets there. */
export const Pressed = memo(function Pressed({ house, run, time, until = Infinity }: Pick<MovingProps, 'house' | 'run' | 'time' | 'until'>) {
  const { ground, pitch, shafts } = house
  return run.lifts.map((_, i) => (
    <Moved
      key={i}
      as="path"
      time={time}
      className="dark"
      at={(now) => ({
        d: lift.look(run, Math.min(now, until)).lifts[i]!.pressed.map((floor) => `M${fmt(shafts[i]! - 2.5)} ${fmt(ground - (floor + 0.5) * pitch - 2.5)}h5v5h-5z`).join(''),
      })}
    />
  ))
})

/**
 * The lit buttons on the landings: a triangle that points the way somebody wants to go, or a dot where a landing has one
 * button for both. Dark buttons aren't drawn.
 */
export const Lamps = memo(function Lamps({ house, run, time, own }: { house: House; run: lift.Run; time: Time; own?: 1 | -1 }) {
  const lit = useRead(time, (now) => run.lamps.flatMap(({ since, until }, i) => (since <= now && now < until ? i : [])).join())
  const size = 0.19 * house.person
  // Halfway between the first in the queue and the wall of the shaft.
  const x = doorOf(house) - (house.stand - 0.19 * house.person) / 2
  if (!lit) return null
  return lit.split(',').map((i) => {
    const { floor, going } = run.lamps[Number(i)]!
    const way = own ?? going
    const shape = way ? (
      <path d={`M${fmt(-size)} ${fmt(0.75 * size * way)}H${fmt(size)}L0 ${fmt(-0.95 * size * way)}Z`} />
    ) : (
      <circle r={fmt(0.8 * size)} />
    )
    return (
      <g key={i} transform={moveTo(x, yOf(house, floor) - 0.62 * house.person)}>
        {/* The yellow is a plate of its own, under the outline. */}
        {own && <g className="live" stroke="none">{shape}</g>}
        <g style={own ? undefined : ink}>{shape}</g>
      </g>
    )
  })
})
