'use client'

import { useReducer } from 'react'
import { Callout } from '@/kit/Callout'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { dotsPath } from '@/kit/geometry'
import { Readout } from '@/kit/Readout'
import { Slider } from '@/kit/Slider'
import { Stage } from '@/kit/Stage'

const START = 40

type Action = { type: 'move'; to: number } | { type: 'reset' }

const reduce = (_: number, action: Action) => (action.type === 'move' ? action.to : START)

/** Where a position from 0 to 100 falls on the drawing. */
const along = (position: number) => 40 + position * 8

const percent = (position: number) => `${position}%`

interface Props {
  number: number
  title: string
  caption: string
  /** Background dots, for testing a drawing with a lot of server-rendered markup. */
  dots?: number
}

/** The one figure with a single layout. It has no text in the drawing but marks that keep their size, so it can shrink. */
export function PlaceholderFigure({ number, title, caption, dots = 0 }: Props) {
  const [position, dispatch] = useReducer(reduce, START)
  const x = along(position)
  return (
    <Figure
      number={number}
      title={title}
      caption={caption}
      description="A dot on a horizontal rail, 40 per cent of the way along."
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <Slider
          label="Position"
          value={position}
          min={0}
          max={100}
          format={percent}
          onChange={(to) => dispatch({ type: 'move', to })}
        />
      }
      readouts={<Readout label="Along the rail" value={percent(position)} />}
      keyItems={[
        { mark: 1, text: 'The dot' },
        { mark: 2, text: 'The rail it slides along' },
      ]}
    >
      <Stage
        wide={{ height: 400 }}
        art={() => (
          <>
            {dots > 0 && (
              <path
                className="dots line-context"
                d={dotsPath(Array.from({ length: dots }, (_, i) => ({ x: 40 + (i % 40) * 20, y: 40 + Math.floor(i / 40) * 20 })))}
              />
            )}
            <rect x={40} y={192} width={800} height={16} />
            <path className="line-detail" d={`M40 184V88M${x} 168V88`} />
            <circle className="line-past" cx={along(START)} cy={200} r={24} />
            {/* The slider moves the dot, so it is yellow only once the reader has changed it. */}
            <g className={position === START ? 'solid' : 'live'}>
              <circle className="figure-dot" cx={x} cy={200} r={24} />
            </g>
          </>
        )}
        marks={() => (
          <>
            <Dimension from={{ x: 40, y: 96 }} to={{ x, y: 96 }}>
              {percent(position)}
            </Dimension>
            <Callout n={1} at={{ x: x + 64, y: 264 }} to={{ x: x + 17, y: 217 }} />
            <Callout n={2} at={{ x: 184, y: 312 }} to={{ x: 80, y: 208 }} />
          </>
        )}
      />
    </Figure>
  )
}
