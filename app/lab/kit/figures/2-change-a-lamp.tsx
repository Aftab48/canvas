'use client'

import { useReducer } from 'react'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { clock, fmt } from '@/kit/format'
import { nearest, type Layout, type Point } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Hatch } from '@/kit/Hatch'
import { Label } from '@/kit/Label'
import { Cross, Disc } from '@/kit/Mark'
import { SoundArcs } from '@/kit/objects/SoundArcs'
import { Readout } from '@/kit/Readout'
import { Scale } from '@/kit/Scale'
import { Stage } from '@/kit/Stage'

/** A handle on a line, a handle with stops, a tap on the drawing, a scale, a hatched span with its cross. */

interface State {
  minute: number
  lamp: number
  touched: boolean
}

const START: State = { minute: 540, lamp: 1, touched: false }
const DAWN = 360
const DUSK = 1140

type Action = { type: 'time'; minute: number } | { type: 'lamp'; lamp: number } | { type: 'reset' }

function reduce(state: State, action: Action): State {
  if (action.type === 'reset') return START
  if (action.type === 'time') return { ...state, minute: action.minute, touched: true }
  return { ...state, lamp: action.lamp, touched: true }
}

const sizes = {
  wide: { from: 48, to: 832, line: 72, foot: 320, lamps: [100, 270, 440, 610, 780], top: 200, ladder: 296 },
  narrow: { from: 28, to: 332, line: 60, foot: 296, lamps: [40, 110, 180, 250, 320], top: 190, ladder: 270 },
}

const onLine = ({ name }: Layout, minute: number) => {
  const { from, to, line } = sizes[name]
  return { x: fmt(from + (minute / 1440) * (to - from)), y: line }
}

export default function ChangeALamp() {
  const [{ minute, lamp, touched }, dispatch] = useReducer(reduce, START)
  const isLit = minute < DAWN || minute >= DUSK
  const time = clock(minute)
  const stops = ({ name }: Layout): Point[] => sizes[name].lamps.map((x) => ({ x, y: sizes[name].ladder }))

  return (
    <Figure
      number={2}
      title="Change a lamp"
      caption={
        isLit
          ? `At ${time} the street is lit, so lamp ${lamp + 1} has to wait for the morning.`
          : `At ${time} the lamps are off, so lamp ${lamp + 1} can come down.`
      }
      captionRoom={['At 00:00 the street is lit, so lamp 5 has to wait for the morning.']}
      description="A street with five lamps under a line that stands for one day. The night is hatched on the line. It is 9 in the morning, the lamps are off, and a ladder stands at the second one."
      onReset={() => dispatch({ type: 'reset' })}
      sayCaption
      readouts={
        <>
          <Readout value={isLit ? 'The lamp is on' : 'The lamp can be changed'} tone={isLit ? 'fault' : 'pass'} />
          <Readout label="Time" value={time} />
          <Readout label="Lamp" value={`${lamp + 1} of 5`} />
        </>
      }
      note="A town that turns its lamps on at 19:00 and off at 06:00, all year round."
    >
      <Stage
        wide={{ height: 340 }}
        narrow={{ height: 312 }}
        onTap={(point, layout) => {
          if (point.y > sizes[layout.name].line + 60) dispatch({ type: 'lamp', lamp: nearest(stops(layout), { ...point, y: 0 }) })
        }}
        art={(layout) => {
          const { from, to, line, foot, lamps, top } = sizes[layout.name]
          const [dawn, dusk] = [onLine(layout, DAWN).x, onLine(layout, DUSK).x]
          return (
            <>
              <Hatch name="night" close>
                <rect x={from} y={line - 7} width={dawn - from} height={14} />
                <rect x={dusk} y={line - 7} width={to - dusk} height={14} />
              </Hatch>
              <path className="line-context" d={`M0 ${foot}H${layout.width}`} />
              {lamps.map((x, i) => (
                <g key={x}>
                  <path d={`M${x} ${foot}V${top}`} />
                  <circle className={touched && i === lamp ? 'live' : 'solid'} cx={x} cy={top - 10} r={10} />
                  {isLit && <SoundArcs x={x} y={top - 20} turn={-90} />}
                </g>
              ))}
            </>
          )
        }}
        marks={(layout) => {
          const { from, to, line } = sizes[layout.name]
          const [dawn, dusk] = [onLine(layout, DAWN), onLine(layout, DUSK)]
          const now = onLine(layout, minute)
          return (
            <>
              <Scale
                from={{ x: from, y: line }}
                to={{ x: to, y: line }}
                min={0}
                max={1440}
                ticks={layout.name === 'wide' ? [0, 180, 360, 540, 720, 900, 1080, 1260, 1440] : [0, 360, 720, 1080, 1440]}
                format={(value) => (value === 1440 ? '24:00' : clock(value))}
                line="object"
              />
              <Dimension from={{ x: dawn.x, y: line + 52 }} to={{ x: dusk.x, y: line + 52 }}>
                Lamps off
              </Dimension>
              <Cross at={{ x: (from + dawn.x) / 2, y: line - 20 }} size={12} />
              <Cross at={{ x: (to + dusk.x) / 2, y: line - 20 }} size={12} />
              <Label at={now} dy={-28} strong>
                {time}
              </Label>
              <Handle
                name="Time of day"
                value={time}
                at={now}
                move={{ kind: 'line', axis: 'x', step: (to - from) / 144, from, to, snap: true }}
                onMove={({ x }) => dispatch({ type: 'time', minute: Math.round(((x - from) / (to - from)) * 144) * 10 })}
              />
              <Handle
                name="Ladder"
                value={`Lamp ${lamp + 1} of 5`}
                at={stops(layout)[lamp]!}
                move={{ kind: 'stops', stops: stops(layout) }}
                home={stops(layout)[START.lamp]}
                onMove={(_, { stop }) => dispatch({ type: 'lamp', lamp: stop })}
              >
                <Disc>
                  <path d="M-3 -6V6M3 -6V6M-3 -3H3M-3 0H3M-3 3H3" />
                </Disc>
              </Handle>
            </>
          )
        }}
      />
    </Figure>
  )
}
