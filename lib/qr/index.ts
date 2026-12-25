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
 * 2. Find the parts. State: which layers are on.
 *      code = encode(address, { level: 'M' }), then code.roles[square]; LAYER_OF groups roles under the six switches;
 *      countRoles(code.roles) has the number of squares of each.
 * 3. Spell it in squares. State: the text and the step.
 *      text   = plainText(input).text                   what the field keeps: plain characters, one byte each, up to 17
 *      stream = toBits(text)                            version 1, level L; ok: false carries the part that fits
 *      stream.parts[step] has the kind, the value, the character and the squares; stream.bits the bits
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
export { holdLogo, logoAnswers, logoCaption, logoCover, lostInSight, type Logo, type LogoAnswers, type LogoCaption, type LogoVerdict } from './logo'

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
