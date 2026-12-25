import type { ReactNode } from 'react'
import { fmt } from '../format'
import type { Rect } from '../geometry'

/** The light margin that a code needs on every side, in squares. */
const MARGIN = 4

/** Every dark square of a code as one path, in units of one square. `keep` limits it to some of them. */
export function darkPath(modules: ArrayLike<number>, size: number, keep: (square: number) => boolean = () => true) {
  let path = ''
  for (let row = 0; row < size; row++)
    for (let start = 0, column = 0; column <= size; column++) {
      const square = row * size + column
      if (column < size && modules[square] && keep(square)) continue
      if (column > start) path += `M${start} ${row}h${column - start}v1h${start - column}z`
      start = column + 1
    }
  return path
}

export interface StickerProps {
  x: number
  y: number
  /** Its side in drawing units, light margin included. */
  side: number
  /** Squares along one side of the code. */
  size: number
  /** The printed plate, if it holds more than the code, such as the name of a shop. The code and its margin if left out. */
  plate?: Rect
  /** Drawn in units of one square, from the code's top left corner. Dark squares are a <path className="dark">. */
  children: ReactNode
}

/** A printed code: a light plate with dark squares in both themes, because the thing drawn is a print. */
export function Sticker({ x, y, side, size, plate = { x, y, width: side, height: side }, children }: StickerProps) {
  const square = side / (size + 2 * MARGIN)
  return (
    <g className="print">
      <rect className="solid" x={fmt(plate.x)} y={fmt(plate.y)} width={fmt(plate.width)} height={fmt(plate.height)} />
      <g transform={`translate(${fmt(x + MARGIN * square)} ${fmt(y + MARGIN * square)}) scale(${Math.round(square * 1e4) / 1e4})`}>
        {children}
      </g>
    </g>
  )
}
