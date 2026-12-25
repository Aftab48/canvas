'use client'

import { useReducer, useRef } from 'react'
import { Figure } from '@/kit/Figure'
import { length, thousands } from '@/kit/format'
import { snapTo } from '@/kit/geometry'
import { tokenMs, useClock, useSettled } from '@/kit/motion'
import { Readout } from '@/kit/Readout'
import { Slider } from '@/kit/Slider'
import { Stage } from '@/kit/Stage'
import { clockCaption, distance, readClock } from '@/lib/gps'
import { phoneLocationFigure5 as words } from '@/strings/en'
import { Circles, ClockMarks } from './clock-map'
import { guessOf, LAST, PUZZLE, reduce, START, STEPS } from './clock-state'

/** What an arrow key takes off, in billionths of a second. */
const STEP = 20

/** What the phone takes off, as it is printed. */
const printed = (correction: number) => thousands(Math.round(correction))

function captionOf(correction: number, step: number | null) {
  const clock = readClock(PUZZLE, correction)
  return words.caption[clockCaption(clock, correction, step, LAST)]({ off: printed(correction), miss: length(Math.abs(clock.miss)) })
}

/** Every long one. Which of them takes the most lines depends on the width of the phone and on its fonts. */
const CAPTION_ROOM = [captionOf(500, null), captionOf(1000, null), ...STEPS.map(({ correction }, step) => captionOf(correction, step))]

export default function FixThePhonesClock() {
  const [state, dispatch] = useReducer(reduce, START)
  const { correction, step, running, solves } = state
  const clock = readClock(PUZZLE, correction)
  const guess = guessOf(step, clock)
  // Solving starts at once from the uncorrected clock, wherever the slider stood.
  const shown = useSettled({ correction, x: guess?.x ?? NaN, y: guess?.y ?? NaN }, step === 0)
  const drawn = shown.correction === correction ? clock : readClock(PUZZLE, shown.correction)

  const figure = useRef<HTMLElement>(null)
  const reached = useRef(0)
  const run = useClock(
    figure,
    // One step at each tick of the kit's Play, and with reduced motion the last one straight away.
    (elapsed) => {
      const to = Math.min(Math.floor(elapsed / tokenMs('--play-step')), LAST)
      if (to !== reached.current) dispatch({ type: 'step', to: (reached.current = to) })
    },
    () => dispatch({ type: 'stop' }),
  )

  const off = printed(correction)
  const [miss, spokenMiss] = [false, true].map((spoken) => length(Math.abs(clock.miss), { spoken })) as [string, string]

  return (
    <Figure
      ref={figure}
      number={5}
      title={words.title}
      caption={captionOf(correction, step)}
      captionRoom={CAPTION_ROOM}
      say={step === LAST ? words.solved(off) : undefined}
      sayKey={solves}
      hold={running}
      description={words.description(clock.state, spokenMiss, guess && length(distance(guess, PUZZLE.phone), { spoken: true }))}
      onReset={() => {
        run.stop()
        dispatch({ type: 'reset' })
      }}
      controls={
        <>
          <Slider
            label={words.slider.label}
            // While the phone solves, the thumb goes with the circles and stands on the nearest step.
            value={step === null ? correction : snapTo(shown.correction, STEP)}
            min={0}
            max={1000}
            step={STEP}
            unit={words.slider.unit}
            format={() => off}
            onChange={(to) => {
              run.stop()
              dispatch({ type: 'slide', to })
            }}
          />
          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'solve' })
              reached.current = 0
              run.start(LAST * tokenMs('--play-step'))
            }}
          >
            {words.solve}
          </button>
        </>
      }
      readouts={
        <>
          <Readout value={words.verdict[clock.state]} tone={clock.state === 'meet' ? 'pass' : undefined} room={words.verdict['too-small']} />
          <Readout
            label={words.readout}
            value={words.miss[clock.state](miss)}
            spoken={words.miss[clock.state](spokenMiss)}
            room={words.miss['too-small'](length(150))}
          />
        </>
      }
      keyItems={[
        { mark: 1, text: words.key[0] },
        // The drawing has either the miss or the dot.
        { mark: guess ? 3 : 2, text: words.key[guess ? 2 : 1], room: { mark: 3, text: words.key[2] } },
      ]}
      keyWhen="narrow"
    >
      <Stage
        wide={{ height: 440 }}
        narrow={{ height: 400 }}
        art={(layout) => <Circles layout={layout} clock={drawn} />}
        marks={(layout) => <ClockMarks layout={layout} clock={drawn} dot={guess && shown} step={step} names={words.key} />}
      />
    </Figure>
  )
}
