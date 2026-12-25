/** Figure 4, "Corrupt a byte": what the reader's taps do to one block, and which words and signs that state gets. */
import { toBytes } from './encode'
import { corruptBytes, repairOutcome, rsDecode, rsEncode, type RepairOutcome, type RsResult } from './reed-solomon'
import { repairLimit } from './tables'

/**
 * Sends a short message with its check bytes, corrupts some of the bytes on the way, and repairs what arrives.
 *
 * @param positions the bytes to corrupt. Those past the end are left out, because the block is shorter when it has
 * fewer check bytes.
 * @param seed for `corruptBytes`: which wrong value a byte turns into
 */
export function sendCorrupted(message: string, checkCount: number, positions: Iterable<number>, seed: number) {
  const block = rsEncode(toBytes(message), checkCount)
  const wrong = [...positions].filter((position) => position < block.length)
  const received = corruptBytes(block, wrong, seed)
  const result = rsDecode(received, checkCount)
  return { block, wrong, received, result, outcome: repairOutcome(block, received, result) }
}

/** What became of a byte: `repaired` was wrong and is right again, `wrong` is not what was sent. */
export type ByteFate = 'sound' | 'repaired' | 'wrong'

/** The fate of every byte of a block once `rsDecode` has done what it can. */
export const byteFates = (block: Uint8Array, { bytes, changed }: Pick<RsResult, 'bytes' | 'changed'>): ByteFate[] =>
  [...block].map((sent, i) => (bytes[i] !== sent ? 'wrong' : changed.includes(i) ? 'repaired' : 'sound'))

/** The character a byte stands for, or null when nothing can be printed for it. A space is a character. */
export const characterOf = (byte: number) => (byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : null)

/** Which caption figure 4 shows. A key of `qrCodeFigure4.caption` in strings/en.ts. */
export type CorruptCaption =
  | 'intact'
  | 'exact'
  | 'odd'
  | 'spare'
  | 'oneCheck'
  | 'beyond'
  | 'wrong'
  | 'unnoticed'
  | 'cancelled'

/**
 * The caption for the block of figure 4.
 * - `exact`: repaired, and every check byte was needed.
 * - `odd`: repaired with the last repair there was, and one check byte more than that took.
 * - `spare`: repaired, with repairs left over.
 * - `oneCheck` and `beyond`: the damage was noticed and is too much. One check byte repairs nothing at all.
 * - `unnoticed`: there are no check bytes to notice it. `cancelled`: there are, and they saw nothing.
 *
 * @param wrong how many bytes of the block are wrong
 */
export function corruptCaption(outcome: RepairOutcome, wrong: number, checkCount: number): CorruptCaption {
  switch (outcome) {
    case 'intact':
      return 'intact'
    case 'repaired':
      if (wrong < repairLimit(checkCount)) return 'spare'
      return checkCount % 2 ? 'odd' : 'exact'
    case 'beyond-repair':
      return checkCount === 1 ? 'oneCheck' : 'beyond'
    case 'wrong-message':
      return 'wrong'
    case 'unnoticed':
      return checkCount === 0 ? 'unnoticed' : 'cancelled'
  }
}
