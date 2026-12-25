'use client'

import { useReducer, type ReactNode } from 'react'
import { Callout } from '@/kit/Callout'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { fmt, length, plural } from '@/kit/format'
import type { Layout } from '@/kit/geometry'
import { Arrowhead } from '@/kit/Mark'
import { Readout } from '@/kit/Readout'
import { Slider } from '@/kit/Slider'
import { Stage } from '@/kit/Stage'
import { distance, measuredRange, NANOSECOND, PITCH, range, tooFar, tooFarCaption, type Point } from '@/lib/gps'
import { phoneLocationFigure4 as words } from '@/strings/en'
import { MapPhone, Satellite } from './shapes'
import { LETTERS, NAMES, signalPath, toStage } from './shared'
import { PHONE, pointAt, pointLevelWith, SATELLITE, SHEETS } from './timing-map'

interface State {
  /** How far out the timing of the signal is, in billionths of a second. */
  error: number
}

type Action = { type: 'slide'; error: number } | { type: 'reset' }

const START: State = { error: 500 }

const reduce = (_: State, action: Action): State => (action.type === 'reset' ? START : { error: action.error })

/** Heights in drawing units: where the two extension lines begin and end, where the dimensions stand, and where the pitches begin. */
const PLACES = {
  narrow: { from: 160, distance: 188, time: null, pitches: 248 },
  wide: { from: 112, distance: 204, time: 120, pitches: 304 },
}

/**
 * Balloons and what they point at: the true circle, the measured one, the pitches. The names in the wide drawing need 50
 * units each. On a phone the third stands under the pitches, where the measured circle never comes.
 */
const POINTERS = {
  narrow: {
    actual: beside(-40, { x: -18, y: 18 }),
    measured: beside(-15, { x: 18, y: -18 }),
    pitches: { at: { x: 323, y: 303 }, to: { x: 323, y: 282 } },
  },
  wide: {
    actual: inColumn(40),
    measured: inColumn(90),
    pitches: { at: { x: NAMES.x, y: 334 }, to: { x: 610, y: 334 } },
  },
}

function beside(degrees: number, by: Point) {
  return (radius: number) => {
    const { x, y } = pointAt(SHEETS.narrow, radius, degrees)
    // To hundredths, because the server and a browser can disagree about the last digit of a sine, and so about a bend in the leader.
    const to = { x: fmt(x), y: fmt(y) }
    return { at: { x: fmt(to.x + by.x), y: fmt(to.y + by.y) }, to }
  }
}

function inColumn(row: number) {
  return (radius: number) => ({ at: { x: NAMES.x, y: row }, to: pointLevelWith(SHEETS.wide, radius, row) })
}

const APART = distance(SATELLITE, PHONE)

/**
 * A football pitch of 100 by 68 m, in metres: its edge, the halfway line, the centre circle and the two penalty areas. All
 * of them run clockwise, or the fill that hides the measured circle would have holes in it.
 */
const LINES = 'M0 0h100v68h-100zM50 0v68M41 34a9 9 0 1 1 18 0a9 9 0 1 1 -18 0M0 14h16.5v40h-16.5M100 54h-16.5v-40h16.5'

/** From the middle of the phone to its edge, 6 px, at a scale between the smallest and the largest that a drawing is shown at. */
const RIM = { narrow: 5.25, wide: 7 }

/** What no error changes. It is made once for each drawing, so that React passes over it while the slider moves. */
function fixedParts(name: Layout['name']) {
  const sheet = SHEETS[name]
  const [satellite, phone] = [toStage(sheet, SATELLITE), toStage(sheet, PHONE)]
  const rim = { x: phone.x - RIM[name], y: phone.y }
  const { actual, pitches } = POINTERS[name]
  return {
    behind: (
      <>
        <circle className="line-past" cx={satellite.x} cy={satellite.y} r={APART * sheet.scale} />
        <path className="line-route" d={signalPath(satellite, rim)} />
      </>
    ),
    /** Three of them end to end, from level with the phone. */
    pitches: (
      <g transform={`translate(${phone.x} ${PLACES[name].pitches}) scale(${sheet.scale})`}>
        {[0, 1, 2].map((i) => (
          <path key={i} className="solid line-context" transform={`translate(${i * PITCH})`} d={LINES} />
        ))}
      </g>
    ),
    marks: (
      <>
        <Arrowhead at={rim} from={satellite} />
        <Satellite at={satellite} letter={LETTERS[0]} />
        <MapPhone at={phone} />
        <Callout n={1} {...actual(APART)} name={words.key[0]} wrap={NAMES.wrap} />
        <Callout n={3} {...pitches} name={words.key[2]} wrap={NAMES.wrap} />
      </>
    ),
  } satisfies Record<string, ReactNode>
}

const FIXED = { narrow: fixedParts('narrow'), wide: fixedParts('wide') }

/** The longest form of the longest caption, for the room that the captions and the distance keep. The other captions are shorter at any width. */
const LONGEST = { error: plural(888, words.unit.one, words.unit.many), distance: length(888), pitches: 2.5 }

export default function TurnTimeIntoDistance() {
  const [{ error }, dispatch] = useReducer(reduce, START)
  const metres = range(error * NANOSECOND)
  const measured = measuredRange(SATELLITE, PHONE, { clockError: error * NANOSECOND })
  const reading = tooFar(metres)
  const unit = error === 1 ? words.unit.one : words.unit.many
  const inWords = { error: plural(error, words.unit.one, words.unit.many), distance: length(metres, { fine: true }), pitches: reading.count }
  const spoken = length(metres, { fine: true, spoken: true })

  return (
    <Figure
      number={4}
      title={words.title}
      caption={words.caption[tooFarCaption(reading)](inWords)}
      captionRoom={[words.caption.pitches(LONGEST)]}
      description={words.description(error ? { error: inWords.error, distance: spoken } : null)}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <Slider
          label={words.slider}
          value={error}
          min={0}
          max={1000}
          unit={unit}
          snap={[100, 500]}
          onChange={(value) => dispatch({ type: 'slide', error: value })}
        />
      }
      readouts={
        <>
          <Readout value={words.verdict[reading.verdict](reading.count)} tone={error ? undefined : 'pass'} room={words.verdict.pitches(2.5)} />
          <Readout label={words.readout} value={inWords.distance} spoken={spoken} room={LONGEST.distance} />
        </>
      }
      keyItems={words.key.map((text, i) => ({ mark: i + 1, text }))}
      keyWhen="narrow"
      note={words.note(length(range(NANOSECOND), { fine: true }), length(range(1000 * NANOSECOND)))}
    >
      <Stage
        wide={{ height: 380 }}
        narrow={{ height: 320 }}
        art={({ name }) => {
          const { x, y, scale } = SHEETS[name]
          const { from, pitches } = PLACES[name]
          const phone = toStage(SHEETS[name], PHONE)
          return (
            <>
              {FIXED[name].behind}
              <circle cx={x} cy={y} r={fmt(measured * scale)} />
              <path className="line-detail" d={`M${phone.x} ${from}V${pitches}M${fmt(x + measured * scale)} ${from}V${pitches}`} />
              {FIXED[name].pitches}
            </>
          )
        }}
        marks={({ name }) => {
          const { x, scale } = SHEETS[name]
          const { distance: distanceAt, time } = PLACES[name]
          const between = (y: number) => ({ from: { ...toStage(SHEETS[name], PHONE), y }, to: { x: x + measured * scale, y } })
          return (
            <>
              {error > 0 && time !== null && <Dimension {...between(time)}>{plural(error, words.mark.one, words.mark.many)}</Dimension>}
              {error > 0 && <Dimension {...between(distanceAt)}>{inWords.distance}</Dimension>}
              <Callout n={2} {...POINTERS[name].measured(measured)} name={words.key[1]} wrap={NAMES.wrap} />
              {FIXED[name].marks}
            </>
          )
        }}
      />
    </Figure>
  )
}
