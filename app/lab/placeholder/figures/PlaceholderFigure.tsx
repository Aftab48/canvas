'use client'

import { useReducer } from 'react'
import { kit } from '@/strings/en'

const START = 40

type Action = { type: 'move'; to: number } | { type: 'reset' }

const reduce = (_: number, action: Action) => (action.type === 'move' ? action.to : START)

interface Props {
  number: number
  title: string
  caption: string
  /** Background dots, for testing a drawing with a lot of server-rendered markup. */
  dots?: number
}

export function PlaceholderFigure({ number, title, caption, dots = 0 }: Props) {
  const [position, dispatch] = useReducer(reduce, START)
  const id = `figure-${number}`
  return (
    <figure className="figure" id={id} aria-labelledby={`${id}-title`}>
      <div className="figure-head">
        <h3 className="figure-title" id={`${id}-title`}>
          <span className="figure-number">{kit.figure(number)}</span> {title}
        </h3>
        <button type="button" className="figure-reset needs-js" onClick={() => dispatch({ type: 'reset' })}>
          {kit.reset}
        </button>
      </div>
      <svg className="stage" viewBox="0 0 880 400" role="img" aria-label="A dot on a horizontal line">
        {Array.from({ length: dots }, (_, i) => (
          <circle key={i} cx={40 + (i % 40) * 20} cy={40 + Math.floor(i / 40) * 20} r={2} />
        ))}
        <line x1={40} y1={200} x2={840} y2={200} stroke="currentColor" />
        <circle className="figure-dot" cx={40 + position * 8} cy={200} r={24} />
      </svg>
      <div className="figure-controls needs-js">
        <label>
          Position{' '}
          <input
            type="range"
            min={0}
            max={100}
            value={position}
            onChange={(event) => dispatch({ type: 'move', to: Number(event.target.value) })}
          />
        </label>
      </div>
      <p className="readout">
        Position <output>{`${position}%`}</output>
      </p>
      <figcaption className="figure-caption">{caption}</figcaption>
    </figure>
  )
}
