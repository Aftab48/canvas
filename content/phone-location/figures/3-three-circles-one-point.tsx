'use client'

import { Fragment, useReducer } from 'react'
import { Callout } from '@/kit/Callout'
import { Figure } from '@/kit/Figure'
import { fmt, length } from '@/kit/format'
import { pathOf } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Label } from '@/kit/Label'
import { Arrowhead } from '@/kit/Mark'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { vars } from '@/kit/style'
import { crossingsCaption, distance, judgeCrossings, type Point } from '@/lib/gps'
import { phoneLocationFigure3 as words } from '@/strings/en'
import { arrange, edgeOf, endless, placesOn } from './circles-map'
import { moveOn, PHONE, reduce, SHEETS, START, type Slots } from './circles-state'
import { SatelliteHandle } from './marks'
import { MapPhone, PhoneDisc } from './shapes'
import { LETTERS, NAMES, toStage, toWorld } from './shared'

/** The sign in front of a verdict. Circles that only touch are neither a success nor a failure. */
const TONES = { 'one-place': 'pass', 'two-places': 'fault', touch: undefined } as const

/** As long as it gets, for the room that the readout and the captions keep. */
const LONGEST = length(1888)
/** Which caption takes the most lines depends on the width of the phone and on its fonts. */
const CAPTION_ROOM = Object.values(words.caption).map((caption) => caption(LONGEST))

export default function ThreeCirclesOnePoint() {
  const [state, dispatch] = useReducer(reduce, START)
  const { places, front } = state
  const [a, b, c, phone] = places
  const reading = judgeCrossings([a, b, c], phone)
  const { ranges, away, miss, inLine, verdict } = reading
  const caption = crossingsCaption(reading)
  const values = ranges.map((range) => length(range))
  const spoken = ranges.map((range) => length(range, { spoken: true }))
  const [missed, missedSpoken] = [false, true].map((spoken) => length(miss, { fine: true, spoken })) as [string, string]

  /** What every handle here has: its place on this drawing, and the way back into the state. */
  const gripOn = (sheet: (typeof SHEETS)['wide'], index: number, slots: Slots) => {
    const at = toStage(sheet, places[index]!)
    return {
      at,
      move: moveOn(sheet),
      order: index === front ? 1 : 0,
      onMove: (target: Point, { by }: { by: 'pointer' | 'key' }) => {
        // A press moves nothing yet.
        if (distance(target, at) > 0) dispatch({ type: 'move', index, to: toWorld(sheet, target), byKey: by === 'key', slots })
      },
    }
  }

  return (
    <Figure
      number={3}
      title={words.title}
      caption={words.caption[caption](missed)}
      captionRoom={CAPTION_ROOM}
      description={words.description[caption](length(away, { spoken: true }), missedSpoken)}
      onReset={() => dispatch({ type: 'reset' })}
      readouts={
        <>
          <Readout value={words.verdict[verdict]} tone={TONES[verdict]} />
          <Readout label={words.miss} value={missed} spoken={missedSpoken} room={LONGEST} />
        </>
      }
      keyItems={words.key.map((text, i) => ({ mark: i + 1, text }))}
      keyWhen="narrow"
    >
      <Stage
        wide={{ height: 440 }}
        narrow={{ height: 440 }}
        art={(layout) => {
          const { satellites, spans, crossing } = placesOn(layout, state, reading)
          return (
            <>
              {inLine && <path className="line-context" d={pathOf(endless(satellites[0], satellites[1]))} />}
              {satellites.map(({ x, y }, i) => (
                <circle key={i} cx={fmt(x)} cy={fmt(y)} r={fmt(ranges[i]! * SHEETS[layout.name].scale)} />
              ))}
              {/* The circles break behind the dashed phone, or its outline would be lost among them. */}
              {crossing && (
                <rect className="solid" style={vars({ stroke: 'none' })} x={fmt(crossing.x - 9)} y={fmt(crossing.y - 15)} width={18} height={30} />
              )}
              <path className="line-detail" d={spans.map(({ from, to }) => pathOf([from, to])).join('')} />
            </>
          )
        }}
        marks={(layout) => {
          const sheet = SHEETS[layout.name]
          const { balloons, crossing, slots, ...at } = arrange(layout, state, reading, values)
          return (
            <>
              {balloons.phone && <Callout n={1} at={balloons.phone} to={at.phone} name={words.key[0]} wrap={NAMES.wrap} />}
              {balloons.crossing && (
                <Callout
                  n={2}
                  at={balloons.crossing}
                  to={crossing ? edgeOf(crossing, balloons.crossing) : undefined}
                  name={words.key[1]}
                  wrap={NAMES.wrap}
                />
              )}
              {crossing && <MapPhone at={crossing} way="past" out={verdict === 'one-place'} />}
              {at.spans.map(({ from, to, isLong }, i) => (
                <Fragment key={i}>
                  {isLong && <Arrowhead at={from} from={to} />}
                  {isLong && <Arrowhead at={to} from={from} />}
                  {at.values[i] && <Label at={at.values[i]}>{values[i]}</Label>}
                  {at.letters[i] && <Label at={at.letters[i]}>{LETTERS[i]}</Label>}
                </Fragment>
              ))}
              {spoken.map((distance, i) => (
                <SatelliteHandle key={i} letter={LETTERS[i]!} name={words.satellite(LETTERS[i]!)} value={words.fromPhone(distance)} {...gripOn(sheet, i, slots)} />
              ))}
              <Handle name={words.phone} value={words.fromSatellites(spoken)} look={{ width: 34, height: 34 }} {...gripOn(sheet, PHONE, slots)}>
                <PhoneDisc />
              </Handle>
            </>
          )
        }}
      />
    </Figure>
  )
}
