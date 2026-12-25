/** From text to a finished code. Byte mode only. Source: ISO/IEC 18004:2006, clauses 6.4 to 6.9. */
import { formatBits, gridOf, layoutOf, type Modules, type Place } from './grid'
import { applyMask, penalty, type Penalty } from './mask'
import { rsEncode } from './reed-solomon'
import { MASKS, VERSIONS, versionInfo, type Level, type Mask, type Role, type Version } from './tables'

/** One block: some message bytes and the check bytes that protect them, and nothing else. */
export interface Block {
  /** Message bytes, header and padding included. */
  message: readonly number[]
  check: readonly number[]
  /** Wrong bytes this block can repair, wherever they are. */
  limit: number
}

/** A finished code, with everything the figures draw or count. */
export interface QrCode {
  version: Version
  level: Level
  /** The mask in use: the one asked for, or the one with the lowest penalty. */
  mask: Mask
  /** False only for figure 5's non-standard layout, which needs the same switch in `decode`. */
  interleave: boolean
  /** Squares per side. */
  size: number
  /** The drawing. Square number is `row * size + col`. */
  modules: Modules
  /** What each square is for, by square number. */
  roles: readonly Role[]
  /** Which byte of which block each message or check square belongs to, by square number. Null for the rest. */
  places: readonly (Place | null)[]
  /** Shorter blocks first, as the standard orders them. */
  blocks: readonly Block[]
}

/** The text needs more bytes than the version and level hold. */
export interface TooLong {
  ok: false
  reason: 'too-long'
  /** UTF-8 bytes in the text. */
  byteCount: number
  /** UTF-8 bytes that fit. */
  capacity: number
  /** The start of the text, cut after the last whole character that fits. */
  fitting: string
}

/** What `encode` returns. Check `ok` before using the code. */
export type EncodeResult = ({ ok: true } & QrCode) | TooLong

/** Choices for `encode`. All are optional. */
export interface EncodeOptions {
  /** Protection level. Default M. */
  level?: Level
  /** Use exactly this version. Leave it out to get the smallest that holds the text. */
  version?: Version
  /** The smallest version to consider when `version` is left out. Default 1. */
  minVersion?: Version
  /** Force a mask. Leave it out to get the one with the lowest penalty. */
  mask?: Mask
  /** Shuffle the bytes of the blocks together, as the standard does. Default true. Figure 5 turns it off. */
  interleave?: boolean
}

const encoder = new TextEncoder()

/** The UTF-8 bytes of a text. ASCII characters take 1 each, most accented letters 2, most emoji 4 or more. */
export const toBytes = (text: string): Uint8Array => encoder.encode(text)

/** Says why a text does not fit, or returns null when it does. */
export function tooLong(text: string, capacity: number): TooLong | null {
  const byteCount = toBytes(text).length
  if (byteCount <= capacity) return null
  let fitting = ''
  let used = 0
  for (const character of text) {
    used += toBytes(character).length
    if (used > capacity) break
    fitting += character
  }
  return { ok: false, reason: 'too-long', byteCount, capacity, fitting }
}

/** Header, text, terminator and padding: exactly the message bytes of a version and level. The text must fit. */
export function messageBytes(text: string, version: Version, level: Level): number[] {
  const bytes = toBytes(text)
  // Mode 0100, 8 bits of length, the text and the terminator 0000 always end on a whole byte, since 4 + 8 + 4 = 16.
  const nibbles = [4, bytes.length >> 4, bytes.length & 15, ...Array.from(bytes).flatMap((b) => [b >> 4, b & 15]), 0]
  const message: number[] = []
  for (let i = 0; i < nibbles.length; i += 2) message.push((nibbles[i]! << 4) | nibbles[i + 1]!)
  const total = versionInfo(version, level).messageBytes
  for (let pad = 0xec; message.length < total; pad ^= 0xec ^ 0x11) message.push(pad)
  return message
}

/** Cuts the message bytes into blocks and adds each block's check bytes. */
export function toBlocks(message: readonly number[], version: Version, level: Level): Block[] {
  const { messagePerBlock, checkPerBlock, limit } = versionInfo(version, level)
  let from = 0
  return messagePerBlock.map((count) => {
    const part = message.slice(from, (from += count))
    return { message: part, check: Array.from(rsEncode(part, checkPerBlock).subarray(count)), limit }
  })
}

/** Writes both copies of the format information into a drawing, in place. */
function writeFormat(modules: Modules, version: Version, level: Level, mask: Mask): Modules {
  const bits = formatBits(level, mask)
  for (const copy of gridOf(version).format) copy.forEach((square, bit) => (modules[square] = (bits >> bit) & 1))
  return modules
}

/** One of the eight ways to draw a code. */
export interface MaskCandidate {
  mask: Mask
  /** The complete drawing with this mask, its format strips included. */
  modules: Modules
  penalty: Penalty
}

/**
 * The same message drawn with each of the eight masks, in order, with its scores, for figure 6. The encoder's own
 * choice is the lowest `penalty.total`, and the lowest number on a tie: that is `code.mask` when `encode` was called
 * without a mask.
 */
export function compareMasks(code: Pick<QrCode, 'modules' | 'mask' | 'roles' | 'version' | 'level'>): MaskCandidate[] {
  const bare = applyMask(code.modules, code.mask, code.roles)
  return MASKS.map((mask) => {
    const modules = writeFormat(applyMask(bare, mask, code.roles), code.version, code.level, mask)
    return { mask, modules, penalty: penalty(modules) }
  })
}

/** Builds a code from ready-made message bytes. The tests feed it the published vectors that are not byte mode. */
export function encodeMessageBytes(
  message: readonly number[],
  version: Version,
  level: Level,
  { mask, interleave = true }: Pick<EncodeOptions, 'mask' | 'interleave'> = {},
): QrCode {
  const { size, fixed } = gridOf(version)
  const { roles, places } = layoutOf(version, level, interleave)
  const blocks = toBlocks(message, version, level)
  const bytes = blocks.map((block) => [...block.message, ...block.check])
  const bare = fixed.map((dark, square) => {
    const place = places[square]
    return place ? (bytes[place.block]![place.byte]! >> (7 - place.bit)) & 1 : dark
  })

  const draw = (chosen: Mask) => writeFormat(applyMask(bare, chosen, roles), version, level, chosen)
  if (mask === undefined) {
    const candidates = compareMasks({ modules: draw(0), mask: 0, roles, version, level })
    mask = candidates.reduce((best, next) => (next.penalty.total < best.penalty.total ? next : best)).mask
  }
  return { version, level, mask, interleave, size, modules: draw(mask), roles, places, blocks }
}

/**
 * Draws a text as a QR code, for figures 1, 2, 5, 6 and 7 and for the grid under figure 3. The text is stored as
 * UTF-8. Never throws: a text that is too long comes back as `ok: false` with the part that would have fitted.
 *
 * The essay's address, https://canvas.aftabalam.tech/qr-code, is 37 bytes. Left to choose, `encode` draws it at
 * version 3 for L and M, 4 for Q and 5 for H.
 */
export function encode(text: string, options: EncodeOptions = {}): EncodeResult {
  const { level = 'M', version, minVersion = 1, mask, interleave } = options
  const allowed = version ? [version] : VERSIONS.filter((candidate) => candidate >= minVersion)
  const capacities = allowed.map((candidate) => versionInfo(candidate, level).capacity)
  const refusal = tooLong(text, Math.max(...capacities))
  if (refusal) return refusal
  const chosen = allowed[capacities.findIndex((capacity) => !tooLong(text, capacity))]!
  return { ok: true, ...encodeMessageBytes(messageBytes(text, chosen, level), chosen, level, { mask, interleave }) }
}
