'use client'

import { Fragment, useReducer } from 'react'
import { Figure } from '@/kit/Figure'
import { fmt, percent } from '@/kit/format'
import type { Layout } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import { Readout } from '@/kit/Readout'
import { Slider } from '@/kit/Slider'
import { Spot, Stage } from '@/kit/Stage'

/** Sliders two by two, buttons over the drawing, letters in symbols, a value on a yellow plate, a verdict that keeps its room. */

const GLASSES = ['A', 'B', 'C', 'D'] as const

interface State {
  levels: readonly number[]
  /** The glass the reader filled last. None at rest. */
  last: number | null
}

const START: State = { levels: [70, 40, 55, 40], last: null }

type Action = { type: 'fill'; glass: number; level: number } | { type: 'reset' }

const reduce = (state: State, action: Action): State =>
  action.type === 'reset'
    ? START
    : { levels: state.levels.map((level, i) => (i === action.glass ? action.level : level)), last: action.glass }

const table: Record<Layout['name'], { first: number; apart: number; brim: number; floor: number; half: number }> = {
  wide: { first: 140, apart: 200, brim: 92, floor: 232, half: 40 },
  narrow: { first: 48, apart: 88, brim: 92, floor: 232, half: 26 },
}

const uneven = (most: string, least: string) => `Glass ${most} still stands higher than glass ${least}, so keep pouring`

export default function LevelTheGlasses() {
  const [{ levels, last }, dispatch] = useReducer(reduce, START)
  const [least, most] = [Math.min(...levels), Math.max(...levels)]
  const isLevel = least === most

  return (
    <Figure
      number={10}
      title="Level the glasses"
      caption="The row is level once all four sliders say the same."
      description="Four glasses in a row, marked A to D. They are 70, 40, 55 and 40 per cent full."
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <div className="control-halves">
          {GLASSES.map((letter, glass) => (
            <Slider
              key={letter}
              label={`Glass ${letter}`}
              value={levels[glass]!}
              min={0}
              max={100}
              step={5}
              ticks={4}
              format={(level) => percent(level, 100)}
              onChange={(level) => dispatch({ type: 'fill', glass, level })}
            />
          ))}
        </div>
      }
      readouts={
        <>
          <Readout
            value={isLevel ? 'All four are level' : uneven(GLASSES[levels.indexOf(most)]!, GLASSES[levels.indexOf(least)]!)}
            tone={isLevel ? 'pass' : undefined}
            room={uneven('C', 'B')}
          />
          <Readout label="Between them" value={most - least} unit="parts in a hundred" />
        </>
      }
    >
      <Stage
        wide={{ height: 300 }}
        narrow={{ height: 300 }}
        art={({ name }) => {
          const { first, apart, brim, floor, half } = table[name]
          return GLASSES.map((letter, i) => {
            const x = first + i * apart
            const water = fmt(floor - ((floor - brim) * levels[i]!) / 100)
            return (
              <g key={letter}>
                <path d={`M${x - half} ${brim}V${floor}H${x + half}V${brim}`} />
                <path className="line-detail" d={`M${x - half} ${water}H${x + half}`} />
              </g>
            )
          })
        }}
        marks={({ name }) => {
          const { first, apart, brim, floor, half } = table[name]
          return GLASSES.map((letter, i) => (
            <Fragment key={letter}>
              <Mark at={{ x: first + i * apart, y: brim - 40 }} width={24} height={24}>
                <circle className="solid" r={11.25} />
                <text>{letter}</text>
              </Mark>
              <Spot x={first + i * apart - half} y={brim} width={2 * half} height={floor - brim}>
                <button type="button" aria-label={`Fill glass ${letter}`} onClick={() => dispatch({ type: 'fill', glass: i, level: 100 })} />
              </Spot>
              <Label at={{ x: first + i * apart, y: floor + 28 }} live={i === last}>
                {percent(levels[i]!, 100)}
              </Label>
            </Fragment>
          ))
        }}
      />
    </Figure>
  )
}
