import { describe, expect, it } from 'vitest'
import * as qr from '@/lib/qr'
import { createRandom } from '@/lib/random'
import { somePositions } from './helpers'
import { GENERATOR_EXPONENTS, T1, T2, T3, T4, T5, T6_CHECK_BYTES } from './vectors'

const checkBytes = (data: number[], count: number) => Array.from(qr.rsEncode(data, count).subarray(data.length))

describe('rsEncode', () => {
  it.each([
    ['T1, ISO annex I.2', T1],
    ['T2, ISO figure 1 (a)', T2],
    ['T3, Thonky HELLO WORLD', T3],
    ['T4, Thonky 5-Q block 1', T4.blocks[0]!],
    ['T4, Thonky 5-Q block 2', T4.blocks[1]!],
    ['T4, Thonky 5-Q block 3', T4.blocks[2]!],
    ['T4, Thonky 5-Q block 4', T4.blocks[3]!],
    ['T5, Wikiversity', T5],
    ['T6, ZXing 9 + 17', T6_CHECK_BYTES[0]!],
    ['T6, ZXing 15 + 18', T6_CHECK_BYTES[1]!],
    ['T6, ZXing with zero bytes', T6_CHECK_BYTES[2]!],
  ])('gives the published check bytes: %s', (_, { data, check }) => {
    expect(checkBytes(data, check.length)).toEqual(check)
  })

  it('uses the generator polynomials of ISO annex A', () => {
    const powers = [1]
    for (let i = 1; i < 255; i++) powers.push((powers[i - 1]! << 1) ^ (powers[i - 1]! & 128 ? 0x11d : 0))
    expect(powers.slice(0, 16)).toEqual([1, 2, 4, 8, 16, 32, 64, 128, 29, 58, 116, 232, 205, 135, 19, 38])
    // The check bytes of the message "1" are the generator without its leading term.
    for (const [count, exponents] of Object.entries(GENERATOR_EXPONENTS)) {
      expect(Array.from(qr.rsEncode([1], Number(count)))).toEqual(exponents.map((exponent) => powers[exponent]))
    }
    expect(Array.from(qr.rsEncode([1], 2))).toEqual([1, 3, 2])
    expect(Array.from(qr.rsEncode([1], 4))).toEqual([1, 15, 54, 120, 64])
  })

  it('adds nothing when asked for no check bytes, and copes with an empty message', () => {
    expect(Array.from(qr.rsEncode([5, 6], 0))).toEqual([5, 6])
    expect(Array.from(qr.rsEncode([], 3))).toEqual([0, 0, 0])
  })

  it('refuses a block the field cannot address', () => {
    expect(qr.rsEncode(Array(245).fill(1), 10)).toHaveLength(255)
    expect(() => qr.rsEncode(Array(246).fill(1), 10)).toThrow(RangeError)
  })
})

describe('rsDecode', () => {
  it('repairs the worked example: byte 0 from 32 to 33 and byte 5 from 114 to 0', () => {
    const block = [...T3.data, ...T3.check]
    const received = [...block]
    received[0] = 33
    received[5] = 0
    expect(qr.rsDecode(received, 10)).toEqual({ ok: true, bytes: Uint8Array.from(block), changed: [0, 5], limit: 5 })
  })

  it('repairs any damage up to half the check bytes, wherever it is, and says where', () => {
    const random = createRandom(1)
    for (let checkCount = 0; checkCount <= 30; checkCount++) {
      for (let round = 0; round < 20; round++) {
        const block = qr.rsEncode(Array.from({ length: random.int(1, 40) }, () => random.int(0, 255)), checkCount)
        const positions = somePositions(random, block.length, random.int(0, Math.floor(checkCount / 2)))
        const received = qr.corruptBytes(block, positions, round)
        const result = qr.rsDecode(received, checkCount)
        expect(result).toEqual({
          ok: true,
          bytes: block,
          changed: positions.sort((a, b) => a - b),
          limit: Math.floor(checkCount / 2),
        })
        expect(qr.repairOutcome(block, received, result)).toBe(positions.length ? 'repaired' : 'intact')
      }
    }
  })

  it('repairs a block of the full 255 bytes', () => {
    const block = qr.rsEncode(Array.from({ length: 235 }, (_, i) => i), 20)
    const received = qr.corruptBytes(block, [0, 1, 100, 234, 235, 254])
    expect(qr.rsDecode(received, 20)).toMatchObject({ ok: true, bytes: block, changed: [0, 1, 100, 234, 235, 254] })
  })

  it('never passes off damage past the limit as repaired, and hands the bytes back untouched when it gives up', () => {
    const random = createRandom(2)
    for (let round = 0; round < 3000; round++) {
      const checkCount = random.int(0, 12)
      const limit = Math.floor(checkCount / 2)
      const block = qr.rsEncode(Array.from({ length: 16 }, () => random.int(0, 255)), checkCount)
      const positions = somePositions(random, block.length, random.int(limit + 1, block.length))
      const received = qr.corruptBytes(block, positions, round)
      const result = qr.rsDecode(received, checkCount)
      expect(result.bytes).not.toEqual(block)
      expect(qr.repairOutcome(block, received, result)).toBe(
        !result.ok ? 'beyond-repair' : result.changed.length ? 'wrong-message' : 'unnoticed',
      )
      if (!result.ok) expect(result).toMatchObject({ bytes: received, changed: [] })
      // Right or wrong, whatever it calls repaired is a valid block.
      if (result.ok) expect(result.bytes).toEqual(qr.rsEncode(result.bytes.subarray(0, 16), checkCount))
      if (result.changed.length) expect(result.changed.length).toBeLessThanOrEqual(limit)
    }
  })

  it('can be wrong with confidence: two wrong bytes that make a different valid block', () => {
    // 1, 3, 2 is a valid block for two check bytes. So is 0, 0, 0, and 1, 3, 0 is closer to the first.
    const result = qr.rsDecode([1, 3, 0], 2)
    expect(result).toMatchObject({ ok: true, bytes: Uint8Array.of(1, 3, 2), changed: [2] })
    expect(qr.repairOutcome([0, 0, 0], [1, 3, 0], result)).toBe('wrong-message')
  })

  it('is wrong with confidence as often as theory says: 12 in 255 for a 12-byte message', () => {
    const random = createRandom(3)
    const rounds = 10_000
    let wrong = 0
    for (let round = 0; round < rounds; round++) {
      const block = qr.rsEncode(Array.from({ length: 12 }, () => random.int(0, 255)), 2)
      const received = Uint8Array.from(block)
      for (const position of somePositions(random, 14, 2)) received[position]! ^= random.int(1, 255)
      if (qr.repairOutcome(block, received, qr.rsDecode(received, 2)) === 'wrong-message') wrong++
    }
    expect(wrong / rounds).toBeGreaterThan(0.04)
    expect(wrong / rounds).toBeLessThan(0.054)
  })

  it('accepts anything when there are no check bytes, and only notices damage when there is one', () => {
    const none = qr.rsDecode([9, 9], 0)
    expect(none).toEqual({ ok: true, bytes: Uint8Array.of(9, 9), changed: [], limit: 0 })
    expect(qr.repairOutcome([1, 9], [9, 9], none)).toBe('unnoticed')
    const block = qr.rsEncode([1, 9], 1)
    const received = qr.corruptBytes(block, [0])
    expect(qr.rsDecode(received, 1)).toEqual({ ok: false, bytes: received, changed: [], limit: 0 })
    expect(qr.repairOutcome([0, 0, 0], [1, 3, 2], qr.rsDecode([1, 3, 2], 2))).toBe('unnoticed')
  })

  it('reports a block of impossible length instead of throwing', () => {
    expect(qr.rsDecode([1, 2], 3).ok).toBe(false)
    expect(qr.rsDecode(Array(256).fill(0), 10).ok).toBe(false)
    expect(qr.rsDecode([], 0).ok).toBe(true)
  })
})

describe('corruptBytes', () => {
  it('always changes the bytes named, and only those, the same way every time', () => {
    const block = Uint8Array.from({ length: 200 }, (_, i) => i)
    const all = qr.corruptBytes(block, block.keys())
    expect(all.every((byte, i) => byte !== block[i])).toBe(true)
    const some = qr.corruptBytes(block, [3, 50, 3])
    expect(Array.from(some.keys()).filter((i) => some[i] !== block[i])).toEqual([3, 50])
    expect(some[50]).toBe(all[50])
    expect(block[3]).toBe(3)
    expect(qr.corruptBytes(block, [3, 50], 2)).not.toEqual(some)
    expect(qr.corruptBytes([7], [-1, 1, 0.5, NaN])).toEqual(Uint8Array.of(7))
  })
})
