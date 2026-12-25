import type { ScanVerdict } from './damage'

/** Which caption figure 5 shows. A key of `qrCodeFigure5.caption` in strings/en.ts. */
export type SpreadCaption = 'on' | 'offScans' | 'offFails'

/**
 * The caption for the scratched code of figure 5.
 * - `on`: the blocks are shuffled. Every place the scratch can go scans then, and the words hold for any damage.
 * - `offScans`: they are not, and the scratch falls across two of them, which is the only way it scans.
 * - `offFails`: they are not, and one block has lost more than it can repair.
 *
 * tests/qr/essay.test.ts checks what the words say at every place the scratch can go.
 *
 * @param verdict from `scanVerdict`
 * @param shuffled whether the code was encoded with interleaving
 */
export function spreadCaption(verdict: ScanVerdict, shuffled: boolean): SpreadCaption {
  if (shuffled) return 'on'
  return verdict === 'scans' ? 'offScans' : 'offFails'
}
