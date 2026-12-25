'use client'

import { useReducer } from 'react'
import { Callout } from '@/kit/Callout'
import { Figure } from '@/kit/Figure'
import { fmt, percent } from '@/kit/format'
import type { Layout, Point } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { figureId } from '@/kit/ids'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import { darkPath, Sticker } from '@/kit/objects/Sticker'
import { Readout } from '@/kit/Readout'
import { Spot, Stage } from '@/kit/Stage'

/** A printed plate, a tool with an area that catches a rub, radio buttons laid over the drawing, a leader over print. */

const SIZE = 9
const stamps = [
  { name: 'Key', rows: '000000000 011100000 110110000 100011111 110110101 011100101 000000000 000000000 000000000' },
  { name: 'House', rows: '000010000 000111000 001111100 011111110 111111111 011101110 011000110 011000110 011000110' },
  { name: 'Boat', rows: '000010000 000011000 000011100 000011110 000010000 111111111 011111110 001111100 000000000' },
].map(({ name, rows }) => ({ name, modules: [...rows.replaceAll(' ', '')].map(Number) }))

interface State {
  stamp: number
  gone: ReadonlySet<number>
  /** The eraser, in squares from the code's corner. */
  eraser: Point
}

const START: State = { stamp: 0, gone: new Set(), eraser: { x: 7, y: 7 } }

type Action = { type: 'rub'; path: Point[] } | { type: 'stamp'; stamp: number } | { type: 'reset' }

function reduce(state: State, action: Action): State {
  if (action.type === 'reset') return START
  if (action.type === 'stamp') return { ...START, stamp: action.stamp }
  const gone = new Set(state.gone)
  for (const { x, y } of action.path)
    if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) gone.add(Math.floor(y) * SIZE + Math.floor(x))
  return { ...state, gone, eraser: action.path.at(-1)! }
}

const sizes = {
  wide: { plate: { x: 40, y: 28, side: 340 }, tiles: [420, 520, 620], tileY: 90, tile: 80 },
  narrow: { plate: { x: 24, y: 16, side: 238 }, tiles: [16, 80, 144], tileY: 270, tile: 48 },
}

export default function RubOutTheStamp() {
  const [{ stamp, gone, eraser }, dispatch] = useReducer(reduce, START)
  const { modules, name } = stamps[stamp]!
  const all = modules.filter(Boolean).length
  const left = modules.filter((dark, square) => dark && !gone.has(square)).length

  const toUnits = ({ name: layout }: Layout, { x, y }: Point): Point => {
    const { plate } = sizes[layout]
    const square = plate.side / (SIZE + 8)
    return { x: plate.x + (x + 4) * square, y: plate.y + (y + 4) * square }
  }
  const toSquares = ({ name: layout }: Layout, { x, y }: Point): Point => {
    const { plate } = sizes[layout]
    const square = plate.side / (SIZE + 8)
    return { x: (x - plate.x) / square - 4, y: (y - plate.y) / square - 4 }
  }

  return (
    <Figure
      number={3}
      title="Rub out the stamp"
      caption={left === all ? `The ${name.toLowerCase()} is whole.` : `You have rubbed out ${percent(all - left, all)} of the ${name.toLowerCase()}.`}
      captionRoom={['You have rubbed out 100% of the house.']}
      description="A printed stamp of a key, 9 squares a side, with a round eraser lying on it. Three tiles beside it show the stamps to choose from."
      onReset={() => dispatch({ type: 'reset' })}
      readouts={<Readout label="Dark squares left" value={`${left} of ${all}`} />}
      keyItems={[
        { mark: 1, text: 'The dark squares, which the eraser takes out' },
        { mark: 2, text: 'The light margin round a print', when: 'narrow' },
      ]}
    >
      <Stage
        wide={{ height: 400 }}
        narrow={{ height: 332 }}
        art={(layout) => {
          const { plate, tiles, tileY, tile } = sizes[layout.name]
          return (
            <>
              <Sticker {...plate} size={SIZE}>
                <path className="dark" d={darkPath(modules, SIZE, (square) => !gone.has(square))} />
              </Sticker>
              <g className="print">
                {stamps.map((one, i) => (
                  <g key={one.name}>
                    <rect className={i === stamp ? 'solid' : 'solid line-detail'} x={tiles[i]} y={tileY} width={tile} height={tile} />
                    <path
                      className="dark"
                      transform={`translate(${tiles[i]! + tile / 8} ${tileY + tile / 8}) scale(${fmt((tile * 0.75) / SIZE)})`}
                      d={darkPath(one.modules, SIZE)}
                    />
                    {i === stamp && <path className="dark" d={`M${tiles[i]} ${tileY + tile - 3}h${tile}v3h-${tile}z`} />}
                  </g>
                ))}
              </g>
            </>
          )
        }}
        marks={(layout) => {
          const { plate, tiles, tileY, tile } = sizes[layout.name]
          const target = toUnits(layout, { x: 1.5, y: 2.5 })
          return (
            <>
              <Callout
                n={1}
                at={{ x: plate.x + 24, y: target.y }}
                to={target}
                casing
                className="print"
                area
              />
              <Callout
                n={2}
                at={layout.name === 'wide' ? { x: 440, y: 330 } : { x: 310, y: 215 }}
                to={{ x: plate.x + plate.side - 20, y: layout.name === 'wide' ? 330 : 215 }}
                name="The light margin round a print"
                plate={{ ...plate, width: plate.side, height: plate.side }}
                area
              />
              <Handle
                name="Eraser"
                className="print"
                value={`Column ${Math.floor(eraser.x) + 1}, row ${Math.floor(eraser.y) + 1}`}
                at={toUnits(layout, eraser)}
                move={{
                  kind: 'free',
                  step: plate.side / (SIZE + 8),
                  bounds: { x: [plate.x, plate.x + plate.side], y: [plate.y + 10, plate.y + plate.side] },
                }}
                look={{ width: 28, height: 28 }}
                catches={{ x: plate.x, y: plate.y, width: plate.side, height: plate.side }}
                onMove={(_, { path }) => dispatch({ type: 'rub', path: path.map((point) => toSquares(layout, point)) })}
              >
                <Mark width={28} height={28}>
                  <circle className="live" r={13.25} />
                  <circle className="line-detail on-signal" r={10} />
                </Mark>
              </Handle>
              <div role="radiogroup" aria-label="Stamp">
                {stamps.map((one, i) => (
                  <Spot key={one.name} x={tiles[i]!} y={tileY} width={tile} height={tile}>
                    <input
                      type="radio"
                      name={figureId(3, 'stamp', layout.name)}
                      aria-label={one.name}
                      checked={i === stamp}
                      onChange={() => dispatch({ type: 'stamp', stamp: i })}
                    />
                  </Spot>
                ))}
              </div>
              {layout.name === 'wide' &&
                stamps.map((one, i) => (
                  <Label key={one.name} at={{ x: tiles[i]! + tile / 2, y: tileY + tile + 16 }}>
                    {one.name}
                  </Label>
                ))}
            </>
          )
        }}
      />
    </Figure>
  )
}
