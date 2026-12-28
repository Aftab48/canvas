'use client'

import { useReducer } from 'react'
import { Callout } from '@/kit/Callout'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { clock, duration, fmt } from '@/kit/format'
import { Handle } from '@/kit/Handle'
import { Hatch } from '@/kit/Hatch'
import { Label } from '@/kit/Label'
import { Cross, Disc } from '@/kit/Mark'
import { Envelope } from '@/kit/objects/Envelope'
import { SoundArcs } from '@/kit/objects/SoundArcs'
import { Readout } from '@/kit/Readout'
import { Route } from '@/kit/Route'
import { Scale } from '@/kit/Scale'
import { Over, Stage } from '@/kit/Stage'
import { Switch } from '@/kit/Switch'
import * as ring from '@/lib/ring'
import { phoneRingFigure4 as words } from '@/strings/en'
import { CallDisc, CallPhone } from './call'

type Action = { type: 'send'; which: 'ordinary' | 'call'; at: number } | { type: 'lower'; on: boolean } | { type: 'reset' }

const START: ring.NightInput = { ordinary: 90, call: 90, lowered: false, last: null }

function reduce(state: ring.NightInput, action: Action): ring.NightInput {
  switch (action.type) {
    case 'send':
      // A drag asks for the same minute many times over.
      return action.at === state[action.which] ? state : { ...state, [action.which]: action.at, last: action.which }
    case 'lower':
      return { ...state, lowered: action.on, last: 'lowered' }
    case 'reset':
      return START
  }
}

const { wakes, step, lastSend } = ring.NIGHT

/**
 * `night` is where 00:00 and 08:00 stand on every line. Each track has its name, the line of Google's servers with the
 * handle on it, and the line of the phone, which a window lifts by `rise`. `names` is the left edge of the names.
 */
const PLACES = {
  narrow: {
    night: [44, 332],
    names: 44,
    ordinary: { name: 18, servers: 70, wait: 98, phone: 152 },
    call: { name: 196, servers: 246, phone: 326 },
    rise: 14,
    envelope: 18,
    screen: 20,
    clock: { y: 360, every: 120 },
    window: 176,
  },
  wide: {
    night: [184, 832],
    names: 20,
    ordinary: { name: 24, servers: 68, wait: 102, phone: 160 },
    call: { name: 220, servers: 264, phone: 360 },
    rise: 16,
    envelope: 24,
    screen: 24,
    clock: { y: 398, every: 60 },
    window: 188,
  },
} as const

/**
 * From here on words beside a handle or an arrival stand at its left, so that they stay on the stage. Words that change
 * sides take a new key: a label that settled across would leave the stage on its way.
 */
const LATE = { sent: 270, arrives: 400 }

/**
 * The phone's line through the night: low, one step up in every window, and up for good when it is picked up. `until` is
 * where a call that reaches the phone ends it.
 */
function sleep(x: (minute: number) => number, y: number, rise: number, windows: ring.NightAlert['windows'], until: number | null) {
  let line = `M${x(0)} ${y}`
  for (const { from, to } of windows) {
    line += `H${x(from)}V${y - rise}`
    if (until !== null && until < to) return `${line}H${x(until)}`
    line += `H${x(to)}V${y}`
  }
  return `${line}H${x(until ?? wakes)}${until === null ? `V${y - rise}h10` : ''}`
}

export default function WakeASleepingPhone() {
  const [state, dispatch] = useReducer(reduce, START)
  const { ordinary, call, caption } = ring.night(state)
  const arrives = clock(ordinary.arrives!)
  const wait = (spoken: boolean) => (ordinary.ends === 'waits' ? duration(ordinary.waitMs, { spoken }) : words.noWait)
  const isCallLive = state.last === 'call' || state.last === 'lowered'

  return (
    <Figure
      number={4}
      title={words.title}
      caption={words.caption[caption](clock(caption === 'call' ? call.sent : ordinary.sent), arrives)}
      captionRoom={[words.caption.start(), words.caption['no-right']()]}
      description={words.description(
        { sent: clock(ordinary.sent), arrives, wait: ordinary.ends === 'waits' ? wait(true) : null },
        { sent: clock(call.sent), ends: call.ends },
      )}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        // The only control is shorter than the readouts beside it, and without a box around it it would stand halfway down.
        <div>
          <Switch label={words.lower} on={state.lowered} onChange={(on) => dispatch({ type: 'lower', on })} />
        </div>
      }
      readouts={
        <>
          <Readout value={words.verdict[call.ends]} tone={call.ends === 'rings' ? 'pass' : 'fault'} room={words.verdict.rings} />
          <Readout label={words.readouts.wait} value={wait(false)} spoken={wait(true)} room={duration(ring.NIGHT.longestWaitMs)} />
          <Readout label={words.readouts.arrives} value={words.at(arrives)} />
          <Readout label={words.readouts.call} value={call.ends === 'rings' ? words.rings(clock(call.sent)) : words.never} room={words.rings(clock(0))} />
        </>
      }
      keyItems={Object.values(words.parts).map((text, i) => ({ mark: i + 1, text }))}
      keyWhen="narrow"
      note={words.note(ring.MODEL.android)}
    >
      <Stage
        wide={{ height: 440 }}
        narrow={{ height: 394 }}
        art={({ name }) => {
          const { night, ordinary: first, call: second, rise, envelope, screen } = PLACES[name]
          const x = (minute: number) => fmt(night[0] + (minute / wakes) * (night[1] - night[0]))
          const sent = x(call.sent)
          return (
            <>
              <path className="line-context" d={[first, second].map(({ servers }) => `M${night[0]} ${servers}H${night[1]}`).join('')} />
              <path d={sleep(x, first.phone, rise, ordinary.windows, null)} />
              <path d={sleep(x, second.phone, rise, call.windows, call.arrives)} />
              <Envelope
                x={x(ordinary.arrives!)}
                y={fmt(first.phone - rise - envelope / 3)}
                width={envelope}
                way={state.last === 'ordinary' ? 'live' : 'subject'}
              />
              {call.arrives === null ? (
                <>
                  <path d={`M${sent} ${second.servers}V${second.servers + 26}`} />
                  <Hatch name="dropped" close>
                    <rect x={fmt(sent - 7)} y={second.servers + 26} width={14} height={20} />
                  </Hatch>
                </>
              ) : (
                <>
                  <CallPhone
                    x={sent}
                    y={second.phone - screen}
                    width={screen}
                    landing={call.ends === 'rings' ? 'full-screen' : null}
                    way={isCallLive ? 'live' : 'subject'}
                  />
                  {/* On one side only, because the phone's own line comes in from the other. */}
                  {call.ends === 'rings' && <SoundArcs x={sent + screen / 2} y={fmt(second.phone - 1.1 * screen)} />}
                </>
              )}
            </>
          )
        }}
        marks={({ name }) => {
          const { night, names, ordinary: first, call: second, rise, envelope, screen, clock: scale, window } = PLACES[name]
          const isWide = name === 'wide'
          const x = (minute: number) => fmt(night[0] + (minute / wakes) * (night[1] - night[0]))
          const sent = { ordinary: x(ordinary.sent), call: x(call.sent) }
          const landed = x(ordinary.arrives!)
          const last = ordinary.windows.at(-1)!
          const lastWindow = { x: x((last.from + last.to) / 2), y: first.phone + 4 }
          const track = words.tracks[state.lowered ? 'lowered' : 'call']
          const isLate = call.sent > LATE.sent
          const beyond = ordinary.arrives! > LATE.arrives ? 'start' : 'end'
          return (
            <>
              <Scale
                from={{ x: night[0], y: scale.y }}
                to={{ x: night[1], y: scale.y }}
                min={0}
                max={wakes}
                ticks={Array.from({ length: wakes / scale.every + 1 }, (_, i) => i * scale.every)}
                format={clock}
              />
              <Label at={{ x: names, y: first.name }} anchor="start" strong>
                {words.tracks.ordinary}
              </Label>
              {/* A label for each line, because the kit sets the lines of one label in the middle of each other. */}
              {(isWide ? track.split('\n') : [track.replace('\n', ' ')]).map((line, i, { length }) => (
                <Label key={i} at={{ x: names, y: second.name }} dy={16 * (i - (length - 1) / 2)} anchor="start" strong>
                  {line}
                </Label>
              ))}
              {[first, second].map(({ servers, phone }) =>
                ([servers, phone] as const).map((y, i) =>
                  isWide ? (
                    <Label key={y} at={{ x: names, y }} anchor="start" soft>
                      {i ? words.parts.phone : words.parts.servers}
                    </Label>
                  ) : (
                    <Callout key={y} n={i + 1} at={{ x: 14, y: i ? y - 7 : y }} />
                  ),
                ),
              )}
              {isWide ? (
                <>
                  <Over>
                    <path className="leader" d={`M${lastWindow.x} ${window}V${lastWindow.y}`} />
                  </Over>
                  <Label at={{ x: lastWindow.x, y: window }}>{words.parts.window}</Label>
                </>
              ) : (
                <Callout n={3} at={{ x: lastWindow.x, y: window }} to={lastWindow} />
              )}

              {/* The alert goes along the servers' line for as long as they hold it, and then down to the phone. */}
              <Route
                line="object"
                points={[
                  { x: sent.ordinary, y: first.servers },
                  { x: landed, y: first.servers },
                  { x: landed, y: fmt(first.phone - rise - (envelope * 2) / 3 - 4) },
                ]}
              />
              {ordinary.ends === 'waits' && (
                <>
                  <Over>
                    <path className="line-detail" d={`M${sent.ordinary} ${first.servers}V${first.wait + 8}`} />
                  </Over>
                  <Dimension
                    key={beyond}
                    from={{ x: sent.ordinary, y: first.wait }}
                    to={{ x: landed, y: first.wait }}
                    beyond={beyond}
                  >
                    {wait(false)}
                  </Dimension>
                </>
              )}
              {call.arrives === null ? (
                <>
                  <Cross size={12} at={{ x: sent.call, y: second.servers + 58 }} />
                  <Label
                    key={isLate ? 'left' : 'right'}
                    at={{ x: sent.call, y: second.servers + 36 }}
                    dx={isLate ? -14 : 14}
                    anchor={isLate ? 'end' : 'start'}
                  >
                    {words.dropped(duration(call.waitMs))}
                  </Label>
                </>
              ) : (
                <>
                  <Route
                    line="object"
                    points={[
                      { x: sent.call, y: second.servers },
                      { x: sent.call, y: second.phone - 2 * screen - 4 },
                    ]}
                  />
                  {call.ends === 'no-right' && <Cross at={{ x: sent.call + screen / 2, y: second.phone - screen }} dx={10} />}
                </>
              )}
              {(['ordinary', 'call'] as const).map((which) => {
                const alert = which === 'call' ? call : ordinary
                const at = { x: sent[which], y: PLACES[name][which].servers }
                return (
                  <Handle
                    key={which}
                    name={words.handles[which]}
                    value={words.sentAt[which === 'call' ? call.ends : 'arrives'](clock(alert.sent), arrives)}
                    at={at}
                    move={{ kind: 'line', axis: 'x', step: (x(lastSend) - x(0)) / (lastSend / step), from: x(0), to: x(lastSend), snap: true }}
                    onMove={(to) => dispatch({ type: 'send', which, at: Math.round(((to.x - x(0)) / (x(lastSend) - x(0))) * (lastSend / step)) * step })}
                  >
                    {which === 'call' ? (
                      <CallDisc />
                    ) : (
                      <Disc>
                        <Envelope width={14} way="live" />
                      </Disc>
                    )}
                  </Handle>
                )
              })}
              {(['ordinary', 'call'] as const).map((which) => (
                <Label key={which} at={{ x: sent[which], y: PLACES[name][which].servers }} dy={-28}>
                  {clock(state[which])}
                </Label>
              ))}
            </>
          )
        }}
      />
    </Figure>
  )
}
