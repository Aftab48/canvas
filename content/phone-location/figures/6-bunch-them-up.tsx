'use client'

import { useReducer, type Dispatch } from 'react'
import { Figure } from '@/kit/Figure'
import { length } from '@/kit/format'
import type { Layout } from '@/kit/geometry'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { distance, growth, hourOf, judgeRing, ringArc, ringCaption } from '@/lib/gps'
import { phoneLocationFigure6 as words } from '@/strings/en'
import { aroundAt, directionOf, reduce, RINGS, SEEDS, START, type Action } from './bunch-state'
import { SatelliteHandle } from './marks'
import { RingArt, RingMarks } from './ring-map'
import { CONFIDENCE, LETTERS, NOISE, TONES } from './shared'

const judge = (angles: readonly number[]) => judgeRing(angles, { sigma: NOISE, confidence: CONFIDENCE, seeds: SEEDS })
const AT_FIRST = judge(START.angles).oval.radius
const FIRST = length(AT_FIRST)

/** As long as they get, for the room that the captions and the readouts keep. */
const LONGEST = { reach: length(67), first: FIRST, times: 1.5, isMore: true }
/** Which caption takes the most lines depends on the width of the phone and on its fonts. */
const CAPTION_ROOM = Object.values(words.caption).map((caption) => caption(LONGEST))

/** On a ring an arrow key goes round it: Right and Down clockwise, 2 degrees at a time. */
const TURNS: Record<string, number> = { ArrowRight: 2, ArrowDown: 2, ArrowLeft: -2, ArrowUp: -2 }

/** In `marks`: a satellite that the reader drags round the ring. */
function OnTheRing({ index, layout, angle, dispatch }: { index: number; layout: Layout; angle: number; dispatch: Dispatch<Action> }) {
  const ring = RINGS[layout.name]
  const letter = LETTERS[index]!
  const at = aroundAt(ring, angle, ring.radius)
  const edge = 22 / layout.px
  return (
    <SatelliteHandle
      letter={letter}
      name={words.satellite(letter)}
      value={words.at(hourOf(angle))}
      at={at}
      // The finger may leave the ring. Only its direction counts.
      move={{ kind: 'free', step: 2, bounds: { x: [edge, layout.width - edge], y: [edge, layout.height - edge] } }}
      onKey={({ key, shiftKey }) => {
        const turn = TURNS[key]
        return turn ? aroundAt(ring, angle + turn * (shiftKey ? 10 : 1), ring.radius) : undefined
      }}
      onMove={(target) => {
        const to = directionOf(ring, target)
        // A press moves nothing yet.
        if (to !== null && distance(target, at) > 0) dispatch({ type: 'turn', satellite: index, to })
      }}
    />
  )
}

export default function BunchThemUp() {
  const [{ angles, moved }, dispatch] = useReducer(reduce, START)
  const reading = judge(angles)
  const covered = ringArc(angles)
  const degrees = Math.round(covered.to - covered.from)
  const reach = length(reading.oval.radius)
  const spokenReach = length(reading.oval.radius, { spoken: true })
  const grown = growth(reading.oval.radius, AT_FIRST)

  return (
    <Figure
      number={6}
      title={words.title}
      caption={words.caption[ringCaption(grown, moved)]({ reach, first: FIRST, ...grown })}
      captionRoom={CAPTION_ROOM}
      description={words.description(angles.map(hourOf), words.spokenDegrees(degrees), spokenReach)}
      onReset={() => dispatch({ type: 'reset' })}
      readouts={
        <>
          <Readout value={words.verdict[reading.verdict]} tone={TONES[reading.verdict]} />
          <Readout
            label={words.readouts.covered}
            value={words.degrees(degrees)}
            spoken={words.spokenDegrees(degrees)}
            room={words.degrees(270)}
          />
          <Readout label={words.readouts.reach} value={reach} spoken={spokenReach} room={LONGEST.reach} />
        </>
      }
      keyItems={words.key.map((text, i) => ({ mark: i + 1, text }))}
      keyWhen="narrow"
      note={words.note}
    >
      <Stage
        wide={{ height: 460 }}
        narrow={{ height: 380 }}
        art={(layout) => <RingArt layout={layout} reading={reading} covered={covered} />}
        marks={(layout) => (
          <>
            <RingMarks layout={layout} reading={reading} covered={covered} value={words.degrees(degrees)} names={words.key} />
            {angles.map((angle, i) => (
              <OnTheRing key={i} index={i} layout={layout} angle={angle} dispatch={dispatch} />
            ))}
          </>
        )}
      />
    </Figure>
  )
}
