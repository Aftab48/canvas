/**
 * Where everything sits on the grid: markers, timing lines, format strips, and the order the bits are laid in.
 * Source: ISO/IEC 18004:2006, clauses 5.3, 6.6, 6.7.3 and 6.9.
 *
 * Every square has one number, `row * size + col`, counted from 0 at the top left. All lists and sets of squares in
 * this library hold those numbers.
 */
import { sizeOf, VERSIONS, versionInfo, type Level, type Mask, type Role, type Version } from './tables'

/**
 * The squares of a code in reading order, 1 for dark and 0 for light, `size * size` of them, without the light margin
 * of 4 squares that every drawing must add. Treat it as read-only: the functions here always return new ones.
 */
export type Modules = Uint8Array

/** The version whose grid has this many squares, or null when it is not a whole code of version 1 to 6. */
export const versionOf = (modules: Modules): Version | null =>
  VERSIONS.find((version) => sizeOf(version) ** 2 === modules.length) ?? null

interface Grid {
  size: number
  /** Dark squares of the markers and timing lines. The format strips are still light. */
  fixed: Modules
  /** Null where the square carries a data bit or is spare. */
  roles: (Role | null)[]
  path: number[]
  /** Squares of the 15 format bits, least significant bit first, for both copies. */
  format: readonly [number[], number[]]
}

const grids = new Map<Version, Grid>()

/** The parts of the grid that depend on the version alone. */
export function gridOf(version: Version): Grid {
  let grid = grids.get(version)
  if (!grid) {
    grid = buildGrid(version)
    grids.set(version, grid)
  }
  return grid
}

function buildGrid(version: Version): Grid {
  const size = sizeOf(version)
  const last = size - 1
  const fixed = new Uint8Array(size * size)
  const roles = Array<Role | null>(size * size).fill(null)
  const at = (row: number, col: number) => row * size + col
  const set = (square: number, role: Role, dark: boolean) => {
    roles[square] = role
    fixed[square] = dark ? 1 : 0
  }

  for (let i = 8; i < size - 8; i++) {
    set(at(6, i), 'timing', i % 2 === 0)
    set(at(i, 6), 'timing', i % 2 === 0)
  }
  for (const [centreRow, centreCol] of [[3, 3], [3, last - 3], [last - 3, 3]] as const) {
    for (let row = Math.max(0, centreRow - 4); row <= Math.min(last, centreRow + 4); row++) {
      for (let col = Math.max(0, centreCol - 4); col <= Math.min(last, centreCol + 4); col++) {
        const ring = Math.max(Math.abs(row - centreRow), Math.abs(col - centreCol))
        set(at(row, col), ring === 4 ? 'separator' : 'finder', ring !== 2 && ring !== 4)
      }
    }
  }
  if (version > 1) {
    // Versions 2 to 6 have exactly one, centred seven squares in from the bottom right.
    const centre = size - 7
    for (let row = centre - 2; row <= centre + 2; row++) {
      for (let col = centre - 2; col <= centre + 2; col++) {
        set(at(row, col), 'alignment', Math.max(Math.abs(row - centre), Math.abs(col - centre)) !== 1)
      }
    }
  }

  const format = [[], []] as [number[], number[]]
  for (let bit = 0; bit < 15; bit++) {
    format[0].push(bit < 6 ? at(bit, 8) : bit < 8 ? at(bit + 1, 8) : bit === 8 ? at(8, 7) : at(8, 14 - bit))
    format[1].push(bit < 8 ? at(8, last - bit) : at(size - 15 + bit, 8))
  }
  for (const square of format.flat()) set(square, 'format', false)
  set(at(size - 8, 8), 'dark', true)

  const path: number[] = []
  let upwards = true
  for (let right = last; right > 0; right -= 2) {
    // The vertical timing line fills column 6, so the pairs to its left shift over by one.
    if (right === 6) right = 5
    for (let step = 0; step < size; step++) {
      const row = upwards ? last - step : step
      for (const col of [right, right - 1]) if (roles[at(row, col)] === null) path.push(at(row, col))
    }
    upwards = !upwards
  }
  return { size, fixed, roles, path, format }
}

/**
 * The squares the bit stream fills, in order: two-square columns from the right edge to the left, first upwards, then
 * downwards, skipping everything that is not data. Figure 3 steps through it. In version 1 it has 208 squares, and
 * square k holds bit k of `toBits`. In versions with several blocks the bytes are shuffled first, so there use
 * `BitPart.squares` instead.
 */
export const placementPath = (version: Version): readonly number[] => gridOf(version).path

/** Which bit of which byte a data square holds. */
export interface Place {
  /** Block number, from 0. */
  block: number
  /** Position of the byte in its block, from 0. Message bytes come first, then the check bytes. */
  byte: number
  /** 0 is the most significant bit, which is laid first, and 7 the least. */
  bit: number
  /** Position of the square on `placementPath`. */
  step: number
}

export interface Layout {
  roles: readonly Role[]
  places: readonly (Place | null)[]
  /** The bytes in the order they are laid on the grid. */
  order: readonly { block: number; byte: number }[]
}

const layouts = new Map<string, Layout>()

/** The parts of the grid that depend on the block structure. With `interleave` off, block follows whole block. */
export function layoutOf(version: Version, level: Level, interleave: boolean): Layout {
  const key = `${version}${level}${interleave}`
  let layout = layouts.get(key)
  if (!layout) {
    layout = buildLayout(version, level, interleave)
    layouts.set(key, layout)
  }
  return layout
}

function buildLayout(version: Version, level: Level, interleave: boolean): Layout {
  const { messagePerBlock, checkPerBlock } = versionInfo(version, level)
  const order = messagePerBlock.flatMap((message, block) =>
    Array.from({ length: message + checkPerBlock }, (_, byte) => ({ block, byte })),
  )
  if (interleave) {
    // First byte of every block, then the second of every block. The check bytes go round again after the message
    // bytes, and because the short blocks come first, sorting by block number breaks every tie correctly.
    const turn = ({ block, byte }: { block: number; byte: number }) =>
      byte < messagePerBlock[block]! ? byte : 1000 + byte - messagePerBlock[block]!
    order.sort((a, b) => turn(a) - turn(b) || a.block - b.block)
  }

  const { path, roles: fixedRoles } = gridOf(version)
  const roles = fixedRoles.map((role) => role ?? 'remainder')
  const places = Array<Place | null>(roles.length).fill(null)
  path.forEach((square, step) => {
    const owner = order[step >> 3]
    if (!owner) return
    places[square] = { ...owner, bit: step & 7, step }
    roles[square] = owner.byte < messagePerBlock[owner.block]! ? 'message' : 'check'
  })
  return { roles, places, order }
}

/** The two bits that name each level in the format strip. They are not in order of strength. */
const LEVEL_BITS: Record<Level, number> = { M: 0, L: 1, H: 2, Q: 3 }

/** The 15 format bits for a level and mask, as a number: 5 data bits, 10 check bits, then the fixed mask 0x5412. */
export function formatBits(level: Level, mask: Mask): number {
  const data = (LEVEL_BITS[level] << 3) | mask
  let remainder = data
  for (let i = 0; i < 10; i++) remainder = (remainder << 1) ^ ((remainder >> 9) * 0x537)
  return ((data << 10) | remainder) ^ 0x5412
}
