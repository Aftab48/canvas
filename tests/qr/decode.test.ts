import { describe, expect, it } from 'vitest'
import * as qr from '@/lib/qr'
import { encodeMessageBytes } from '@/lib/qr/encode'
import { gridOf } from '@/lib/qr/grid'
import { createRandom } from '@/lib/random'
import { ADDRESS, ALL_CASES, expectText, mustEncode, randomText, somePositions, spoilByte, toModules } from './helpers'
import { T2 } from './vectors'

describe('decode', () => {
  it('reads the published byte mode code, T2', () => {
    expect(qr.decode(toModules(T2.matrix))).toEqual({
      ok: true,
      text: T2.text,
      version: 1,
      level: 'M',
      mask: 5,
      formatCopies: [
        { wrongBits: 0, level: 'M', mask: 5 },
        { wrongBits: 0, level: 'M', mask: 5 },
      ],
      blocks: [{ ok: true, repaired: [], limit: 5 }],
      messageBytes: T2.data,
    })
  })

  it('returns random messages unchanged, interleaved or not', () => {
    const random = createRandom(1)
    for (const { version, level, mask } of ALL_CASES) {
      const text = randomText(random, random.int(0, qr.versionInfo(version, level).capacity))
      for (const interleave of [true, false]) {
        const code = mustEncode(text, { version, level, mask, interleave })
        const read = qr.decode(code.modules, { interleave })
        expect(read).toMatchObject({ version, level, mask, messageBytes: code.blocks.flatMap((block) => block.message) })
        expectText(read, text)
      }
    }
  })

  it('needs the same interleaving switch as the encoder when there is more than one block', () => {
    const code = mustEncode(ADDRESS, { level: 'H', interleave: false })
    expect(qr.decode(code.modules)).toMatchObject({ ok: false, reason: 'beyond-repair', level: 'H' })
  })

  it('repairs any damage within the limit of every block, and says which bytes it repaired', () => {
    const random = createRandom(2)
    for (const { version, level, mask } of [...ALL_CASES, ...ALL_CASES]) {
      const text = randomText(random, qr.versionInfo(version, level).capacity)
      const interleave = random.int(0, 1) === 1
      const code = mustEncode(text, { version, level, mask, interleave })
      const damaged = code.modules.slice()
      const spoiled = code.blocks.map(({ message, check, limit }, block) => {
        const positions = somePositions(random, message.length + check.length, random.int(0, 3) ? limit : random.int(0, limit))
        for (const byte of positions) spoilByte(code, damaged, block, byte, random)
        return positions.sort((a, b) => a - b)
      })
      const read = qr.decode(damaged, { interleave })
      expectText(read, text)
      expect(read.blocks).toEqual(spoiled.map((repaired, i) => ({ ok: true, repaired, limit: code.blocks[i]!.limit })))
      const report = qr.compareDamage(code, damaged)
      expect(report.blocks.map((block) => block.changed)).toEqual(spoiled)
      expect(report.bytesChanged).toBe(spoiled.flat().length)
      expect(qr.scanVerdict(code, qr.canLocate(damaged), read)).toBe('scans')
    }
  })

  it('fails when a single block is one byte past its limit, whatever the others are like', () => {
    const random = createRandom(3)
    for (const { version, level, mask } of ALL_CASES) {
      const code = mustEncode('past the limit'.slice(0, qr.versionInfo(version, level).capacity), { version, level, mask })
      const damaged = code.modules.slice()
      const worst = random.int(0, code.blocks.length - 1)
      const { message, check, limit } = code.blocks[worst]!
      for (const byte of somePositions(random, message.length + check.length, limit + 1)) {
        spoilByte(code, damaged, worst, byte, random)
      }
      const read = qr.decode(damaged)
      const report = qr.compareDamage(code, damaged)
      expect(report.worst).toMatchObject({ block: worst, limit })
      expect(report.worst.changed).toHaveLength(limit + 1)
      expect(['beyond-repair', 'wrong-message']).toContain(qr.scanVerdict(code, qr.canLocate(damaged), read))
      if (!read.ok && read.reason === 'beyond-repair') {
        expect(read).toMatchObject({ messageBytes: null, level, mask })
        expect(read.blocks[worst]).toEqual({ ok: false, repaired: [], limit })
      }
    }
  })

  it('never throws, whatever it is given', () => {
    const random = createRandom(4)
    for (let round = 0; round < 1500; round++) {
      const size = qr.sizeOf(random.pick(qr.VERSIONS))
      const share = random.float()
      const noise = Uint8Array.from({ length: size * size }, () => (random.float() < share ? 1 : 0))
      expect(typeof qr.decode(noise).ok).toBe('boolean')
      expect(qr.canLocate(noise).found).toBe(false)
    }
    for (const length of [0, 1, 7, 440, 442, 45 * 45]) {
      const nothing = new Uint8Array(length)
      expect(qr.decode(nothing)).toEqual({
        ok: false,
        reason: 'not-a-symbol',
        version: null,
        level: null,
        mask: null,
        formatCopies: [],
        blocks: [],
        messageBytes: null,
      })
      expect(qr.canLocate(nothing).found).toBe(false)
    }
  })

  it('says why when the bytes are sound but the message is not', () => {
    const read = (...message: number[]) => qr.decode(encodeMessageBytes([...message, ...Array(19).fill(0)].slice(0, 19), 1, 'L').modules)
    expect(read(0x10)).toMatchObject({ ok: false, reason: 'unsupported-mode' })
    // 18 bytes claimed where only 17 fit.
    expect(read(0x41, 0x20)).toMatchObject({ ok: false, reason: 'bad-length' })
    // A terminator straight away is an empty message.
    expectText(read(0), '')
    // Two byte mode stretches, "a" then "b", are one text.
    expectText(read(0x40, 0x16, 0x14, 0x01, 0x62, 0x00), 'ab')
    // Two stretches that fill the code to its last bit, with no room for a terminator: 1 + 15 letters, then 16 + 0.
    expectText(read(0x40, 0x16, 0x14, 0x0f, ...Array<number>(15).fill(0x62)), 'a' + 'b'.repeat(15))
    expectText(read(0x41, 0x06, ...Array<number>(15).fill(0x16), 0x14, 0x00), 'a'.repeat(16))
    // 17 letters leave 4 bits. Anything but a terminator there is a mode, and here its length is missing.
    expect(read(0x41, 0x16, ...Array<number>(16).fill(0x16), 0x14)).toMatchObject({ ok: false, reason: 'bad-length' })
  })

  it('falls back to ISO 8859-1 for bytes that are not valid UTF-8', () => {
    // 0100, 4 bytes: c, a, f, E9, then the terminator.
    const code = encodeMessageBytes([0x40, 0x46, 0x36, 0x16, 0x6e, 0x90, ...Array(13).fill(0)], 1, 'L')
    expectText(qr.decode(code.modules), 'caf\u00e9')
  })
})

describe('format information', () => {
  const flip = (modules: qr.Modules, squares: readonly number[]) => {
    const copy = modules.slice()
    for (const square of squares) copy[square]! ^= 1
    return copy
  }

  it('survives any 3 wrong bits in one copy with the other copy wiped out', () => {
    const code = mustEncode('format', { version: 1, level: 'Q', mask: 3 })
    const { format } = gridOf(1)
    for (const [kept, lost] of [[0, 1], [1, 0]] as const) {
      const wiped = qr.applyDamage(code.modules, format[lost])
      let patterns = 0
      let unreadable = 0
      for (let bits = 0; bits < 1 << 15; bits++) {
        const wrong = format[kept].filter((_, bit) => (bits >> bit) & 1)
        if (wrong.length > 4) continue
        const read = qr.decode(flip(wiped, wrong))
        if (wrong.length === 4) {
          // One too many: the copy is given up, or taken for another format it is nearer to, and never put right.
          const copy = read.formatCopies[kept]!
          expect(copy.level === null).toBe(copy.wrongBits > 3)
          expect(copy).not.toMatchObject({ level: 'Q', mask: 3 })
          if (copy.level === null) unreadable++
          continue
        }
        patterns++
        expect(read.formatCopies[kept]).toEqual({ wrongBits: wrong.length, level: 'Q', mask: 3 })
        expect(read.formatCopies[lost]!.level).toBeNull()
        expectText(read, 'format')
      }
      // 1 + 15 + 105 + 455 ways to get at most 3 of 15 bits wrong.
      expect(patterns).toBe(576)
      expect(unreadable).toBeGreaterThan(0)
    }
  })

  it('survives 3 wrong bits in both copies at once, for every level and mask', () => {
    const random = createRandom(5)
    for (const { version, level, mask } of ALL_CASES) {
      const code = mustEncode('x', { version, level, mask })
      const wrong = gridOf(version).format.flatMap((squares) => random.shuffle(squares).slice(0, 3))
      const read = qr.decode(flip(code.modules, wrong))
      expect(read).toMatchObject({ level, mask })
      expectText(read, 'x')
    }
  })

  it('gives its own reason when both copies are lost, even though every byte is sound', () => {
    for (const { version, level, mask } of ALL_CASES) {
      const code = mustEncode('x', { version, level, mask })
      const damaged = qr.applyDamage(code.modules, gridOf(version).format.flat())
      const read = qr.decode(damaged)
      expect(read).toMatchObject({ ok: false, reason: 'format-unreadable', version, level: null, mask: null, blocks: [] })
      expect(qr.compareDamage(code, damaged).bytesChanged).toBe(0)
      expect(qr.scanVerdict(code, qr.canLocate(damaged), read)).toBe('format-unreadable')
    }
  })

  it('turns to the other copy when one names the wrong format', () => {
    const code = mustEncode('second copy', { version: 3, level: 'M', mask: 2 })
    const other = mustEncode('second copy', { version: 3, level: 'H', mask: 6 })
    const { format } = gridOf(3)
    // The first copy is a perfect format string for another level and mask. The right one has 3 bits wrong.
    const damaged = code.modules.slice()
    for (const square of format[0]) damaged[square] = other.modules[square]!
    const read = qr.decode(flip(damaged, format[1].slice(4, 7)))
    expect(read.formatCopies).toEqual([
      { wrongBits: 0, level: 'H', mask: 6 },
      { wrongBits: 3, level: 'M', mask: 2 },
    ])
    expect(read).toMatchObject({ level: 'M', mask: 2 })
    expectText(read, 'second copy')
  })
})

describe('canLocate', () => {
  it('finds every undamaged code', () => {
    const all = { found: true, topLeft: true, topRight: true, bottomLeft: true }
    for (const { version, level, mask } of ALL_CASES) {
      expect(qr.canLocate(mustEncode('x', { version, level, mask }).modules)).toEqual(all)
    }
  })

  it('depends on the middle row and column of each marker and on nothing else', () => {
    const { modules, size, roles } = mustEncode(ADDRESS)
    const corners = [['topLeft', 0, 0], ['topRight', 0, size - 7], ['bottomLeft', size - 7, 0]] as const
    for (let square = 0; square < modules.length; square++) {
      const damaged = modules.slice()
      damaged[square]! ^= 1
      const located = qr.canLocate(damaged)
      for (const [corner, top, left] of corners) {
        const row = Math.floor(square / size) - top
        const col = (square % size) - left
        const inside = row >= 0 && row < 7 && col >= 0 && col < 7
        expect(located[corner]).toBe(!(inside && (row === 3 || col === 3)))
      }
      if (roles[square] !== 'finder') expect(located.found).toBe(true)
    }
  })
})
