/** The bit stream with every part labelled, and the rule for what may be typed, for figure 3. */
import { messageBytes, toBlocks, toBytes, tooLong, type TooLong } from './encode'
import { gridOf, layoutOf } from './grid'
import { versionInfo, type Level, type Version } from './tables'

/**
 * What a stretch of bits is for, in the order they come.
 * - `mode`: 4 bits, always 0100 for bytes. `length`: 8 bits, the number of UTF-8 bytes in the text.
 * - `character`: 8 bits, one byte of the text. A character outside ASCII has several of these in a row.
 * - `terminator`: 4 zero bits. `padding`: bytes that fill the space left over, 236 and 17 in turn.
 * - `check`: one check byte. `remainder`: 7 zero bits for the spare squares, in versions 2 to 6 only.
 */
export type BitPartKind = 'mode' | 'length' | 'character' | 'terminator' | 'padding' | 'check' | 'remainder'

/** One labelled stretch of the bit stream: a step in figure 3. */
export interface BitPart {
  kind: BitPartKind
  /** Position of its first bit in `bits`. */
  start: number
  /** How many bits: 4, 8 or, for the remainder, 7. */
  length: number
  /** The bits read as a number, 0 to 255. */
  value: number
  /** The character this byte belongs to. Null unless `kind` is `character`. */
  character: string | null
  /** Which character of the text that is, from 0. Null unless `kind` is `character`. */
  characterIndex: number | null
  /** The squares that hold these bits, in the same order. */
  squares: number[]
}

/** A text as labelled bits. */
export interface BitStream {
  ok: true
  version: Version
  level: Level
  /** UTF-8 bytes in the text, which is what the length field counts and what has to fit. */
  byteCount: number
  /** Characters in the text, by Unicode code point. Equal to `byteCount` for ASCII and smaller otherwise. */
  characterCount: number
  /** The longest text that fits, in UTF-8 bytes: 17 at version 1, level L. */
  capacity: number
  /** Every bit, 0 or 1: the message bytes, then the check bytes, then the remainder. Not masked. */
  bits: Uint8Array
  /** The same bits cut into labelled parts, with no gaps between them. */
  parts: BitPart[]
}

/** Choices for `toBits`. Defaults: version 1, level L, which is what figure 3 uses. */
export interface BitOptions {
  version?: Version
  level?: Level
}

/**
 * Spells a text in bits, for figure 3. Never throws: a text that is too long comes back as `ok: false`, with the part
 * that would have fitted in `fitting`, so an input can clip a long paste.
 *
 * Text is counted in UTF-8 bytes, not letters. Seventeen ASCII characters fill version 1 at level L. "é" takes 2
 * bytes, "₹" 3 and most emoji 4 or more, so fewer of those fit.
 *
 * The bits are not masked yet. A drawing that shows them as they are has 1 for dark. The finished code from `encode`
 * has the mask on top, which `applyMask` removes.
 */
export function toBits(text: string, { version = 1, level = 'L' }: BitOptions = {}): BitStream | TooLong {
  const { capacity, messageBytes: messageTotal } = versionInfo(version, level)
  const refusal = tooLong(text, capacity)
  if (refusal) return refusal

  const { path } = gridOf(version)
  const message = messageBytes(text, version, level)
  const blocks = toBlocks(message, version, level)
  // Where each bit of the stream lands, once the blocks have been shuffled together.
  const squareOf = blocks.map((block) => Array<number>((block.message.length + block.check.length) * 8))
  layoutOf(version, level, true).order.forEach(({ block, byte }, turn) => {
    for (let bit = 0; bit < 8; bit++) squareOf[block]![byte * 8 + bit] = path[turn * 8 + bit]!
  })
  const total = blocks.reduce((sum, block) => sum + block.message.length + block.check.length, 0)
  const spare = path.slice(total * 8)
  const squares = [
    ...blocks.flatMap((block, i) => squareOf[i]!.slice(0, block.message.length * 8)),
    ...blocks.flatMap((block, i) => squareOf[i]!.slice(block.message.length * 8)),
    ...spare,
  ]
  const bits = new Uint8Array(path.length)
  ;[...message, ...blocks.flatMap((block) => block.check)].forEach((byte, i) => {
    for (let bit = 0; bit < 8; bit++) bits[i * 8 + bit] = (byte >> (7 - bit)) & 1
  })

  const parts: BitPart[] = []
  let start = 0
  const add = (kind: BitPartKind, length: number, character: string | null = null, characterIndex: number | null = null) => {
    const end = start + length
    const value = bits.subarray(start, end).reduce((sum, bit) => sum * 2 + bit, 0)
    parts.push({ kind, start, length, value, character, characterIndex, squares: squares.slice(start, end) })
    start = end
  }

  add('mode', 4)
  add('length', 8)
  const characters = Array.from(text)
  characters.forEach((character, index) => toBytes(character).forEach(() => add('character', 8, character, index)))
  add('terminator', 4)
  while (start < messageTotal * 8) add('padding', 8)
  while (start < total * 8) add('check', 8)
  if (spare.length) add('remainder', spare.length)

  return {
    ok: true,
    version,
    level,
    byteCount: toBytes(text).length,
    characterCount: characters.length,
    capacity,
    bits,
    parts,
  }
}

/** What `plainText` made of a typed or pasted text. */
export interface PlainText {
  /** Codes 32 to 126 only, one byte each, and never more than fit in version 1 at level L. */
  text: string
  /** Whether a character had to be left out because it is not plain. Cutting a long text to size does not count. */
  dropped: boolean
}

/**
 * The cleaning rule for figure 3's text field: plain Latin letters, digits, punctuation and spaces, at most 17.
 * Phones put in curly quotes, long dashes, one-character ellipses and odd spaces by themselves, so those become their
 * plain forms. Everything else is left out, and only then is the text cut. `toBits` always accepts the result.
 */
export function plainText(input: string): PlainText {
  const typed = input
    .replace(/[\u2018-\u201b]/g, "'")
    .replace(/[\u201c-\u201f]/g, '"')
    .replace(/[\u2012-\u2015]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\t\p{Zs}]/gu, ' ')
  const plain = typed.replace(/[^ -~]/g, '')
  return { text: plain.slice(0, versionInfo(1, 'L').capacity), dropped: plain !== typed }
}
