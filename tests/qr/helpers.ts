import { expect } from 'vitest'
import * as qr from '@/lib/qr'
import type { Random } from '@/lib/random'

/** The address of the essay, which figures 1, 2, 5, 6 and 7 draw. */
export const ADDRESS = 'https://canvas.aftabalam.tech/qr-code'

/** Every version, level and mask: 192 cases. */
export const ALL_CASES = qr.VERSIONS.flatMap((version) =>
  qr.LEVELS.flatMap((level) => qr.MASKS.map((mask) => ({ version, level, mask }))),
)

export const toModules = (rows: readonly string[]) => Uint8Array.from(rows.join(''), Number)

export function toRows(modules: qr.Modules): string[] {
  const size = Math.sqrt(modules.length)
  return Array.from({ length: size }, (_, row) => modules.subarray(row * size, (row + 1) * size).join(''))
}

export function mustEncode(text: string, options?: qr.EncodeOptions): qr.QrCode {
  const code = qr.encode(text, options)
  if (!code.ok) throw new Error(`${text} is too long`)
  return code
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -./:?=&'

export const randomText = (random: Random, length: number) =>
  Array.from({ length }, () => random.pick(Array.from(LETTERS))).join('')

/** A picture of the code for a decoder that reads photographs, `scale` pixels a square, with the 4-square margin. */
export function toPicture(modules: qr.Modules, scale = 6) {
  const size = Math.sqrt(modules.length)
  const width = (size + 8) * scale
  const data = new Uint8ClampedArray(width * width * 4).fill(255)
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const [row, col] = [Math.floor(y / scale) - 4, Math.floor(x / scale) - 4]
      const inside = row >= 0 && col >= 0 && row < size && col < size
      if (inside && modules[row * size + col]) data.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3)
    }
  }
  return { width, height: width, data }
}

/** Flips one or more bits in a byte of the drawing, so that the byte is certain to change. */
export function spoilByte(code: qr.QrCode, modules: qr.Modules, block: number, byte: number, random: Random) {
  const pattern = random.int(1, 255)
  code.places.forEach((place, square) => {
    if (place?.block === block && place.byte === byte && (pattern >> place.bit) & 1) modules[square]! ^= 1
  })
}

/** Distinct positions of bytes in a block. */
export const somePositions = (random: Random, length: number, count: number) =>
  random.shuffle(Array.from({ length }, (_, i) => i)).slice(0, count)

export function expectText(result: qr.DecodeResult, text: string) {
  expect(result.ok ? result.text : result.reason).toBe(text)
}
