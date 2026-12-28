'use client'

import { useReducer } from 'react'
import { Callout } from '@/kit/Callout'
import { Figure } from '@/kit/Figure'
import { duration } from '@/kit/format'
import type { Point } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Hatch } from '@/kit/Hatch'
import { Label } from '@/kit/Label'
import { Cross, Disc } from '@/kit/Mark'
import { breakStrokes } from '@/kit/objects/breakStrokes'
import { Readout } from '@/kit/Readout'
import { Route } from '@/kit/Route'
import { Stage } from '@/kit/Stage'
import { Stepper } from '@/kit/Stepper'
import * as ring from '@/lib/ring'
import { phoneRingFigure2 as words } from '@/strings/en'
import { CallDisc } from './call'
import { Stop } from './stops'

interface State {
  /** The stop the call is at, or on its way to, counted from 1. */
  step: number
  /** The handover the reader has put the break on. */
  cut: ring.HandoverId | null
  /** Goes up with every trip, so that the same handover can be travelled twice. */
  trip: number
  travels: boolean
  /** False at rest, when only the break is yellow. */
  touched: boolean
}

type Action = { type: 'step'; to: number } | { type: 'cut'; at: State['cut'] } | { type: 'arrive' } | { type: 'reset' }

const START: State = { step: 1, cut: null, trip: 0, travels: false, touched: false }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'step': {
      const travels = action.to > state.step
      return { ...state, step: action.to, travels, trip: state.trip + (travels ? 1 : 0), touched: true }
    }
    case 'cut':
      // A drag asks for the same handover many times over.
      if (action.at === state.cut) return state
      // The call goes as far as the break lets it, so that one drop shows what comes of it.
      return { ...state, cut: action.at, step: action.at ? ring.relayAt(1, action.at).reach : state.step, travels: false, touched: true }
    case 'arrive':
      return { ...state, travels: false }
    case 'reset':
      return START
  }
}

/** How far from a handover a break still falls on it, in drawing units. Let go further out, it goes back out of use. */
const REACH = 60

/** How far the cross stands from the break, in pixels, so that it is clear of the focus ring at every scale. */
const CLEAR = 27

/**
 * The six stops, and the five links between them, are in the order of the library's STOPS and HANDOVERS. `breaks` is where
 * the break lies on each link, with `band` hatched behind it. In the narrow drawing the relay goes round, so that a thumb
 * has about as far from the break to each handover but the last.
 */
const PLACES = {
  narrow: {
    stops: [{ x: 60, y: 84 }, { x: 180, y: 84 }, { x: 300, y: 84 }, { x: 300, y: 236 }, { x: 180, y: 236 }, { x: 60, y: 236 }],
    name: 44,
    balloons: [-36, -36, -28, -36, -28, -36],
    links: [
      [{ x: 88, y: 84 }, { x: 154, y: 84 }],
      [{ x: 206, y: 84 }, { x: 281, y: 84 }],
      [{ x: 300, y: 138 }, { x: 300, y: 210 }],
      [{ x: 274, y: 236 }, { x: 199, y: 236 }],
      [{ x: 161, y: 236 }, { x: 90, y: 236 }],
    ],
    breaks: [{ x: 120, y: 84 }, { x: 240, y: 84 }, { x: 300, y: 172 }, { x: 240, y: 236 }, { x: 120, y: 236 }],
    band: { long: 48, thick: 12 },
    parked: { x: 180, y: 160 },
    breakName: { at: { x: 180, y: 186 }, anchor: 'middle' },
    onYourPhone: { d: 'M256 36H348V300H140V196H256Z', at: { x: 244, y: 300 } },
  },
  wide: {
    stops: [{ x: 72, y: 120 }, { x: 216, y: 120 }, { x: 376, y: 120 }, { x: 520, y: 120 }, { x: 664, y: 120 }, { x: 808, y: 120 }],
    name: 48,
    balloons: [-36, -36, -36, -36, -36, -36],
    links: [
      [{ x: 100, y: 120 }, { x: 190, y: 120 }],
      [{ x: 242, y: 120 }, { x: 357, y: 120 }],
      [{ x: 395, y: 120 }, { x: 494, y: 120 }],
      [{ x: 546, y: 120 }, { x: 645, y: 120 }],
      [{ x: 683, y: 120 }, { x: 778, y: 120 }],
    ],
    breaks: [{ x: 144, y: 120 }, { x: 296, y: 120 }, { x: 448, y: 120 }, { x: 592, y: 120 }, { x: 736, y: 120 }],
    band: { long: 72, thick: 16 },
    parked: { x: 440, y: 264 },
    breakName: { at: { x: 440, y: 264 }, anchor: 'start' },
    onYourPhone: { d: 'M320 48H712V212H320Z', at: { x: 516, y: 212 } },
  },
} as const

const WAYS = { passed: 'subject', here: 'subject', ahead: 'context', never: 'past' } as const
const LINES = { done: 'object', ahead: 'route', broken: 'route', never: 'past' } as const
const TONES = { waiting: undefined, ringing: 'pass', through: 'pass', stopped: 'fault' } as const

const isUpright = ([from, to]: readonly [Point, Point]) => from.x === to.x

export default function FollowTheRing() {
  const [{ step, cut, trip, travels, touched }, dispatch] = useReducer(reduce, START)
  // Until the call arrives, everything stands as it did before it left.
  const relay = ring.relayAt(travels ? step - 1 : step, cut)
  const { stop, verdict } = relay
  const limit = (spoken: boolean) => words.limit[stop](duration(relay.limitMs ?? 0, { spoken }))
  const second = (spoken: boolean) => words.second[relay.second](duration(relay.waitMs ?? 0, { spoken }))

  return (
    <Figure
      number={2}
      title={words.title}
      caption={words.caption[relay.caption]}
      captionRoom={[words.caption.app, words.caption.send]}
      description={words.description(words.stops[stop], cut)}
      onReset={() => dispatch({ type: 'reset' })}
      say={`${words.stops[stop]}.`}
      hold={travels}
      controls={
        // The only control is shorter than the readouts beside it, and without a box around it it would stand halfway down.
        <div>
          <Stepper count={ring.STOPS.length} step={step} reach={relay.reach} onStep={(to) => dispatch({ type: 'step', to })} />
        </div>
      }
      readouts={
        <>
          <Readout value={words.verdict[verdict]} tone={TONES[verdict]} room={words.verdict.stopped} />
          <Readout label={words.readouts.done} value={words.done(relay.done, relay.handovers.length)} />
          <Readout label={words.readouts.limit} value={limit(false)} spoken={limit(true)} room={words.limit.server(duration(ring.TIMES.agentStartMs))} />
          <Readout label={words.readouts.second} value={second(false)} spoken={second(true)} room={words.second.message()} />
        </>
      }
    >
      <Stage
        wide={{ height: 304 }}
        narrow={{ height: 328 }}
        art={({ name }) => {
          const { stops, links, breaks, band, onYourPhone } = PLACES[name]
          const broken = relay.handovers.indexOf('broken')
          const at = breaks[broken]
          const [width, height] = at && isUpright(links[broken]!) ? [band.thick, band.long] : [band.long, band.thick]
          return (
            <>
              <path className="line-context" d={onYourPhone.d} />
              {ring.STOPS.map((id, i) => {
                const is = relay.stops[i]!
                return <Stop key={id} id={id} {...stops[i]!} way={is === 'here' && touched && !travels ? 'live' : WAYS[is]} />
              })}
              {at && (
                <Hatch name="broken" close>
                  <rect x={at.x - width / 2} y={at.y - height / 2} width={width} height={height} />
                </Hatch>
              )}
            </>
          )
        }}
        marks={({ name }) => {
          const { stops, links, breaks, balloons, parked, breakName, onYourPhone, name: down } = PLACES[name]
          const isWide = name === 'wide'
          const on = ring.BREAKS.indexOf(cut)
          const at = breaks[on - 1]
          const isDown = at && isUpright(links[on - 1]!)
          return (
            <>
              {links.map((points, i) => {
                const isTrip = travels && i === step - 2
                return (
                  <Route key={i} points={points} line={LINES[relay.handovers[i]!]} run={isTrip ? trip : null} onArrive={() => dispatch({ type: 'arrive' })}>
                    {isTrip && <CallDisc />}
                  </Route>
                )
              })}
              <Label at={onYourPhone.at} soft>
                {words.onYourPhone}
              </Label>
              {ring.STOPS.map((id, i) => (
                <Label key={id} at={{ x: stops[i]!.x, y: stops[i]!.y + down }} soft={relay.stops[i] === 'ahead' || relay.stops[i] === 'never'}>
                  {words.stops[id]}
                </Label>
              ))}
              {stops.map(({ x, y }, i) => (
                <Callout key={i} n={i + 1} at={{ x: x + balloons[i]!, y: y - (isWide ? 34 : 26) }} />
              ))}
              {at && <Cross size={12} at={at} {...(isDown ? { dx: CLEAR } : { dy: -CLEAR })} />}
              <Label at={breakName.at} anchor={breakName.anchor} dx={isWide ? 22 : undefined} soft={cut !== null}>
                {words.break}
              </Label>
              <Handle
                name={words.break}
                value={words.breakAt(cut)}
                at={at ?? parked}
                home={parked}
                move={{ kind: 'stops', stops: [parked, ...breaks] }}
                onMove={(to, { stop: nearest, loose }) =>
                  dispatch({ type: 'cut', at: Math.hypot(to.x - loose.x, to.y - loose.y) > REACH ? null : ring.BREAKS[nearest]! })
                }
              >
                <Disc>
                  <path d={breakStrokes} />
                </Disc>
              </Handle>
            </>
          )
        }}
      />
    </Figure>
  )
}
