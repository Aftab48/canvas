'use client'

import { useReducer, type Dispatch } from 'react'
import { Figure } from '@/kit/Figure'
import { length } from '@/kit/format'
import { Arrowhead } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { distance, judgeLayout, layoutCaption, oclock, type Point } from '@/lib/gps'
import { phoneLocationFigure1 as words } from '@/strings/en'
import { draggedTo, moveOn, PHONE, reduce, satelliteAt, SKIES, START, type Action, type Sky } from './drag-state'
import { SatelliteHandle } from './marks'
import { MapMarks, MapScreen, rimAt } from './phone-map'
import { CONFIDENCE, LETTERS, NOISE, signalPath, TONES } from './shared'

/** As long as they get, for the room that the captions and the readouts keep. */
const LONGEST = { miss: length(100), reach: length(100), gap: 100, other: length(1999) }
/** Which caption takes the most lines depends on the width of the phone and on its fonts. */
const CAPTION_ROOM = Object.values(words.caption).map((caption) => caption(LONGEST))

interface OnTheSkyProps {
  index: number
  sky: Sky
  satellite: Point
  isFront: boolean
  dispatch: Dispatch<Action>
}

/** In `marks`: a satellite that can be dragged, and the head of its signal at the edge of the phone. */
function OnTheSky({ index, sky, satellite, isFront, dispatch }: OnTheSkyProps) {
  const letter = LETTERS[index]!
  const at = satelliteAt(sky, satellite)
  return (
    <>
      <Arrowhead at={rimAt(sky, satellite)} from={at} />
      <SatelliteHandle
        letter={letter}
        name={words.satellite(letter)}
        value={words.at(oclock(sky, at), length(distance(at, sky) / sky.scale, { spoken: true }))}
        at={at}
        order={isFront ? 1 : 0}
        move={moveOn(sky)}
        onMove={(target) => {
          const to = draggedTo(sky, target)
          // A press moves nothing yet.
          if (to && distance(target, at) > 0) dispatch({ type: 'move', satellite: index, to })
        }}
      />
    </>
  )
}

type Readings = { miss: string; reach: string }

export default function DragTheSatellites() {
  const [state, dispatch] = useReducer(reduce, START)
  const { satellites, seed, last, front } = state
  const reading = judgeLayout(satellites, PHONE, { sigma: NOISE, confidence: CONFIDENCE, seed })
  const fix = reading.verdict === 'no-fix' ? null : reading
  const dot = useSettled({ x: fix?.fix.x ?? NaN, y: fix?.fix.y ?? NaN })
  const [printed, spoken] = [false, true].map((spoken) => ({
    miss: fix ? length(fix.miss, { spoken }) : words.readouts.none,
    reach: fix ? length(fix.oval.radius, { spoken }) : words.readouts.none,
  })) as [Readings, Readings]

  return (
    <Figure
      number={1}
      title={words.title}
      caption={words.caption[layoutCaption(reading, last)]({
        ...printed,
        gap: Math.round(360 - reading.fan),
        other: fix?.other ? length(distance(fix.fix, fix.other)) : '',
      })}
      captionRoom={CAPTION_ROOM}
      sayKey={seed}
      description={words.description(
        satellites.map((satellite) => oclock(PHONE, satellite)),
        fix && spoken,
      )}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <button type="button" onClick={() => dispatch({ type: 'measure' })}>
          {words.again}
        </button>
      }
      readouts={
        <>
          <Readout value={words.verdict[reading.verdict]} tone={TONES[reading.verdict]} />
          <Readout label={words.readouts.miss} value={printed.miss} spoken={spoken.miss} room={LONGEST.miss} />
          <Readout label={words.readouts.reach} value={printed.reach} spoken={spoken.reach} room={LONGEST.reach} />
        </>
      }
      keyItems={words.key.map((text, i) => ({ mark: i + 1, text }))}
      keyWhen="narrow"
    >
      <Stage
        wide={{ height: 440 }}
        narrow={{ height: 440 }}
        art={(layout) => {
          const sky = SKIES[layout.name]
          return (
            <>
              <path className="line-route" d={satellites.map((satellite) => signalPath(satelliteAt(sky, satellite), rimAt(sky, satellite))).join('')} />
              <MapScreen layout={layout} at={sky} reading={reading} dot={dot} />
            </>
          )
        }}
        marks={(layout) => {
          const sky = SKIES[layout.name]
          return (
            <>
              <MapMarks layout={layout} at={sky} reading={reading} dot={dot} moved={last !== 'none'} names={words.key} />
              {satellites.map((satellite, i) => (
                <OnTheSky key={i} index={i} sky={sky} satellite={satellite} isFront={i === front} dispatch={dispatch} />
              ))}
            </>
          )
        }}
      />
    </Figure>
  )
}
