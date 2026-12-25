'use client'

import { useReducer } from 'react'
import { Callout } from '@/kit/Callout'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { fmt, percent } from '@/kit/format'
import type { Layout } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { kitExample as words } from '@/strings/en'

interface State {
  /** Per cent of the jar's height. */
  level: number
  /** False at rest, when the caption makes the whole point for a reader who never touches the figure. */
  touched: boolean
}

type Action = { type: 'fill'; level: number } | { type: 'reset' }

const START: State = { level: 40, touched: false }

const reduce = (_: State, action: Action): State =>
  action.type === 'reset' ? START : { level: action.level, touched: true }

/** The jar in each drawing. State never holds drawing units, or it would change its meaning at 700 px. */
const jars: Record<Layout['name'], { left: number; right: number; brim: number; floor: number }> = {
  wide: { left: 240, right: 440, brim: 60, floor: 340 },
  narrow: { left: 110, right: 250, brim: 48, floor: 262 },
}

export default function FillTheJar() {
  const [{ level, touched }, dispatch] = useReducer(reduce, START)
  const state = level === 100 ? 'full' : level === 0 ? 'empty' : 'room'
  const caption = !touched ? words.caption.start : state === 'full' ? words.caption.full : words.caption.room(100 - level)

  return (
    <Figure
      number={8}
      title={words.title}
      caption={caption}
      captionRoom={[words.caption.start]}
      description={words.description}
      onReset={() => dispatch({ type: 'reset' })}
      readouts={
        <>
          <Readout value={words.verdict[state]} tone={state === 'full' ? 'pass' : undefined} />
          <Readout label={words.readouts.level} value={percent(level, 100)} />
        </>
      }
      keyItems={words.key.map((text, i) => ({ mark: i + 1, text }))}
      keyWhen="narrow"
    >
      <Stage
        wide={{ height: 400 }}
        narrow={{ height: 300 }}
        art={({ name }) => {
          const { left, right, brim, floor } = jars[name]
          const water = fmt(floor - ((floor - brim) * level) / 100)
          return (
            <>
              <path d={`M${left} ${brim}V${floor}H${right}V${brim}`} />
              <path className="line-detail" d={`M${left} ${water}H${right}`} />
            </>
          )
        }}
        marks={({ name }) => {
          const { left, right, brim, floor } = jars[name]
          const water = fmt(floor - ((floor - brim) * level) / 100)
          const isWide = name === 'wide'
          return (
            <>
              <Dimension from={{ x: left - 40, y: floor }} to={{ x: left - 40, y: water }}>
                {percent(level, 100)}
              </Dimension>
              <Callout
                n={1}
                at={isWide ? { x: 650, y: 100 } : { x: 310, y: 88 }}
                to={{ x: right, y: brim }}
                name={words.key[0]}
              />
              <Callout n={2} at={isWide ? { x: 650, y: 200 } : { x: 310, y: 170 }} to={{ x: right + 13, y: water }} name={words.key[1]} />
              <Handle
                name={words.handle}
                value={words.handleAt(level)}
                at={{ x: right, y: water }}
                move={{ kind: 'line', axis: 'y', step: (floor - brim) / 100, from: floor, to: brim, snap: true }}
                onMove={({ y }) => dispatch({ type: 'fill', level: Math.round(((floor - y) / (floor - brim)) * 100) })}
              />
            </>
          )
        }}
      />
    </Figure>
  )
}
