import type { Dispatch } from 'react'
import { clamp, type Layout, type Point } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Mark } from '@/kit/Mark'
import { darkPath, Sticker } from '@/kit/objects/Sticker'
import { codeAt, type Findings } from './address'
import { outlinePath } from './outline'
import { LostParts } from './print'
import { inSquares, type Action, type State } from './scratch-state'

/** Where the sticker lies on a drawing: its top left corner and its side, light margin included. */
export interface Plate extends Point {
  side: number
}

/** In `art`: the code as the coin has left it. Dashes go round older scratches, yellow under the last one. */
export function ScratchedSticker({ plate, state: { level, hit, fresh }, findings }: { plate: Plate; state: State; findings: Findings }) {
  const code = codeAt(level)
  const { size } = code
  const older = new Set([...hit].filter((square) => !fresh.has(square)))
  return (
    <Sticker {...plate} size={size}>
      <path className="dark" d={darkPath(findings.damaged, size)} />
      <path className="line-past" d={outlinePath(older, size)} />
      <path className="live" d={outlinePath(fresh, size)} />
      <LostParts code={code} findings={findings} scale={plate.side / (size + 8)} />
    </Sticker>
  )
}

interface CoinProps {
  layout: Layout
  plate: Plate
  state: State
  dispatch: Dispatch<Action>
  words: { name: string; at: (column: number, row: number) => string; inMargin: string }
}

/** In `marks`: the coin. It goes anywhere on the sticker, and a press or a sideways rub on the sticker brings it there. */
export function Coin({ layout, plate, state: { level, coin }, dispatch, words }: CoinProps) {
  const { size } = codeAt(level)
  const { x, y, side } = plate
  // Its whole touch area stays on the stage.
  const edge = 22 / layout.px
  const within = (from: number, length: number) =>
    [clamp(from, edge, length - edge), clamp(from + side, edge, length - edge)] as const
  const on = inSquares(size, coin)
  const isOnCode = [on.x, on.y].every((place) => place >= 0 && place < size)
  return (
    <Handle
      className="print"
      name={words.name}
      value={isOnCode ? words.at(Math.floor(on.x) + 1, Math.floor(on.y) + 1) : words.inMargin}
      at={{ x: x + coin.x * side, y: y + coin.y * side }}
      move={{ kind: 'free', step: side / (size + 8), bounds: { x: within(x, layout.width), y: within(y, layout.height) } }}
      look={{ width: 28, height: 28 }}
      catches={{ x, y, width: side, height: side }}
      onMove={(_, { phase, by, path }) => {
        // Where a drag ends it has been already.
        if (phase === 'end' && by === 'pointer') return
        dispatch({
          type: 'scratch',
          path: path.map((point) => ({ x: (point.x - x) / side, y: (point.y - y) / side })),
          starts: phase !== 'move',
        })
      }}
    >
      <Mark width={28} height={28}>
        <circle className="live" stroke="none" r={13.25} />
        <circle r={13.25} />
        <circle className="line-detail" r={9.75} />
      </Mark>
    </Handle>
  )
}
