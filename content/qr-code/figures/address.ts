import { applyDamage, canLocate, compareDamage, decode, encode, LEVELS, scanVerdict, type EncodeOptions, type Level, type QrCode } from '@/lib/qr'

/** What every code of this essay says, apart from the ones a reader types in figure 3. */
export const ADDRESS = 'https://canvas.aftabalam.tech/qr-code'

const known = new Map<string, QrCode>()

/** The address as a code. Each one is worked out once, because choosing a mask takes a phone some milliseconds. */
export function codeAt(level: Level, options: Omit<EncodeOptions, 'level'> = {}): QrCode {
  const key = JSON.stringify([level, options])
  const old = known.get(key)
  if (old) return old
  const code = encode(ADDRESS, { level, ...options })
  if (!code.ok) throw new Error('The address does not fit')
  known.set(key, code)
  return code
}

/** The most blocks the address's code has at any level, for the room that the key of figures 1 and 7 keeps. */
export const mostBlocks = () => Math.max(...LEVELS.map((level) => codeAt(level).blocks.length))

/** What a reader makes of a code once these squares have turned light, for figures 1, 5 and 7. */
export function examine(code: QrCode, squares: Iterable<number>) {
  const damaged = applyDamage(code.modules, squares)
  const located = canLocate(damaged)
  const decoded = decode(damaged, { interleave: code.interleave })
  return { damaged, located, decoded, verdict: scanVerdict(code, located, decoded), report: compareDamage(code, damaged) }
}

export type Findings = ReturnType<typeof examine>
