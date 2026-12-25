'use client'

import { useReducer, useRef } from 'react'
import { Figure } from '@/kit/Figure'
import type { Layout, Point } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import { tokenMs, useClock } from '@/kit/motion'
import { Readout } from '@/kit/Readout'
import { Route } from '@/kit/Route'
import { Stage } from '@/kit/Stage'

/** A replay: a clock that the reader starts, and a token that it moves without drawing the figure again. */

type State = 'waiting' | 'moving' | 'back' | 'left'

const verdicts = {
  waiting: 'Waiting at the stop',
  moving: 'On its way round',
  back: 'Back at the stop',
  left: 'Stopped, because you looked away',
}

/** As many hops as the round has sides. */
const HOPS = 4

const rounds: Record<Layout['name'], Point[]> = {
  wide: [
    { x: 160, y: 60 },
    { x: 720, y: 60 },
    { x: 720, y: 240 },
    { x: 160, y: 240 },
    { x: 160, y: 76 },
  ],
  narrow: [
    { x: 60, y: 60 },
    { x: 300, y: 60 },
    { x: 300, y: 240 },
    { x: 60, y: 240 },
    { x: 60, y: 76 },
  ],
}

export default function SendTheBusRound() {
  const [state, go] = useReducer((_: State, next: State) => next, 'waiting')
  const figure = useRef<HTMLElement>(null)
  const bus = useRef<(progress: number) => void>(null)
  const length = useRef(1)
  const clock = useClock(
    figure,
    (elapsed) => bus.current?.(elapsed / length.current),
    (how) => go(how === 'over' ? 'back' : 'left'),
  )

  return (
    <Figure
      ref={figure}
      number={9}
      title="Send the bus round"
      caption={state === 'back' ? 'The bus has been past every corner once.' : 'The bus stands at its stop until you send it.'}
      captionRoom={['The bus stands at its stop until you send it.']}
      description="A bus at its stop in the upper left corner of a square round."
      onReset={() => {
        clock.stop()
        bus.current?.(0)
        go('waiting')
      }}
      controls={
        <div>
          <button
            type="button"
            onClick={() => {
              go('moving')
              length.current = HOPS * tokenMs('--t-travel') || 1
              clock.start(length.current)
            }}
          >
            Send the bus
          </button>
        </div>
      }
      readouts={<Readout value={verdicts[state]} tone={state === 'back' ? 'pass' : undefined} />}
    >
      <Stage
        wide={{ height: 300 }}
        narrow={{ height: 300 }}
        marks={({ name }) => (
          <>
            <Route points={rounds[name]} driver={bus} progress={state === 'back' ? 1 : 0}>
              <Mark width={34} height={20}>
                <rect className={state === 'waiting' ? 'solid' : 'live'} x={-16} y={-9} width={32} height={15} rx={2} />
                <path className="line-detail" d="M-16 -1H16" />
                <circle className="solid" cx={-9} cy={7} r={3} />
                <circle className="solid" cx={9} cy={7} r={3} />
              </Mark>
            </Route>
            <Label at={rounds[name][0]!} dy={-24}>
              The stop
            </Label>
          </>
        )}
      />
    </Figure>
  )
}
