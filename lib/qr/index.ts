/**
 * QR codes: an encoder, a decoder and a damage model for the essay "How a QR code survives damage".
 *
 *   import * as qr from '@/lib/qr'
 *
 * Byte mode only, versions 1 to 6, all four levels, checked against ISO/IEC 18004:2006. Everything is pure, nothing
 * throws on anything a reader can do, and no function returns words: identifiers such as `beyond-repair` are keys for
 * strings/en.ts.
 *
 * A drawing is a flat Uint8Array, 1 for dark. A square is a number, `row * size + col`. Roles, places, damage and
 * the placement path all use that number. Positions on the code are in squares from its top left corner, without the
 * light margin of 4 squares, which every figure must draw itself.
 *
 * What each figure asks for
 *
 * 1. Scratch the code. State: a level (H to begin with), the strokes as points, and a Set of damaged squares.
 *      code     = encode(address, { level })            version 3 at L and M, 4 at Q, 5 at H
 *      painting = scratchSquares(code.size, lastPoint, point, width), added to the Set
 *      damaged  = applyDamage(code.modules, set)
 *      found    = canLocate(damaged)                    also says which corner is lost
 *      read     = decode(damaged)
 *      verdict  = scanVerdict(code, found, read)
 *      report   = compareDamage(code, damaged)
 *      readouts = set.size, and report.worst: changed.length of limit
 *      caption  = scratchCaption(verdict, report, whether the last action changed the level), a key
 *    A new level is a new grid, so the old squares mean other places. The scratches stay on the sticker: keep the
 *    strokes as fractions of the sticker, light margin included, and repaint the Set from them at the new size.
 * 2. Find the parts. State: which of the six PARTS are on, and which switch the reader moved last.
 *      code    = encode(address, { level: 'M' }), then code.roles[square]; LAYER_OF groups the roles under the switches
 *      squares = squaresOfLayers(code.roles)            the squares of each part, to draw and to count
 *      caption = partsCaption(on, last), a key
 * 3. Spell it in squares. State: the text and the step.
 *      text   = plainText(input).text                   what the field keeps: plain characters, one byte each, up to 17
 *      stream = toBits(text)                            version 1, level L; ok: false carries the part that fits
 *      stream.parts[step] has the kind, the value, the character and the squares; stream.bits the bits
 *      stepOf(part) says at which of the five steps a part is laid; freshParts what the last action laid;
 *      gridAt(step, stream, code) the squares as they stand, for the drawing and for decode, which gives the verdict;
 *      spellingCaption(step, stream) the caption, a key
 *      placementPath(1) is the line the bits follow; encode(text, { version: 1, level: 'L' }) is the finished code,
 *      and applyMask(code.modules, code.mask, code.roles) the same grid before masking, which equals the stream.
 * 4. Corrupt a byte. State: the positions corrupted and the number of check bytes.
 *      block    = rsEncode(toBytes(words), checkCount)  message bytes, then check bytes
 *      received = corruptBytes(block, positions)        ignores positions past the end, so when the block gets
 *                                                       shorter, drop those before counting the errors
 *      result   = rsDecode(received, checkCount)        repaired bytes, which positions changed, the limit
 *      verdict  = repairOutcome(block, received, result)
 * 5. Spread the damage. State: where the scratch is, and interleaving on or off.
 *      code = encode(address, { level: 'H', mask: 6, interleave }), four blocks. Give the mask, or the two layouts may
 *      choose different ones. Colour by code.places[square].block.
 *      scratchSquares, applyDamage, compareDamage(...).blocks as in figure 1, and decode(damaged, { interleave })
 *      caption = spreadCaption(verdict, interleave), a key
 * 6. Pick a mask. State: a mask number.
 *      code   = encode(address, { level: 'M' }); code.mask is the encoder's choice
 *      eight  = compareMasks(code): the complete drawing and the four scores for each mask
 *      applyMask on an all-light drawing gives a mask's pattern; penalty and penaltyMarks score and point at a drawing
 * 7. Cover it with a logo. State: the logo's centre and side.
 *      logoSquares(code.size, centre, side), then as in figure 1.
 *
 * Timings: median of 2,000 runs in Node 22 on an Intel i7-14700HX, 25 December 2026. Expect a mid-range phone to be
 * several times slower.
 *      decode, version 5 level H, scratched             0.08 ms (99 in 100 under 0.25 ms)
 *      one pointer move of figure 1 at 5-H, all calls   0.09 ms
 *      encode at 5-H, choosing the mask                 1.2 ms, or 0.05 ms with the mask given
 *      compareMasks at 3-M                              0.65 ms
 *      toBits for 17 letters                            0.02 ms
 * So encode when the level or text changes, not on every pointer move.
 */
import type { Role } from './tables'

export * from './tables'
export { rsEncode, rsDecode, repairOutcome, corruptBytes, type RsResult, type RepairOutcome } from './reed-solomon'
export { placementPath, type Modules, type Place } from './grid'
export { applyMask, penalty, penaltyMarks, type Penalty, type PenaltyMark } from './mask'
export {
  encode,
  toBytes,
  compareMasks,
  type Block,
  type EncodeOptions,
  type EncodeResult,
  type MaskCandidate,
  type QrCode,
  type TooLong,
} from './encode'
export {
  plainText,
  toBits,
  type BitOptions,
  type BitPart,
  type BitPartKind,
  type BitStream,
  type PlainText,
} from './bits'
export {
  freshParts,
  gridAt,
  spellingCaption,
  stepOf,
  type Spelling,
  type SpellingCaption,
  type SpellingStep,
} from './spelling'
export {
  canLocate,
  decode,
  type BlockRepair,
  type DecodeDetails,
  type DecodeFailure,
  type DecodeOptions,
  type DecodeResult,
  type FormatCopy,
  type Located,
} from './decode'
export {
  applyDamage,
  compareDamage,
  logoSquares,
  scanVerdict,
  scratchCaption,
  scratchSquares,
  type BlockDamage,
  type DamageReport,
  type Point,
  type ScanVerdict,
  type ScratchCaption,
} from './damage'
export { spreadCaption, type SpreadCaption } from './spread'
export { maskCaption, maskVerdict, type MarkedRule, type MaskCaption, type MaskVerdict } from './pick-a-mask'
export { holdLogo, logoAnswers, logoCaption, logoCover, lostInSight, type Logo, type LogoAnswers, type LogoCaption, type LogoVerdict } from './logo'
export { byteFates, characterOf, corruptCaption, sendCorrupted, type ByteFate, type CorruptCaption } from './corrupt-a-byte'

/** The six layers figure 2 switches on and off, and `spare` for the seven squares left over. */
export type Layer = 'corners' | 'timing' | 'alignment' | 'format' | 'message' | 'check' | 'spare'

/**
 * Which layer a square belongs to, for figure 2. The light strip round a marker goes with the marker, and the always
 * dark square goes with the format strip it touches, although it carries no format information.
 */
export const LAYER_OF: Record<Role, Layer> = {
  finder: 'corners',
  separator: 'corners',
  timing: 'timing',
  alignment: 'alignment',
  format: 'format',
  dark: 'format',
  message: 'message',
  check: 'check',
  remainder: 'spare',
}

/** How many squares have each role, for figure 2's readouts. The counts add up to `size * size`. */
export function countRoles(roles: readonly Role[]): Record<Role, number> {
  const counts: Record<Role, number> = {
    finder: 0,
    separator: 0,
    timing: 0,
    alignment: 0,
    format: 0,
    dark: 0,
    message: 0,
    check: 0,
    remainder: 0,
  }
  for (const role of roles) counts[role]++
  return counts
}

/** The squares of each layer, for figure 2: what it draws, and how many there are. Together they are the whole code. */
export function squaresOfLayers(roles: readonly Role[]): Record<Layer, ReadonlySet<number>> {
  const squares = {
    corners: new Set<number>(),
    timing: new Set<number>(),
    alignment: new Set<number>(),
    format: new Set<number>(),
    message: new Set<number>(),
    check: new Set<number>(),
    spare: new Set<number>(),
  }
  roles.forEach((role, square) => squares[LAYER_OF[role]].add(square))
  return squares
}

/** The layers that have a switch in figure 2, in the order of its switches and its balloons. */
export const PARTS = ['corners', 'timing', 'alignment', 'format', 'message', 'check'] as const satisfies readonly Layer[]
export type Part = (typeof PARTS)[number]

/** Which caption figure 2 shows. A key of `qrCodeFigure2.caption` in strings/en.ts, where `on` has one for each part. */
export type PartsCaption = 'start' | 'on' | 'off' | 'all' | 'none'

/**
 * The caption for the code of figure 2.
 *
 * @param on the parts that are switched on
 * @param last the part whose switch the reader moved last, or null if none has been touched
 */
export function partsCaption(on: ReadonlySet<Part>, last: Part | null): PartsCaption {
  if (last === null) return 'start'
  if (on.size === 0) return 'none'
  if (on.size === PARTS.length) return 'all'
  return on.has(last) ? 'on' : 'off'
}
