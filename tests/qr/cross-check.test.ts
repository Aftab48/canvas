import encodeQR from 'qr'
import { decodeQR } from 'qr/decode.js'
import { encode as uqrEncode } from 'uqr'
import { describe, expect, it } from 'vitest'
import * as qr from '@/lib/qr'
import { createRandom } from '@/lib/random'
import { ADDRESS, ALL_CASES, expectText, mustEncode, randomText, toPicture, toRows } from './helpers'

// uqr is a port of Project Nayuki's encoder. qr has its own encoder and its own decoder. Both are test-only.
const ECC = { L: 'low', M: 'medium', Q: 'quartile', H: 'high' } as const
const rowsOf = (matrix: boolean[][]) => matrix.map((row) => row.map(Number).join(''))

const uqrRows = (text: string, version: qr.Version, ecc: qr.Level, maskPattern: qr.Mask) =>
  rowsOf(
    uqrEncode(Array.from(new TextEncoder().encode(text)), {
      ecc,
      maskPattern,
      minVersion: version,
      maxVersion: version,
      boostEcc: false,
      border: 0,
    }).data,
  )

const qrRows = (text: string, version: qr.Version, level: qr.Level, mask: qr.Mask) =>
  rowsOf(encodeQR(text, 'raw', { ecc: ECC[level], version, mask, encoding: 'byte', border: 1 }).slice(1, -1)).map((row) =>
    row.slice(1, -1),
  )

/** Reads a picture of the code with the second decoder, or returns null when it finds nothing. */
function readWithQr(modules: qr.Modules): string | null {
  try {
    // Without the limit it gives up after a 60th of a second, which would make the test depend on the machine.
    return decodeQR(toPicture(modules), { timeLimit: Infinity })
  } catch {
    return null
  }
}

describe('against two other encoders and one other decoder, for every version, level and mask', () => {
  const random = createRandom(1)
  const cases = ALL_CASES.map((one) => {
    const { capacity } = qr.versionInfo(one.version, one.level)
    return { ...one, texts: [capacity, capacity >> 1, 1].map((length) => randomText(random, length)) }
  })

  it('draws the same squares as uqr and as qr', () => {
    let compared = 0
    for (const { version, level, mask, texts } of cases) {
      for (const text of texts) {
        const ours = toRows(mustEncode(text, { version, level, mask }).modules)
        expect(ours).toEqual(uqrRows(text, version, level, mask))
        expect(ours).toEqual(qrRows(text, version, level, mask))
        compared++
      }
      const accented = 'café'.repeat(9).slice(0, Math.floor((qr.versionInfo(version, level).capacity * 4) / 5))
      expect(toRows(mustEncode(accented, { version, level, mask }).modules)).toEqual(uqrRows(accented, version, level, mask))
    }
    expect(compared).toBe(576)
  })

  it('is read by the second decoder', () => {
    for (const { version, level, mask, texts } of cases) {
      expect(readWithQr(mustEncode(texts[1]!, { version, level, mask }).modules)).toBe(texts[1])
    }
  })

  it('reads the codes of the other encoders', () => {
    for (const { version, level, mask, texts } of cases) {
      for (const make of [uqrRows, qrRows]) {
        const read = qr.decode(Uint8Array.from(make(texts[0]!, version, level, mask).join(''), Number))
        expect(read).toMatchObject({ version, level, mask })
        expectText(read, texts[0]!)
      }
    }
  })
})

describe('damaged codes, against the second decoder', () => {
  it('neither reads a code with any one corner wiped', () => {
    for (const mask of qr.MASKS) {
      for (const level of qr.LEVELS) {
        const code = mustEncode(ADDRESS, { level, mask })
        const far = code.size - 3.5
        for (const [x, y, corner] of [[3.5, 3.5, 'topLeft'], [far, 3.5, 'topRight'], [3.5, far, 'bottomLeft']] as const) {
          const damaged = qr.applyDamage(code.modules, qr.logoSquares(code.size, { x, y }, 7))
          const intact = { topLeft: true, topRight: true, bottomLeft: true }
          expect(qr.canLocate(damaged)).toEqual({ ...intact, [corner]: false, found: false })
          expect(readWithQr(damaged)).toBeNull()
        }
      }
    }
  })

  it('agrees on random scratches almost always, and never reads a wrong message', () => {
    const random = createRandom(4)
    let agreed = 0
    let scans = 0
    for (let round = 0; round < 400; round++) {
      const code = mustEncode(ADDRESS, { level: qr.LEVELS[round % 4] })
      const point = () => ({ x: random.float(0, code.size), y: random.float(0, code.size) })
      const damaged = qr.applyDamage(code.modules, qr.scratchSquares(code.size, point(), point(), random.float(1.2, 5.2)))
      const ours = qr.scanVerdict(code, qr.canLocate(damaged), qr.decode(damaged)) === 'scans'
      const theirs = readWithQr(damaged)
      expect([ADDRESS, null]).toContain(theirs)
      if (ours) scans++
      if (ours === (theirs === ADDRESS)) agreed++
    }
    // 398 when this was written. A real mix of both verdicts is what makes the number mean something.
    expect(agreed).toBeGreaterThanOrEqual(390)
    expect(scans).toBeGreaterThan(150)
    expect(scans).toBeLessThan(300)
  })
})
