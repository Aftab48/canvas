/**
 * Sizes, block counts and check bytes for versions 1 to 6, and the types the whole library shares.
 * Source: ISO/IEC 18004:2006, Tables 1, 7, 9 and E.1.
 */

/** Protection level, weakest first in `LEVELS`: L, M, Q, H repair about 7, 15, 25 and 30 per cent of the bytes. */
export type Level = 'L' | 'M' | 'Q' | 'H'
/** The size class of a code. Each step up adds four squares a side. This library stops at 6. */
export type Version = 1 | 2 | 3 | 4 | 5 | 6
/** One of the eight mask patterns. */
export type Mask = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7

/**
 * What a square is for.
 * - `finder`: a corner marker, 7 by 7. `separator`: the light strip that sets it apart.
 * - `timing`: the two dotted lines. `alignment`: the small marker near the fourth corner (none in version 1).
 * - `format`: the level and mask, written twice. `dark`: the one square that is always dark, beside the second copy.
 * - `message`, `check`: a bit of a message byte (header and padding included) or of a check byte.
 * - `remainder`: a spare square that belongs to no byte.
 */
export type Role =
  'finder' | 'separator' | 'timing' | 'alignment' | 'format' | 'dark' | 'message' | 'check' | 'remainder'

/** The four levels, weakest first. */
export const LEVELS = ['L', 'M', 'Q', 'H'] as const satisfies readonly Level[]
/** The six versions, smallest first. */
export const VERSIONS = [1, 2, 3, 4, 5, 6] as const satisfies readonly Version[]
/** The eight mask numbers. */
export const MASKS = [0, 1, 2, 3, 4, 5, 6, 7] as const satisfies readonly Mask[]

/** Check bytes per block, then [how many blocks, message bytes in each]. Shorter blocks come first. */
type Row = readonly [check: number, ...groups: (readonly [count: number, message: number])[]]

const TABLE_9: Record<Version, Record<Level, Row>> = {
  1: { L: [7, [1, 19]], M: [10, [1, 16]], Q: [13, [1, 13]], H: [17, [1, 9]] },
  2: { L: [10, [1, 34]], M: [16, [1, 28]], Q: [22, [1, 22]], H: [28, [1, 16]] },
  3: { L: [15, [1, 55]], M: [26, [1, 44]], Q: [18, [2, 17]], H: [22, [2, 13]] },
  4: { L: [20, [1, 80]], M: [18, [2, 32]], Q: [26, [2, 24]], H: [16, [4, 9]] },
  5: { L: [26, [1, 108]], M: [24, [2, 43]], Q: [18, [2, 15], [2, 16]], H: [22, [2, 11], [2, 12]] },
  6: { L: [18, [2, 68]], M: [16, [4, 27]], Q: [24, [4, 19]], H: [28, [4, 15]] },
}

/** Everything fixed by a version and a level, before any text is involved. */
export interface VersionInfo {
  version: Version
  level: Level
  /** Squares per side: 21, 25, 29, 33, 37 or 41. */
  size: number
  /** Message and check bytes together. */
  totalBytes: number
  /** Message bytes over all blocks, header and padding included. */
  messageBytes: number
  /** Message bytes in each block. The length of the list is the number of blocks. */
  messagePerBlock: readonly number[]
  /** Check bytes in each block, the same for all of them. */
  checkPerBlock: number
  /** Wrong bytes each block can repair, wherever they are. */
  limit: number
  /** The longest text that fits, in UTF-8 bytes. */
  capacity: number
}

/** Squares per side of a version. */
export const sizeOf = (version: Version): number => 17 + 4 * version

/**
 * How many wrong bytes a block with this many check bytes can repair: half, rounded down.
 * The standard rates 1-L, 1-M and 2-L one lower and keeps the spare for noticing damage (Table 9, note b).
 * Every decoder tried repairs the full half, and so does this one.
 */
export const repairLimit = (checkCount: number): number => Math.floor(checkCount / 2)

/** Looks up a version and level. Figure 1 can use it to say how many squares a level costs. */
export function versionInfo(version: Version, level: Level): VersionInfo {
  const [checkPerBlock, ...groups] = TABLE_9[version][level]
  const messagePerBlock = groups.flatMap(([count, message]) => Array<number>(count).fill(message))
  const messageBytes = messagePerBlock.reduce((sum, bytes) => sum + bytes, 0)
  return {
    version,
    level,
    size: sizeOf(version),
    totalBytes: messageBytes + checkPerBlock * messagePerBlock.length,
    messageBytes,
    messagePerBlock,
    checkPerBlock,
    limit: repairLimit(checkPerBlock),
    // The header is 4 bits of mode and 8 of length, and the last 4 bits are always the terminator.
    capacity: messageBytes - 2,
  }
}
