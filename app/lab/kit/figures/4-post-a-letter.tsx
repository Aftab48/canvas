'use client'

import { useReducer } from 'react'
import { Callout } from '@/kit/Callout'
import { Figure } from '@/kit/Figure'
import { fmt } from '@/kit/format'
import type { Layout, Point } from '@/kit/geometry'
import { Hatch } from '@/kit/Hatch'
import { Label } from '@/kit/Label'
import { Cross, Mark } from '@/kit/Mark'
import { Envelope } from '@/kit/objects/Envelope'
import { Padlock } from '@/kit/objects/Padlock'
import { Phone } from '@/kit/objects/Phone'
import { ways } from '@/kit/objects/ways'
import { Readout } from '@/kit/Readout'
import { Route } from '@/kit/Route'
import { Stage } from '@/kit/Stage'
import { Stepper } from '@/kit/Stepper'
import { Switch } from '@/kit/Switch'

/** A stepper with words before step 1 and a step it can't pass, a token on a route, and names that move into the key. */

const STOPS = ['Your phone', 'The sorting office', 'The van', 'The door'] as const
const LAST = STOPS.length - 1

interface State {
  step: number
  broken: boolean
  /** Changes with every trip, so the same step can be travelled twice. Null while the letter lies still. */
  trip: number | null
  arrived: boolean
}

const START: State = { step: 0, broken: false, trip: null, arrived: true }

type Action = { type: 'step'; to: number } | { type: 'again' } | { type: 'broken'; on: boolean } | { type: 'arrive' } | { type: 'reset' }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'reset':
      return START
    case 'arrive':
      return { ...state, arrived: true }
    case 'broken': {
      const step = action.on ? Math.min(state.step, 1) : state.step
      return { ...state, broken: action.on, step, trip: step === state.step ? state.trip : null, arrived: true }
    }
    case 'again':
      return { ...state, trip: (state.trip ?? 0) + 1, arrived: false }
    default:
      return action.to > state.step
        ? { ...state, step: action.to, trip: (state.trip ?? 0) + 1, arrived: false }
        : { ...state, step: action.to, trip: null, arrived: true }
  }
}

const places: Record<Layout['name'], Point[]> = {
  wide: [
    { x: 100, y: 170 },
    { x: 330, y: 170 },
    { x: 560, y: 170 },
    { x: 780, y: 170 },
  ],
  narrow: [
    { x: 80, y: 90 },
    { x: 280, y: 90 },
    { x: 280, y: 240 },
    { x: 80, y: 240 },
  ],
}

/** From the edge of one stop to the edge of the next. */
function link(from: Point, to: Point): [Point, Point] {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const step = { x: ((to.x - from.x) / length) * 44, y: ((to.y - from.y) / length) * 44 }
  return [
    { x: from.x + step.x, y: from.y + step.y },
    { x: to.x - step.x, y: to.y - step.y },
  ]
}

export default function PostALetter() {
  const [{ step, broken, trip, arrived }, dispatch] = useReducer(reduce, START)
  const reach = broken ? 1 : LAST
  const verdict =
    step === LAST && arrived ? 'Delivered' : broken && step === 1 ? 'Stuck at the sorting office' : step === 0 ? 'Not sent yet' : 'On its way'

  return (
    <Figure
      number={4}
      title="Post a letter"
      caption={
        broken
          ? 'The van has broken down, so nothing leaves the sorting office.'
          : step === 0
            ? 'A letter goes through three pairs of hands before it reaches the door.'
            : `The letter has gone from ${STOPS[step - 1]!.toLowerCase()} to ${STOPS[step]!.toLowerCase()}.`
      }
      captionRoom={['The letter has gone from the sorting office to the van.']}
      description="Four stops joined by three links: your phone, the sorting office, the van and the door. The letter is still on the phone."
      onReset={() => dispatch({ type: 'reset' })}
      sayKey={trip ?? undefined}
      controls={
        <>
          <Stepper count={LAST} step={step} before="3 steps" reach={reach} onStep={(to) => dispatch({ type: 'step', to })} />
          <Switch label="The van has broken down" on={broken} onChange={(on) => dispatch({ type: 'broken', on })} />
          <div>
            <button type="button" disabled={step === 0} onClick={() => dispatch({ type: 'again' })}>
              Send it on again
            </button>
          </div>
        </>
      }
      readouts={
        <>
          <Readout value={verdict} tone={verdict === 'Delivered' ? 'pass' : verdict.startsWith('Stuck') ? 'fault' : undefined} />
          <Readout label="Hands so far" value={`${step} of ${LAST}`} />
        </>
      }
      keyWhen="narrow"
      keyItems={STOPS.map((text, i) => ({ mark: i + 1, text }))}
    >
      <Stage
        wide={{ height: 300 }}
        narrow={{ height: 320 }}
        art={({ name }) => {
          const [phone, office, van, door] = places[name] as [Point, Point, Point, Point]
          const way = (stop: number) => (stop > reach ? 'past' : stop === step && step > 0 && arrived ? 'live' : 'subject')
          const [from, to] = link(office, van)
          const middle = { x: fmt((from.x + to.x) / 2), y: fmt((from.y + to.y) / 2) }
          // The band lies along the link, which runs down the page in the narrow drawing.
          const [width, height] = name === 'wide' ? [48, 16] : [16, 48]
          return (
            <>
              {broken && (
                <Hatch name="road">
                  <rect x={middle.x - width / 2} y={middle.y - height / 2} width={width} height={height} />
                </Hatch>
              )}
              <Phone {...phone} width={48} />
              <Padlock x={phone.x} y={phone.y + 4} scale={0.7} />
              <path className={ways[way(1)].outline} transform={`translate(${office.x} ${office.y})`} d="M-32 -12L0 -32L32 -12V28H-32Z" />
              <g transform={`translate(${van.x} ${van.y})`}>
                <path className={ways[way(2)].outline} d="M-32 -20H12V16H-32ZM12 -8H24L32 4V16H12" />
                <circle className={way(2) === 'past' ? 'solid line-context' : 'solid'} cx={-18} cy={18} r={6} />
                <circle className={way(2) === 'past' ? 'solid line-context' : 'solid'} cx={18} cy={18} r={6} />
              </g>
              <g transform={`translate(${door.x} ${door.y})`}>
                <rect className={ways[way(3)].outline} x={-20} y={-34} width={40} height={68} />
                <path className={ways[way(3)].inside} d="M-10 0H10" />
              </g>
            </>
          )
        }}
        marks={({ name }) => {
          const stops = places[name]
          const balloons = stops.map(({ x, y }) => (name === 'wide' ? { x: x - 12, y: y + 76 } : { x: x - 46, y: y - 44 }))
          return (
            <>
              {stops.slice(1).map((to, i) => {
                const isTravelling = i === step - 1 && trip !== null
                return (
                  <Route
                    key={i}
                    points={link(stops[i]!, to)}
                    line={i >= reach ? 'past' : i < step - 1 ? 'object' : 'route'}
                    run={isTravelling ? trip : null}
                    progress={0.7}
                    onArrive={() => dispatch({ type: 'arrive' })}
                  >
                    {isTravelling && (
                      <Mark width={name === 'wide' ? 34 : 24} height={name === 'wide' ? 24 : 16} units>
                        <Envelope width={name === 'wide' ? 34 : 24} way="live" />
                      </Mark>
                    )}
                  </Route>
                )
              })}
              {broken && <Cross at={name === 'wide' ? { x: 445, y: 140 } : { x: 304, y: 165 }} size={12} />}
              {balloons.map((at, i) => (
                <Callout key={i} n={i + 1} at={at} name={STOPS[i]} />
              ))}
              {name === 'narrow' && (
                <Label at={{ x: 180, y: 165 }} soft>
                  {'Letters go\nthis way round'}
                </Label>
              )}
            </>
          )
        }}
      />
    </Figure>
  )
}
