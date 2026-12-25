'use client'

import { useReducer, type CSSProperties } from 'react'
import { kit } from '@/strings/en'

const START = 40

type Action = { type: 'move'; to: number } | { type: 'reset' }

const reduce = (_: number, action: Action) => (action.type === 'move' ? action.to : START)

/** Where a position from 0 to 100 falls on the drawing. */
const along = (position: number) => 40 + position * 8

/** Places a mark over the drawing, in drawing units. */
const at = (place: Record<`--${string}`, number>) => place as CSSProperties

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
  const x = along(position)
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
      <div className="figure-stage">
        <svg className="stage" viewBox="0 0 880 400" role="img" aria-label="A dot on a horizontal rail">
          {dots > 0 && (
            <g fill="var(--ink-soft)" stroke="none">
              {Array.from({ length: dots }, (_, i) => (
                <circle key={i} cx={40 + (i % 40) * 20} cy={40 + Math.floor(i / 40) * 20} r={1.5} />
              ))}
            </g>
          )}
          <rect x={40} y={192} width={800} height={16} />
          <path className="line-detail" d={`M40 184V88M${x} 168V88`} />
          <path className="leader" d={`M80 208L184 312M${x + 17} 217L${x + 64} 264`} />
          <circle className="line-past" cx={along(START)} cy={200} r={24} />
          {/* The slider moves the dot, so it is yellow only once the reader has changed it. */}
          <g className={position === START ? 'solid' : 'live'}>
            <circle className="figure-dot" cx={x} cy={200} r={24} />
          </g>
        </svg>
        <div aria-hidden="true">
          <span className={position < 16 ? 'dimension dimension-tight' : 'dimension'} style={at({ '--x1': 40, '--x2': x, '--y': 96 })}>
            <span className="stage-label">{`${position}%`}</span>
          </span>
          <span className="stage-mark balloon" style={at({ '--x': x + 64, '--y': 264 })}>
            1
          </span>
          <span className="stage-mark balloon" style={at({ '--x': 184, '--y': 312 })}>
            2
          </span>
        </div>
      </div>
      <div className="figure-panel">
        <div className="figure-controls needs-js">
          <label className="slider">
            <span className="slider-name">Position</span>
            <input
              type="range"
              min={0}
              max={100}
              value={position}
              onChange={(event) => dispatch({ type: 'move', to: Number(event.target.value) })}
            />
          </label>
        </div>
        <div className="figure-readouts">
          <p className="readout">
            Position <output>{`${position}%`}</output>
          </p>
        </div>
      </div>
      <figcaption className="figure-legend">
        <p className="figure-caption">{caption}</p>
        <ol className="figure-key">
          <li>
            <span className="balloon">1</span> The dot
          </li>
          <li>
            <span className="balloon">2</span> The rail it slides along
          </li>
        </ol>
      </figcaption>
    </figure>
  )
}
