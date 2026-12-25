/** The logo of figure 7: where it may lie, what a reader makes of the code under it, and which words that gets. */
import { logoSquares, scanVerdict, type DamageReport, type Point } from './damage'
import type { DecodeResult, Located } from './decode'
import type { QrCode } from './encode'
import type { Modules } from './grid'

/** A square card on the code. It is kept as a share of the code's width, so that it means the same at every level. */
export interface Logo {
  /** Per cent of the code's width. */
  width: number
  /** Its middle, in fractions of the code's width from the top left corner. */
  centre: Point
}

/** The nearest middle at which a logo of this width lies wholly on the code. */
export function holdLogo({ width, centre }: Logo): Point {
  const half = width / 200
  const hold = (at: number) => Math.min(1 - half, Math.max(half, at))
  return { x: hold(centre.x), y: hold(centre.y) }
}

/** The squares it covers on a code of this size: those whose middle it hides, which is where a reader looks. */
export const logoCover = (size: number, { width, centre }: Logo) =>
  logoSquares(size, { x: centre.x * size, y: centre.y * size }, (width / 100) * size)

/** The verdict of figure 7. `neither` is a code that can't be found, and couldn't be read if it were. */
export type LogoVerdict = 'scans' | 'not-found' | 'beyond-repair' | 'neither'

export interface LogoAnswers {
  /** Whether a reader finds the code. */
  found: boolean
  /** How many of the three corner markers it can't find. */
  lost: number
  /** Whether the message survives, asked as if the code had been found. */
  read: boolean
  verdict: LogoVerdict
}

/**
 * The two answers of figure 7, which `scanVerdict` alone can't give: it stops at a code that is not found, and so never
 * says whether the message under it is sound.
 *
 * A code under a logo that is found and not read is always beyond repair, and one that is neither found nor read has a
 * block past its limit too. Both hold for every logo that figure 7 can draw, which tests/qr/essay.test.ts tries one by one.
 *
 * @param located `canLocate` of the covered code
 * @param decoded `decode` of the covered code
 */
export function logoAnswers(
  code: Pick<QrCode, 'level' | 'mask' | 'blocks'>,
  located: Located,
  decoded: DecodeResult,
): LogoAnswers {
  const { found, topLeft, topRight, bottomLeft } = located
  const read = scanVerdict(code, { ...located, found: true }, decoded) === 'scans'
  return {
    found,
    lost: [topLeft, topRight, bottomLeft].filter((isThere) => !isThere).length,
    read,
    verdict: found ? (read ? 'scans' : 'beyond-repair') : read ? 'not-found' : 'neither',
  }
}

/**
 * What there is to hatch and cross out on the drawing: a lost marker of which something still shows. One that the logo
 * hides whole counts as there, because nothing of it is left to draw on.
 *
 * @param damaged the covered code
 */
export function lostInSight(located: Located, damaged: Modules): Located {
  const size = Math.sqrt(damaged.length)
  const isBare = (top: number, left: number) =>
    Array.from({ length: 49 }, (_, i) => damaged[(top + Math.floor(i / 7)) * size + left + (i % 7)]).every((dark) => !dark)
  return {
    found: located.found,
    topLeft: located.topLeft || isBare(0, 0),
    topRight: located.topRight || isBare(0, size - 7),
    bottomLeft: located.bottomLeft || isBare(size - 7, 0),
  }
}

/** Which caption figure 7 shows. A key of `qrCodeFigure7.caption` in strings/en.ts. */
export type LogoCaption = 'level' | 'spared' | 'scans' | 'beyond' | 'lost' | 'lostSpared' | 'neither'

/**
 * The caption for the covered code of figure 7.
 * - `level`: the reader has just changed the level. It comes before the verdict, which its words give as well.
 * - `spared` and `lostSpared`: the logo has not broken a single byte.
 * - The other keys follow the verdict alone.
 *
 * @param report from `compareDamage`, for the same logo
 * @param afterLevelChange true from a change of level until the logo next changes
 */
export function logoCaption(
  verdict: LogoVerdict,
  { bytesChanged }: Pick<DamageReport, 'bytesChanged'>,
  afterLevelChange: boolean,
): LogoCaption {
  if (afterLevelChange) return 'level'
  switch (verdict) {
    case 'scans':
      return bytesChanged ? 'scans' : 'spared'
    case 'not-found':
      return bytesChanged ? 'lost' : 'lostSpared'
    case 'beyond-repair':
      return 'beyond'
    case 'neither':
      return 'neither'
  }
}
