/** Scratches, logos, and what they do to a code. Damage always turns squares light, as on a scuffed sticker. */
import { parseMessage, type DecodeResult, type Located } from './decode'
import type { QrCode } from './encode'
import { gridOf, type Modules } from './grid'

/**
 * A point on the code, in squares from its top left corner, not counting the light margin: x across, y down. The
 * middle of the top left square is (0.5, 0.5), and the far corner is (size, size). Fractions are welcome.
 */
export interface Point {
  x: number
  y: number
}

/** Squares whose centre passes a test, looking only inside a box. */
function squaresWhere(size: number, from: Point, to: Point, covered: (x: number, y: number) => boolean): number[] {
  const squares: number[] = []
  for (let row = Math.max(0, Math.floor(from.y)); row < Math.min(size, to.y); row++) {
    for (let col = Math.max(0, Math.floor(from.x)); col < Math.min(size, to.x); col++) {
      if (covered(col + 0.5, row + 0.5)) squares.push(row * size + col)
    }
  }
  return squares
}

/**
 * The squares under a straight scratch with round ends, for figure 5 and for each pointer move in figure 1, where
 * `from` is the last pointer position and `to` the new one. Collect them in a Set to build up damage.
 *
 * A square is hit when its centre is within half the width of the line. From a width of 1.5 up, every tap hits at
 * least one square. Parts outside the code hit nothing.
 *
 * @param size squares per side
 * @param width in squares
 */
export function scratchSquares(size: number, from: Point, to: Point, width: number): number[] {
  const reach = width / 2
  const dx = to.x - from.x
  const dy = to.y - from.y
  const lengthSquared = dx * dx + dy * dy
  return squaresWhere(
    size,
    { x: Math.min(from.x, to.x) - reach, y: Math.min(from.y, to.y) - reach },
    { x: Math.max(from.x, to.x) + reach, y: Math.max(from.y, to.y) + reach },
    (x, y) => {
      const along = lengthSquared ? ((x - from.x) * dx + (y - from.y) * dy) / lengthSquared : 0
      const nearest = Math.min(1, Math.max(0, along))
      return Math.hypot(x - from.x - nearest * dx, y - from.y - nearest * dy) <= reach
    },
  )
}

/**
 * The squares under a square logo, for figure 7. A square is hit when its centre is covered, so a logo with a whole
 * number of squares a side hits exactly that many rows and columns wherever it is dragged.
 *
 * @param size squares per side of the code
 * @param centre middle of the logo. The middle of the code is `{ x: size / 2, y: size / 2 }`.
 * @param side squares per side of the logo
 */
export function logoSquares(size: number, centre: Point, side: number): number[] {
  const from = { x: centre.x - side / 2, y: centre.y - side / 2 }
  const to = { x: from.x + side, y: from.y + side }
  return squaresWhere(size, from, to, (x, y) => x >= from.x && x < to.x && y >= from.y && y < to.y)
}

/** A copy of the drawing with these squares turned light. Used by figures 1, 5 and 7. */
export function applyDamage(modules: Modules, squares: Iterable<number>): Modules {
  const damaged = modules.slice()
  // A typed array ignores writes past its end.
  for (const square of squares) damaged[square] = 0
  return damaged
}

/** Damage to one block, counted against the original. */
export interface BlockDamage {
  /** Block number, from 0. */
  block: number
  /** Positions of the bytes that changed, message bytes first, ascending. Its length is the number to show. */
  changed: number[]
  /** Wrong bytes this block can repair. Above that the block is lost. */
  limit: number
  /** Bytes in the block, message and check together. */
  total: number
}

/** What damage did to a code, counted against the original. */
export interface DamageReport {
  /**
   * Squares that changed colour. For the number the reader painted, use the size of the Set of squares: about half
   * of those were light already and lost nothing.
   */
  squaresChanged: number
  /** Bytes that changed, over all blocks. */
  bytesChanged: number
  /** One entry per block, in order. */
  blocks: BlockDamage[]
  /** The block closest to its limit, or furthest past it. The first one on a tie. */
  worst: BlockDamage
  /** Wrong bits in each copy of the format information. A copy survives up to 3, and one copy is enough. */
  formatBitsChanged: [number, number]
}

/**
 * Counts what changed between a code and a damaged copy of it, for the readouts of figures 1, 5 and 7. "Worst block:
 * 5 of 7" is `worst.changed.length` of `worst.limit`. It holds for any change, not only squares turned light.
 *
 * @param code the undamaged code from `encode`
 * @param damaged the same drawing after `applyDamage`
 */
export function compareDamage(
  code: Pick<QrCode, 'version' | 'modules' | 'places' | 'blocks'>,
  damaged: Modules,
): DamageReport {
  const changed = code.blocks.map(() => new Set<number>())
  let squaresChanged = 0
  code.modules.forEach((dark, square) => {
    if (dark === damaged[square]) return
    squaresChanged++
    const place = code.places[square]
    if (place) changed[place.block]!.add(place.byte)
  })
  const blocks = code.blocks.map(({ message, check, limit }, block): BlockDamage => ({
    block,
    changed: [...changed[block]!].sort((a, b) => a - b),
    limit,
    total: message.length + check.length,
  }))
  const [first, second] = gridOf(code.version).format.map(
    (squares) => squares.filter((square) => code.modules[square] !== damaged[square]).length,
  )
  return {
    squaresChanged,
    bytesChanged: blocks.reduce((sum, block) => sum + block.changed.length, 0),
    blocks,
    // Every block of a code has the same limit, so the most changed bytes is the closest to it.
    worst: blocks.reduce((worst, block) => (block.changed.length > worst.changed.length ? block : worst)),
    formatBitsChanged: [first!, second!],
  }
}

/**
 * Whether a damaged code scans, and if not, what stops it first.
 * - `scans`: found, read, and the text is the original.
 * - `not-found`: a corner marker is gone, so a scanner never gets as far as reading.
 * - `format-unreadable`: found, but neither copy of the level and mask still says the right thing.
 * - `beyond-repair`: found, but at least one block has more wrong bytes than it can repair.
 * - `wrong-message`: every block claims to be repaired, and what comes out is not the original. Very rare here.
 */
export type ScanVerdict = 'scans' | 'not-found' | 'format-unreadable' | 'beyond-repair' | 'wrong-message'

/**
 * The verdict for figures 1, 5 and 7, from the two separate results. "Found" is `located.found`. "Read" is
 * `decoded.ok`, unless this returns `wrong-message`.
 *
 * Show this verdict, not `decoded.reason`. What is left of a scratched format strip can name another level and mask.
 * The decoder then cuts the bytes into the wrong blocks and reports those as beyond repair, while `compareDamage`
 * counts hardly any wrong bytes. This knows the original, so it blames the format strip.
 *
 * @param code the undamaged code, for comparison
 * @param located `canLocate` of the damaged drawing
 * @param decoded `decode` of the damaged drawing
 */
export function scanVerdict(
  code: Pick<QrCode, 'level' | 'mask' | 'blocks'>,
  located: Located,
  decoded: DecodeResult,
): ScanVerdict {
  if (!located.found) return 'not-found'
  if (!decoded.messageBytes) {
    const formatKnown = decoded.formatCopies.some(({ level, mask }) => level === code.level && mask === code.mask)
    return formatKnown ? 'beyond-repair' : 'format-unreadable'
  }
  // Texts, not bytes: a block that is valid with many check bytes is valid with fewer too, so a code misread as a
  // weaker level can still give the right text, followed by other padding.
  const original = parseMessage(code.blocks.flatMap((block) => block.message))
  return decoded.ok && original.ok && decoded.text === original.text ? 'scans' : 'wrong-message'
}

/** Which caption figure 1 shows. A key of `qrCodeFigure1.caption` in strings/en.ts. */
export type ScratchCaption = 'scans' | 'lastRepair' | 'beyond' | 'notFound' | 'format' | 'wrong' | 'level'

/**
 * The caption for the scratched code of figure 1.
 * - `level`: the reader has just changed the level. It comes before the verdict, which its words give as well.
 * - `lastRepair`: it scans, and at least one block has used every repair it can make.
 * - The other keys follow the verdict alone.
 *
 * @param verdict from `scanVerdict`
 * @param report from `compareDamage`, for the same damage
 * @param afterLevelChange true from a change of level until the next scratch
 */
export function scratchCaption(
  verdict: ScanVerdict,
  { worst }: Pick<DamageReport, 'worst'>,
  afterLevelChange: boolean,
): ScratchCaption {
  if (afterLevelChange) return 'level'
  switch (verdict) {
    case 'scans':
      return worst.changed.length === worst.limit ? 'lastRepair' : 'scans'
    case 'not-found':
      return 'notFound'
    case 'format-unreadable':
      return 'format'
    case 'beyond-repair':
      return 'beyond'
    case 'wrong-message':
      return 'wrong'
  }
}
