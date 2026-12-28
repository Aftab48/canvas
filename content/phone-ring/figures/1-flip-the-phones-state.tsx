'use client'

import { useReducer } from 'react'
import { Callout } from '@/kit/Callout'
import { Choice } from '@/kit/Choice'
import { Figure } from '@/kit/Figure'
import { fmt } from '@/kit/format'
import { Label } from '@/kit/Label'
import { Readout } from '@/kit/Readout'
import { Route } from '@/kit/Route'
import { Over, Stage } from '@/kit/Stage'
import * as ring from '@/lib/ring'
import { phoneRingFigure1 as words } from '@/strings/en'
import { BEHIND, callAt, CallAtRest, CallDisc, CallPhone, ScreenState, STATE_AT } from './call'

const PHONES = ['locked', 'in-use', 'dnd', 'saver'] as const

interface State {
  phone: (typeof PHONES)[number]
  /** False while the call is on its way. */
  landed: boolean
  /** False at rest, when nothing is yellow. */
  touched: boolean
  /** How often the reader has pressed the button. */
  calls: number
}

type Action = { type: 'flip'; phone: State['phone'] } | { type: 'call' } | { type: 'land' } | { type: 'reset' }

const START: State = { phone: 'locked', landed: true, touched: false, calls: 0 }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'flip':
      return { ...state, phone: action.phone, landed: true, touched: true }
    case 'call':
      return { ...state, landed: false, touched: true, calls: state.calls + 1 }
    case 'land':
      return { ...state, landed: true }
    case 'reset':
      return START
  }
}

/**
 * The phone and the three small ones, one to each of the library's LANDINGS, are placed by their middles, and a small
 * one's `name` and `pointer` are counted from its middle. `names` is where the leaders to the state and to the call
 * begin, `route` goes from the call that stands at the left to the edge of the phone, and `token` is that call's name.
 */
const PLACES = {
  narrow: {
    phone: { x: 138, y: 168, width: 136 },
    small: { width: 36, at: [{ x: 304, y: 64 }, { x: 304, y: 168 }, { x: 304, y: 272 }], name: 48 },
    pointer: [{ x: -56, y: 0 }, { x: -38, y: 0 }],
    names: 24,
    route: { y: 292, from: 24, to: 68 },
    token: { at: { x: 12, y: 320 }, anchor: 'start' },
  },
  wide: {
    phone: { x: 378, y: 200, width: 164 },
    small: { width: 80, at: [{ x: 580, y: 208 }, { x: 698, y: 208 }, { x: 816, y: 208 }], name: 104 },
    pointer: [{ x: 0, y: -116 }, { x: 0, y: -92 }],
    names: 224,
    route: { y: 324, from: 72, to: 293 },
    token: { at: { x: 72, y: 360 }, anchor: 'middle' },
  },
} as const

export default function FlipThePhonesState() {
  const [{ phone, landed, touched, calls }, dispatch] = useReducer(reduce, START)
  // The essay test proves that every state of this figure lands the call.
  const { landing, rings, basis, verdict } = ring.landed(ring.present(phone, 'call'))!
  const way = landed && touched ? 'live' : 'subject'
  const isScreenLive = way === 'live' && landing === 'full-screen'

  return (
    <Figure
      number={1}
      title={words.title}
      caption={words.caption[phone]}
      captionRoom={[words.caption.locked, words.caption.saver]}
      description={words.description(phone, landing)}
      onReset={() => dispatch({ type: 'reset' })}
      say={calls ? words.sayAgain : undefined}
      sayKey={calls}
      hold={!landed}
      controls={
        <>
          <Choice
            label={words.state}
            options={PHONES.map((value) => ({ value, text: words.states[value] }))}
            value={phone}
            onChange={(value) => dispatch({ type: 'flip', phone: value })}
          />
          <button type="button" onClick={() => dispatch({ type: 'call' })}>
            {words.call}
          </button>
        </>
      }
      readouts={
        <>
          <Readout value={words.verdict[verdict]} tone={rings ? 'pass' : 'fault'} room={words.verdict['full-screen']} />
          <Readout label={words.readouts.screen} value={words.screen[landing]} room={words.screen.silent} />
          <Readout label={words.readouts.sound} value={words.sound[rings ? 'ringtone' : 'none']} room={words.sound.ringtone} />
          <Readout label={words.readouts.basis} value={words.basis[basis]} room={words.basis.inferred} />
        </>
      }
      keyItems={words.key.map((text, i) => ({ mark: i + 1, text }))}
      keyWhen="narrow"
      note={words.note(ring.MODEL.android)}
    >
      <Stage
        wide={{ height: 400 }}
        narrow={{ height: 344 }}
        print={phone}
        art={({ name }) => {
          const { phone: big, small } = PLACES[name]
          return (
            <>
              <CallPhone {...big} landing={landed ? landing : null} rings={landed && rings} behind={BEHIND[landing]} way={way}>
                <ScreenState state={phone} width={big.width} isOnLive={isScreenLive} />
              </CallPhone>
              {ring.LANDINGS.map((one, i) => (
                <CallPhone
                  key={one}
                  {...small.at[i]!}
                  width={small.width}
                  landing={one}
                  rings={one !== 'silent'}
                  behind={BEHIND[one]}
                  way={one === landing ? way : 'context'}
                />
              ))}
            </>
          )
        }}
        marks={({ name }) => {
          const { phone: big, small, pointer, names, route, token } = PLACES[name]
          const isWide = name === 'wide'
          const left = big.x - big.width / 2
          const top = big.y - big.width
          const screen = left + 0.05 * big.width
          const isArea = landing === 'full-screen'
          const state = { y: fmt(top + STATE_AT.down * big.width), to: fmt(left + STATE_AT.left * big.width) }
          const call = { y: fmt(top + callAt(landing) * big.width), to: fmt(left + (isArea ? 0.176 : 0.1) * big.width) }
          const current = small.at[ring.LANDINGS.indexOf(landing)]!
          const hop = [
            { x: route.from, y: route.y },
            { x: route.to, y: route.y },
          ]
          return (
            <>
              {isWide ? (
                <>
                  <Over>
                    <path className="leader" d={`M${names + 4} ${state.y}H${state.to}`} />
                    {landed && <path className="leader" d={`M${names + 4} ${call.y}H${call.to}`} />}
                    {landed && isArea && <path className="leader-dot" d={`M${call.to} ${call.y}h.01`} />}
                  </Over>
                  <Label at={{ x: names, y: state.y }} anchor="end">
                    {words.stateNames[phone]}
                  </Label>
                  {landed && (
                    <Label at={{ x: names, y: call.y }} anchor="end">
                      {words.callNames[landing]}
                    </Label>
                  )}
                  <Label at={{ x: small.at[1]!.x, y: state.y }}>{words.ways}</Label>
                </>
              ) : (
                <>
                  <Callout n={1} at={{ x: names, y: state.y }} to={{ x: state.to, y: state.y }} />
                  {landed && <Callout n={2} at={{ x: names, y: call.y }} to={{ x: call.to, y: call.y }} area={isArea} />}
                </>
              )}
              {/* The part of both leaders that lies on the yellow screen, where the blueprint's pale ink can't be seen. */}
              {isScreenLive && (
                <Over className="on-signal">
                  <path className="leader" d={`M${screen} ${state.y}H${state.to}M${screen} ${call.y}H${call.to}`} />
                  <path className="leader-dot" d={`M${call.to} ${call.y}h.01`} />
                </Over>
              )}
              {landed ? (
                <Route points={hop} />
              ) : (
                <Route points={hop} run={calls} onArrive={() => dispatch({ type: 'land' })}>
                  <CallDisc />
                </Route>
              )}
              {/* Over the start of its route, so that the call that travels comes out from behind it. */}
              <CallAtRest at={hop[0]!} />
              <Label at={token.at} anchor={token.anchor}>
                {words.token}
              </Label>
              <Route line="object" points={pointer.map(({ x, y }) => ({ x: current.x + x, y: current.y + y }))} />
              {ring.LANDINGS.map((one, i) => (
                <Label key={one} at={{ x: small.at[i]!.x, y: small.at[i]!.y + small.name }} soft={one !== landing}>
                  {words.landings[one]}
                </Label>
              ))}
            </>
          )
        }}
      />
    </Figure>
  )
}
