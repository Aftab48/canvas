/**
 * From a drawing back to text, the way a scanner reads it once the picture is straight, plus the test for whether a
 * scanner could find the code at all. Source: ISO/IEC 18004:2006, clause 11 and Annex C.
 */
import { formatBits, gridOf, layoutOf, versionOf, type Modules } from './grid'
import { flips } from './mask'
import { rsDecode } from './reed-solomon'
import { LEVELS, MASKS, versionInfo, type Level, type Mask, type Version } from './tables'

/** Which corner markers a scanner can still recognise. */
export interface Located {
  /** All three pass. */
  found: boolean
  topLeft: boolean
  topRight: boolean
  bottomLeft: boolean
}

const RATIO = [1, 0, 1, 1, 1, 0, 1]

/**
 * Looks for the three corner markers, for figures 1 and 7. A marker passes when its middle row and its middle column
 * both still read dark, light, dark, light, dark in the ratio 1:1:3:1:1. Damage elsewhere in the marker does not
 * matter to this test.
 *
 * A pass means enough survives to find the code, not that every phone will. A fail means this simple test cannot find
 * it, not that no scanner could. Never throws. It looks at the corners alone: whether the grid is a size this library
 * can read is for `decode` to say.
 */
export function canLocate(modules: Modules): Located {
  const size = Math.sqrt(modules.length)
  const passes = (top: number, left: number) =>
    RATIO.every(
      (dark, i) => modules[(top + 3) * size + left + i] === dark && modules[(top + i) * size + left + 3] === dark,
    )
  const topLeft = passes(0, 0)
  const topRight = passes(0, size - 7)
  const bottomLeft = passes(size - 7, 0)
  return { found: topLeft && topRight && bottomLeft, topLeft, topRight, bottomLeft }
}

/** One of the two copies of the format information, as read. */
export interface FormatCopy {
  /** Bits that differ from the nearest valid pattern. Up to 3 can be repaired. */
  wrongBits: number
  /** The level and mask it names, or null when more than 3 bits are wrong. */
  level: Level | null
  mask: Mask | null
}

/** What the decoder did with one block. */
export interface BlockRepair {
  /** False when the block has more wrong bytes than it can repair. */
  ok: boolean
  /** Positions of the repaired bytes in the block, message bytes first. Empty when the block could not be repaired. */
  repaired: number[]
  /** Wrong bytes this block can repair. */
  limit: number
}

/**
 * Why a code could not be read.
 * - `not-a-symbol`: the number of squares does not match any version from 1 to 6.
 * - `format-unreadable`: both copies of the format information have more than 3 wrong bits, so the level and the mask
 *   are unknown, however healthy the rest is.
 * - `beyond-repair`: at least one block has more wrong bytes than its check bytes can repair.
 * - `unsupported-mode`: the bytes were recovered, but the message is not in byte mode.
 * - `bad-length`: the bytes were recovered, but the length field claims more text than there is room for.
 */
export type DecodeFailure =
  'not-a-symbol' | 'format-unreadable' | 'beyond-repair' | 'unsupported-mode' | 'bad-length'

/** What the decoder learned on the way, whether or not it got to the end. */
export interface DecodeDetails {
  /** Null only for `not-a-symbol`. */
  version: Version | null
  /** From the format information. Null when neither copy could be read. */
  level: Level | null
  mask: Mask | null
  /** The copy around the top left marker, then the one split between the other two. Empty for `not-a-symbol`. */
  formatCopies: FormatCopy[]
  /** One entry per block, or empty when decoding stopped before the blocks. */
  blocks: BlockRepair[]
  /** The message bytes after repair, header and padding included. Null unless every block was repaired. */
  messageBytes: number[] | null
}

/** What `decode` returns. */
export type DecodeResult = ({ ok: true; text: string } | { ok: false; reason: DecodeFailure }) & DecodeDetails

/** Choices for `decode`. */
export interface DecodeOptions {
  /** Pass false for a code drawn with `interleave: false`. Default true, as in every real code. */
  interleave?: boolean
}

const FORMATS = LEVELS.flatMap((level) => MASKS.map((mask) => ({ level, mask, bits: formatBits(level, mask) })))

function bitCount(value: number): number {
  let count = 0
  for (; value; value &= value - 1) count++
  return count
}

function readFormat(modules: Modules, squares: readonly number[]): FormatCopy {
  const read = squares.reduce((bits, square, bit) => bits | (modules[square]! << bit), 0)
  let nearest = FORMATS[0]!
  let wrongBits = 15
  for (const format of FORMATS) {
    const distance = bitCount(read ^ format.bits)
    if (distance < wrongBits) [nearest, wrongBits] = [format, distance]
  }
  return wrongBits <= 3
    ? { wrongBits, level: nearest.level, mask: nearest.mask }
    : { wrongBits, level: null, mask: null }
}

function readBlocks(modules: Modules, version: Version, level: Level, mask: Mask, interleave: boolean) {
  const { size, path } = gridOf(version)
  const { messagePerBlock, checkPerBlock } = versionInfo(version, level)
  const received = messagePerBlock.map((message) => new Uint8Array(message + checkPerBlock))
  layoutOf(version, level, interleave).order.forEach(({ block, byte }, turn) => {
    let value = 0
    for (let step = turn * 8; step < turn * 8 + 8; step++) {
      const square = path[step]!
      value = (value << 1) | (modules[square]! ^ Number(flips(mask, Math.floor(square / size), square % size)))
    }
    received[block]![byte] = value
  })
  const results = received.map((block) => rsDecode(block, checkPerBlock))
  return {
    blocks: results.map(({ ok, changed, limit }): BlockRepair => ({ ok, repaired: changed, limit })),
    messageBytes: results.every(({ ok }) => ok)
      ? results.flatMap(({ bytes }, i) => Array.from(bytes.subarray(0, messagePerBlock[i])))
      : null,
  }
}

const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })

/** UTF-8 if the bytes are valid UTF-8, otherwise the standard's own default, ISO/IEC 8859-1. */
function toText(bytes: Uint8Array): string {
  try {
    return utf8.decode(bytes)
  } catch {
    return String.fromCharCode(...bytes)
  }
}

/** Reads the header and the text. Byte mode stretches only, one after another until the terminator. */
export function parseMessage(message: readonly number[]): { ok: true; text: string } | { ok: false; reason: DecodeFailure } {
  const total = message.length * 8
  let at = 0
  const take = (count: number) => {
    let value = 0
    for (const end = at + count; at < end; at++) value = (value << 1) | ((message[at >> 3]! >> (7 - (at & 7))) & 1)
    return value
  }
  const text: number[] = []
  while (at + 4 <= total) {
    const mode = take(4)
    if (mode === 0) break
    if (mode !== 4) return { ok: false, reason: 'unsupported-mode' }
    if (at + 8 > total) return { ok: false, reason: 'bad-length' }
    const count = take(8)
    if (at + count * 8 > total) return { ok: false, reason: 'bad-length' }
    for (let i = 0; i < count; i++) text.push(take(8))
  }
  return { ok: true, text: toText(Uint8Array.from(text)) }
}

/**
 * Reads a code, for figures 1, 5 and 7: format information, mask, bytes, blocks, repair, text. Never throws. It does
 * not check whether a scanner could find the code; `canLocate` does that, and a code must pass both to scan.
 *
 * `ok: true` means the decoder is satisfied, not that the text is right. Past its limit a block can, very rarely, be
 * repaired into a different valid block. `scanVerdict` compares with the original.
 *
 * It starts with the format copy that needs fewer repairs. When the two copies name different formats and that one
 * leads nowhere, it tries the other. So, false repairs aside, a code with every block within its limit and one format
 * copy within 3 wrong bits is read. The standard's own order is simpler: the copy round the top left marker, then the
 * other if that fails (clause 11 j). This departs from it so that a misread copy cannot win over a sound one. Fast
 * enough for every pointer move: see the timings in index.ts.
 */
export function decode(modules: Modules, { interleave = true }: DecodeOptions = {}): DecodeResult {
  const version = versionOf(modules)
  const details: DecodeDetails = { version, level: null, mask: null, formatCopies: [], blocks: [], messageBytes: null }
  if (!version) return { ok: false, reason: 'not-a-symbol', ...details }

  details.formatCopies = gridOf(version).format.map((squares) => readFormat(modules, squares))
  const candidates = [...details.formatCopies].sort((a, b) => a.wrongBits - b.wrongBits)
  let best: DecodeDetails | null = null
  for (const { level, mask } of candidates) {
    if (level === null || mask === null || (best?.level === level && best.mask === mask)) continue
    const attempt: DecodeDetails = { ...details, level, mask, ...readBlocks(modules, version, level, mask, interleave) }
    if (attempt.messageBytes) return { ...parseMessage(attempt.messageBytes), ...attempt }
    best ??= attempt
  }
  return best ? { ok: false, reason: 'beyond-repair', ...best } : { ok: false, reason: 'format-unreadable', ...details }
}
