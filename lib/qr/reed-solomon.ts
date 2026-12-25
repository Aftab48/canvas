/**
 * Reed-Solomon over the 256-element field, as ISO/IEC 18004:2006 clause 6.5.2 and Annex A define it:
 * the field is built on x^8 + x^4 + x^3 + x^2 + 1 and the generator's roots start at the zeroth power.
 */
import { createRandom } from '../random'
import { repairLimit } from './tables'

const EXP = new Uint8Array(510)
const LOG = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x
  LOG[x] = i
  x <<= 1
  if (x & 0x100) x ^= 0x11d
}

const multiply = (a: number, b: number) => (a && b ? EXP[LOG[a]! + LOG[b]!]! : 0)
const divide = (a: number, b: number) => (a ? EXP[LOG[a]! + 255 - LOG[b]!]! : 0)
/** Value of a polynomial at x, constant term first. */
const evaluate = (polynomial: readonly number[], x: number) =>
  polynomial.reduceRight((sum, coefficient) => multiply(sum, x) ^ coefficient, 0)

const generators = new Map<number, number[]>()

/** The generator polynomial for n check bytes, highest power first, without its leading 1. */
function generator(n: number): number[] {
  const known = generators.get(n)
  if (known) return known
  let g: number[] = [1]
  for (let i = 0; i < n; i++) {
    const longer: number[] = [...g, 0]
    g.forEach((coefficient, at) => (longer[at + 1]! ^= multiply(coefficient, EXP[i]!)))
    g = longer
  }
  g.shift()
  generators.set(n, g)
  return g
}

/**
 * Adds check bytes to a message. Used by `encode` for every block, and by figure 4 directly.
 *
 * @param data message bytes, 0 to 255 each
 * @param checkCount check bytes to add, 0 or more
 * @returns the whole block: the message bytes unchanged, then `checkCount` check bytes. Corrupt a copy of this and
 * hand it to `rsDecode`.
 * @throws RangeError when the block would be longer than 255 bytes, which the field cannot address. No control in
 * the essay can reach that.
 */
export function rsEncode(data: ArrayLike<number>, checkCount: number): Uint8Array {
  if (data.length + checkCount > 255) throw new RangeError('A Reed-Solomon block holds at most 255 bytes')
  const block = new Uint8Array(data.length + checkCount)
  block.set(data)
  const g = generator(checkCount)
  const remainder = Array<number>(checkCount).fill(0)
  for (let i = 0; i < data.length; i++) {
    const factor = data[i]! ^ (remainder.shift() ?? 0)
    remainder.push(0)
    if (checkCount) g.forEach((coefficient, at) => (remainder[at]! ^= multiply(coefficient, factor)))
  }
  block.set(remainder.slice(0, checkCount), data.length)
  return block
}

/** What `rsDecode` made of a block. */
export interface RsResult {
  /** False when the decoder knows the block is damaged and cannot repair it. True is a claim, not a promise. */
  ok: boolean
  /** The repaired block, message then check bytes. When `ok` is false, the bytes exactly as received. */
  bytes: Uint8Array
  /** Positions in the block whose byte was changed, ascending. Empty when nothing was wrong or repair failed. */
  changed: number[]
  /** Wrong bytes this many check bytes can repair: half, rounded down. */
  limit: number
}

function syndromes(block: Uint8Array, count: number): number[] {
  return Array.from({ length: count }, (_, i) => block.reduce((sum, byte) => multiply(sum, EXP[i]!) ^ byte, 0))
}

/**
 * Finds and repairs wrong bytes. Used by `decode` for every block, and by figure 4 directly. Never throws.
 *
 * It repairs up to half as many bytes as there are check bytes. Past that it usually reports failure, but now and
 * then it lands on a different valid block and calls that a success: about 1 time in 20 for two wrong bytes against
 * two check bytes, 1 in 800 for three against four. With no check bytes it accepts anything. It cannot know, so
 * compare with the original through `repairOutcome`.
 *
 * @param received the whole block, message then check bytes, as `rsEncode` returns it
 * @param checkCount how many of those bytes, at the end, are check bytes
 */
export function rsDecode(received: ArrayLike<number>, checkCount: number): RsResult {
  const bytes = Uint8Array.from(received)
  const length = bytes.length
  const limit = repairLimit(checkCount)
  const failure: RsResult = { ok: false, bytes, changed: [], limit }
  if (checkCount > length || length > 255) return failure

  const s = syndromes(bytes, checkCount)
  if (s.every((value) => value === 0)) return { ok: true, bytes, changed: [], limit }

  // Berlekamp-Massey: the shortest polynomial whose roots point at the wrong bytes.
  let locator = [1]
  let previous = [1]
  let errors = 0
  let gap = 1
  let lastDelta = 1
  for (let k = 0; k < checkCount; k++) {
    let delta = 0
    for (let i = 0; i <= errors; i++) delta ^= multiply(locator[i] ?? 0, s[k - i]!)
    if (delta === 0) {
      gap++
      continue
    }
    const scale = divide(delta, lastDelta)
    const next = [...locator]
    previous.forEach((coefficient, i) => (next[i + gap] = (next[i + gap] ?? 0) ^ multiply(coefficient, scale)))
    // A gap in the array would be read as a hole, so fill it.
    for (let i = 0; i < next.length; i++) next[i] ??= 0
    if (2 * errors <= k) {
      previous = locator
      errors = k + 1 - errors
      lastDelta = delta
      gap = 1
    } else gap++
    locator = next
  }
  if (errors > limit) return failure

  // Chien search: byte k of the block is the coefficient of power length - 1 - k.
  const changed: number[] = []
  for (let k = 0; k < length; k++) {
    if (evaluate(locator, EXP[255 - (length - 1 - k)]!) === 0) changed.push(k)
  }
  if (changed.length !== errors) return failure

  // Forney: how far off each byte is. The generator's first root is the zeroth power, hence the extra factor x.
  const product = Array.from({ length: checkCount }, (_, i) =>
    locator.reduce((sum, coefficient, j) => (j <= i ? sum ^ multiply(coefficient, s[i - j]!) : sum), 0),
  )
  const slope = locator.map((_, i) => (i % 2 ? 0 : (locator[i + 1] ?? 0)))
  const repaired = Uint8Array.from(bytes)
  for (const k of changed) {
    const power = length - 1 - k
    const inverse = EXP[255 - power]!
    repaired[k]! ^= multiply(EXP[power]!, divide(evaluate(product, inverse), evaluate(slope, inverse)))
  }
  if (syndromes(repaired, checkCount).some((value) => value !== 0)) return failure
  return { ok: true, bytes: repaired, changed, limit }
}

/**
 * What really happened to a block, which only someone holding the original can say.
 * - `intact`: nothing was corrupted.
 * - `repaired`: every wrong byte was put right.
 * - `beyond-repair`: the decoder saw the damage and gave up.
 * - `wrong-message`: the decoder reports success and hands back something else.
 * - `unnoticed`: bytes were wrong and the decoder saw nothing. Always the case with no check bytes.
 */
export type RepairOutcome = 'intact' | 'repaired' | 'beyond-repair' | 'wrong-message' | 'unnoticed'

/**
 * The verdict for figure 4.
 *
 * @param original the block as `rsEncode` made it
 * @param received the block after the reader corrupted it, as given to `rsDecode`
 * @param result what `rsDecode` returned
 */
export function repairOutcome(
  original: ArrayLike<number>,
  received: ArrayLike<number>,
  result: RsResult,
): RepairOutcome {
  const matches = (bytes: ArrayLike<number>) =>
    bytes.length === original.length && Array.from(bytes).every((byte, i) => byte === original[i])
  if (!result.ok) return 'beyond-repair'
  if (matches(result.bytes)) return matches(received) ? 'intact' : 'repaired'
  return result.changed.length ? 'wrong-message' : 'unnoticed'
}

/**
 * A copy of a block with the bytes at `positions` made wrong, for figure 4's taps. What a byte turns into depends only
 * on its value, its position and the seed, so tapping one byte never alters another, and a byte always changes.
 * Positions outside the block are ignored.
 */
export function corruptBytes(block: ArrayLike<number>, positions: Iterable<number>, seed = 1): Uint8Array {
  const bytes = Uint8Array.from(block)
  for (const position of new Set(positions)) {
    if (position in bytes) bytes[position]! ^= createRandom(seed * 256 + position).int(1, 255)
  }
  return bytes
}
