'use client'

import { useReducer } from 'react'
import { Callout } from '@/kit/Callout'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { fmt } from '@/kit/format'
import type { Layout, Point } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { useSettled } from '@/kit/motion'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'

/** Free movement, movement snapped to a grid, home outlines, a line between two moving things, numbers that settle. */

const COLUMNS = 19
const ROWS = 12

interface State {
  pin: Point
  tile: Point
}

const START: State = { pin: { x: 4, y: 3 }, tile: { x: 13, y: 8 } }

type Action = { type: 'pin' | 'tile'; to: Point } | { type: 'swap' } | { type: 'reset' }

function reduce(state: State, action: Action): State {
  if (action.type === 'reset') return START
  if (action.type === 'swap')
    return { pin: state.tile, tile: { x: Math.round(state.pin.x), y: Math.round(state.pin.y) } }
  return { ...state, [action.type]: action.to }
}

/** Squares to drawing units and back. State is kept in squares, so it means the same in both layouts. */
const maps = { wide: { left: 40, top: 32, square: 24 }, narrow: { left: 28, top: 50, square: 16 } }

const verdicts = [
  { most: 5, text: 'Close enough to touch', tone: 'pass' },
  { most: 14, text: 'A fair way apart', tone: undefined },
  { most: Infinity, text: 'Too far apart', tone: 'fault' },
] as const

const place = ({ x, y }: Point) => `column ${Math.round(x)}, row ${Math.round(y)}`

export default function MoveThePin() {
  const [state, dispatch] = useReducer(reduce, START)
  const shown = useSettled({ px: state.pin.x, py: state.pin.y, tx: state.tile.x, ty: state.tile.y })
  const distance = Math.hypot(state.pin.x - state.tile.x, state.pin.y - state.tile.y)
  const { text, tone } = verdicts.find(({ most }) => distance <= most)!
  const length = `${fmt(Math.round(distance * 10) / 10)} squares`

  const at = ({ name }: Layout, { x, y }: Point): Point => {
    const { left, top, square } = maps[name]
    return { x: left + x * square, y: top + y * square }
  }
  const back = ({ name }: Layout, { x, y }: Point): Point => {
    const { left, top, square } = maps[name]
    return { x: (x - left) / square, y: (y - top) / square }
  }

  return (
    <Figure
      number={1}
      title="Move the pin"
      caption={`The pin and the tile stand ${length} apart.`}
      captionRoom={['The pin and the tile stand 22.5 squares apart.']}
      description="A pin and a square tile on a sheet of 19 by 12 squares, about 10 squares apart, with a dimension line between them."
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <div>
          <button type="button" onClick={() => dispatch({ type: 'swap' })}>
            Swap them
          </button>
        </div>
      }
      readouts={
        <>
          <Readout value={text} tone={tone} />
          <Readout label="Distance" value={fmt(Math.round(distance * 10) / 10)} unit="squares" />
          <Readout label="Pin at" value={place(state.pin)} />
        </>
      }
      keyItems={[
        { mark: 1, text: 'The pin, which goes anywhere on the sheet' },
        { mark: 2, text: 'The tile, which keeps to whole squares', when: 'narrow' },
      ]}
    >
      <Stage
        wide={{ height: 352 }}
        narrow={{ height: 300 }}
        art={(layout) => {
          const { square } = maps[layout.name]
          const corner = at(layout, { x: 0, y: 0 })
          const tile = at(layout, { x: shown.tx, y: shown.ty })
          return (
            <>
              <rect className="line-context" {...corner} width={COLUMNS * square} height={ROWS * square} />
              <rect
                className="live"
                x={fmt(tile.x - 1.5 * square)}
                y={fmt(tile.y - 1.5 * square)}
                width={3 * square}
                height={3 * square}
              />
            </>
          )
        }}
        marks={(layout) => {
          const { left, top, square } = maps[layout.name]
          const pin = at(layout, { x: shown.px, y: shown.py })
          const tile = at(layout, { x: shown.tx, y: shown.ty })
          const bounds = {
            x: [left, left + COLUMNS * square],
            y: [top, top + ROWS * square],
          } as const
          const inner = {
            x: [left + 2 * square, left + (COLUMNS - 2) * square],
            y: [top + 2 * square, top + (ROWS - 2) * square],
          } as const
          // The line stops at the tile's edge.
          const [dx, dy] = [pin.x - tile.x, pin.y - tile.y]
          const inset = Math.min((1.5 * square) / (Math.max(Math.abs(dx), Math.abs(dy)) || 1), 1)
          return (
            <>
              {/* Closer than this the value would land on the tile. The readout has it. */}
              {distance > 7 && (
                <Dimension from={pin} to={{ x: tile.x + dx * inset, y: tile.y + dy * inset }} reach>
                  {length}
                </Dimension>
              )}
              <Handle
                name="Tile"
                value={place(state.tile)}
                at={tile}
                move={{ kind: 'free', step: square, bounds: inner, snap: true }}
                home={at(layout, START.tile)}
                look={{ width: 3 * square, height: 3 * square, units: true, square: true }}
                onMove={(to) => dispatch({ type: 'tile', to: back(layout, to) })}
              >
                {null}
              </Handle>
              <Handle
                name="Pin"
                value={place(state.pin)}
                at={pin}
                move={{ kind: 'free', step: square, bounds }}
                home={at(layout, START.pin)}
                order={1}
                onMove={(to) => dispatch({ type: 'pin', to: back(layout, to) })}
              />
              <Callout n={1} to={pin} offset={[-24, -24]} gap={12} />
              {layout.name === 'wide' ? (
                <Callout n={2} at={{ x: 650, y: 200 }} to={{ x: tile.x + 1.5 * square, y: tile.y }} name="The tile, which keeps to whole squares" wrap={208} />
              ) : (
                <Callout n={2} to={{ x: tile.x + 1.5 * square, y: tile.y - 1.5 * square }} offset={[18, -18]} />
              )}
            </>
          )
        }}
      />
    </Figure>
  )
}
