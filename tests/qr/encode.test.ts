import { describe, expect, it } from 'vitest'
import * as qr from '@/lib/qr'
import { encodeMessageBytes, messageBytes } from '@/lib/qr/encode'
import { formatBits, layoutOf } from '@/lib/qr/grid'
import { ADDRESS, ALL_CASES, mustEncode, toModules, toRows } from './helpers'
import { FORMAT_HEX, T1, T2, T4, T6_CODES, TABLE } from './vectors'

const roleCounts = (version: qr.Version, level: qr.Level) => qr.countRoles(mustEncode('', { version, level }).roles)

describe('tables', () => {
  it.each(TABLE)('ISO tables 1, 7, 9 and E.1: %i-%s', (...row) => {
    const [version, level, size, totalBytes, remainder, alignment, message, checkPerBlock, messagePerBlock, limit, capacity] =
      row
    expect(qr.versionInfo(version, level)).toEqual({
      version,
      level,
      size,
      totalBytes,
      messageBytes: message,
      messagePerBlock,
      checkPerBlock,
      limit,
      capacity,
    })

    expect(qr.repairLimit(checkPerBlock)).toBe(limit)

    const code = mustEncode('a'.repeat(capacity), { version, level, mask: 0 })
    expect(code.size).toBe(size)
    expect(code.modules).toHaveLength(size * size)
    expect(code.blocks.map((block) => [block.message.length, block.check.length, block.limit])).toEqual(
      messagePerBlock.map((count) => [count, checkPerBlock, limit]),
    )
    const counts = qr.countRoles(code.roles)
    expect(counts).toMatchObject({
      message: message * 8,
      check: (totalBytes - message) * 8,
      remainder,
      alignment: alignment ? 25 : 0,
    })
    if (alignment) expect(code.roles[(alignment - 2) * size + alignment - 2]).toBe('alignment')
    expect(qr.encode('a'.repeat(capacity + 1), { version, level })).toMatchObject({ ok: false, capacity })
  })

  it('repairs nothing with no check byte or a single one, and one byte with two or three', () => {
    expect([0, 1, 2, 3].map(qr.repairLimit)).toEqual([0, 0, 1, 1])
  })

  it('has the role counts the notes give for 3-M, and they cover the code', () => {
    const counts = roleCounts(3, 'M')
    expect(counts).toEqual({
      finder: 147,
      separator: 45,
      timing: 26,
      alignment: 25,
      format: 30,
      dark: 1,
      message: 352,
      check: 208,
      remainder: 7,
    })
    expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(841)
  })

  it('gives every role a layer for figure 2', () => {
    const layers: Partial<Record<qr.Layer, number>> = {}
    for (const role of mustEncode(ADDRESS).roles) layers[qr.LAYER_OF[role]] = (layers[qr.LAYER_OF[role]] ?? 0) + 1
    // The separators count with the corner markers, 147 + 45, and the dark square with the format strips, 30 + 1.
    expect(layers).toEqual({ corners: 192, timing: 26, alignment: 25, format: 31, message: 352, check: 208, spare: 7 })
  })
})

describe('format strings', () => {
  it('matches all 32 of ISO table C.1', () => {
    const levels = ['M', 'L', 'H', 'Q'] as const
    const made = levels.flatMap((level) => qr.MASKS.map((mask) => formatBits(level, mask)))
    expect(made).toEqual(FORMAT_HEX.split(' ').map((hex) => parseInt(hex, 16)))
  })

  it('writes both copies where ISO figure 25 puts them, beside the dark module', () => {
    for (const { version, level, mask } of ALL_CASES) {
      const { size, modules, roles } = mustEncode('x', { version, level, mask })
      const at = (row: number, col: number) => modules[row * size + col]
      const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
      // Most significant bit first: along row 8 and up column 8, then up from the bottom left and out to the right.
      const first = [...[0, 1, 2, 3, 4, 5, 7, 8].map((col) => at(8, col)), ...[7, 5, 4, 3, 2, 1, 0].map((row) => at(row, 8))]
      const second = [
        ...range(size - 7, size - 1).reverse().map((row) => at(row, 8)),
        ...range(size - 8, size - 1).map((col) => at(8, col)),
      ]
      const want = formatBits(level, mask).toString(2).padStart(15, '0')
      expect([first.join(''), second.join('')]).toEqual([want, want])
      expect(at(size - 8, 8)).toBe(1)
      expect(roles[(size - 8) * size + 8]).toBe('dark')
    }
  })
})

describe('placementPath', () => {
  const pairs = (version: qr.Version) =>
    qr.placementPath(version).map((square) => [Math.floor(square / qr.sizeOf(version)), square % qr.sizeOf(version)])

  it('visits every free square once: 208, 359, 567, 807, 1079 and 1383', () => {
    expect(qr.VERSIONS.map((version) => new Set(qr.placementPath(version)).size)).toEqual([208, 359, 567, 807, 1079, 1383])
    expect(qr.VERSIONS.map((version) => qr.placementPath(version).length)).toEqual([208, 359, 567, 807, 1079, 1383])
  })

  it('follows the worked path of version 1', () => {
    const path = pairs(1)
    expect(path.slice(0, 6)).toEqual([[20, 20], [20, 19], [19, 20], [19, 19], [18, 20], [18, 19]])
    expect(path.slice(22, 27)).toEqual([[9, 20], [9, 19], [9, 18], [9, 17], [10, 18]])
    const crossing = path.findIndex(([row, col]) => row === 9 && col === 8)
    expect(path.slice(crossing, crossing + 5)).toEqual([[9, 8], [9, 7], [9, 5], [9, 4], [10, 5]])
    expect(path.slice(-4)).toEqual([[11, 1], [11, 0], [12, 1], [12, 0]])
  })
})

describe('published codes', () => {
  it('T1: draws the ISO annex I.2 code from its message bytes', () => {
    const code = encodeMessageBytes(T1.data, 1, 'M', { mask: 2 })
    expect(code.blocks[0]!.check).toEqual(T1.check)
    expect(toRows(code.modules)).toEqual(T1.matrix)
    expect(formatBits('M', 2).toString(2)).toBe(T1.format)
  })

  it('T2: draws the byte mode code of ISO figure 1 (a) from its text', () => {
    const code = mustEncode(T2.text, { version: 1, level: 'M', mask: 5 })
    expect(code.blocks).toEqual([{ message: T2.data, check: T2.check, limit: 5 }])
    expect(toRows(code.modules)).toEqual(T2.matrix)
    expect(formatBits('M', 5).toString(2)).toBe(T2.format)
  })

  it('T4: builds and interleaves four blocks of unequal length', () => {
    const message = T4.blocks.flatMap((block) => block.data)
    const code = encodeMessageBytes(message, 5, 'Q', { mask: 0 })
    expect(code.blocks).toEqual(T4.blocks.map(({ data, check }) => ({ message: data, check, limit: 9 })))
    const bytes = code.blocks.map((block) => [...block.message, ...block.check])
    expect(layoutOf(5, 'Q', true).order.map(({ block, byte }) => bytes[block]![byte])).toEqual(T4.final)

    const read = qr.decode(code.modules)
    expect(read).toMatchObject({ ok: true, messageBytes: message })
    if (read.ok) {
      expect(read.text).toHaveLength(53)
      expect(messageBytes(read.text, 5, 'Q')).toEqual(message)
    }
  })

  it('lays 5-H in the order of ISO figure 15', () => {
    const { messagePerBlock } = qr.versionInfo(5, 'H')
    const names = layoutOf(5, 'H', true).order.map(({ block, byte }) => {
      const before = messagePerBlock.slice(0, block).reduce((sum, count) => sum + count, 0)
      return byte < messagePerBlock[block]! ? `D${before + byte + 1}` : `E${block * 22 + byte - messagePerBlock[block]! + 1}`
    })
    expect(names.slice(0, 8)).toEqual(['D1', 'D12', 'D23', 'D35', 'D2', 'D13', 'D24', 'D36'])
    expect(names.slice(40, 50)).toEqual(['D11', 'D22', 'D33', 'D45', 'D34', 'D46', 'E1', 'E23', 'E45', 'E67'])
  })

  it.each(T6_CODES)('T6: redraws the ZXing code of $test', ({ version, level, mask, matrix }) => {
    const read = qr.decode(toModules(matrix))
    expect(read).toMatchObject({ version, level, mask, ok: false, reason: 'unsupported-mode' })
    expect(read.blocks.every((block) => block.ok && block.repaired.length === 0)).toBe(true)
    const code = encodeMessageBytes(read.messageBytes!, version, level)
    expect(code.mask).toBe(mask)
    expect(toRows(code.modules)).toEqual(matrix)
  })

  it('T6: holds "hello" after the ECI header of testSimpleUTF8ECI', () => {
    const bits = qr.decode(toModules(T6_CODES[1]!.matrix)).messageBytes!.map((byte) => byte.toString(2).padStart(8, '0'))
    const hello = [...'hello'].map((letter) => letter.charCodeAt(0).toString(2).padStart(8, '0')).join('')
    expect(bits.join('').startsWith(`0111${'00011010'}0100${'00000101'}${hello}0000`)).toBe(true)
  })
})

describe('encode', () => {
  it('takes the smallest version that holds the address: 3 at L and M, 4 at Q, 5 at H', () => {
    expect(ADDRESS).toHaveLength(37)
    const codes = qr.LEVELS.map((level) => mustEncode(ADDRESS, { level }))
    expect(codes.map(({ version, size }) => [version, size])).toEqual([[3, 29], [3, 29], [4, 33], [5, 37]])
    expect(codes.map(({ blocks }) => blocks.map(({ message, check, limit }) => [limit, message.length + check.length]))).toEqual([
      [[7, 70]],
      [[13, 70]],
      [[13, 50], [13, 50]],
      [[11, 33], [11, 33], [11, 34], [11, 34]],
    ])
    expect(mustEncode('hi').version).toBe(1)
    expect(mustEncode('hi', { minVersion: 3 }).version).toBe(3)
    expect(mustEncode('hi', { version: 6, minVersion: 2 }).version).toBe(6)
  })

  it('stores text as UTF-8 and counts bytes, not letters', () => {
    expect(mustEncode('é₹😀', { version: 1, level: 'L' }).blocks[0]!.message.slice(0, 11)).toEqual(
      // 0100, then 9 bytes: C3 A9, E2 82 B9, F0 9F 98 80, then the terminator.
      [0x40, 0x9c, 0x3a, 0x9e, 0x28, 0x2b, 0x9f, 0x09, 0xf9, 0x88, 0x00],
    )
  })

  it('refuses a text that is too long and says what would fit', () => {
    expect(qr.encode('é'.repeat(9), { version: 1, level: 'L' })).toEqual({
      ok: false,
      reason: 'too-long',
      byteCount: 18,
      capacity: 17,
      fitting: 'é'.repeat(8),
    })
    expect(qr.encode('a'.repeat(135), { level: 'L' })).toMatchObject({ ok: false, byteCount: 135, capacity: 134 })
    expect(mustEncode('a'.repeat(134), { level: 'L' }).version).toBe(6)
  })

  it('never throws on odd text', () => {
    for (const text of ['', '\0', '\ud83d', '\ufeffx', 'e\u0301', '👩‍👩‍👧']) {
      const code = mustEncode(text)
      const read = qr.decode(code.modules)
      expect(read.ok).toBe(true)
      expect(qr.scanVerdict(code, qr.canLocate(code.modules), read)).toBe('scans')
      // Half a surrogate pair cannot be stored. Everything else comes back as it went in.
      if (read.ok) expect(read.text).toBe(text === '\ud83d' ? '\ufffd' : text)
    }
  })

  it('says which bit of which byte each data square holds, with and without interleaving', () => {
    for (const interleave of [true, false]) {
      const code = mustEncode(ADDRESS, { level: 'H', interleave })
      const bare = qr.applyMask(code.modules, code.mask, code.roles)
      const bytes = code.blocks.map((block) => Array<number>(block.message.length + block.check.length).fill(0))
      code.places.forEach((place, square) => {
        const kind = place && place.byte < code.blocks[place.block]!.message.length ? 'message' : 'check'
        if (!place) return expect(['message', 'check']).not.toContain(code.roles[square])
        expect(code.roles[square]).toBe(kind)
        expect(qr.placementPath(code.version)[place.step]).toBe(square)
        bytes[place.block]![place.byte]! |= bare[square]! << (7 - place.bit)
      })
      expect(bytes).toEqual(code.blocks.map((block) => [...block.message, ...block.check]))
    }
    // Without interleaving, each block fills one unbroken stretch of the path.
    const { places } = mustEncode(ADDRESS, { level: 'H', interleave: false })
    const owners = qr.placementPath(5).flatMap((square) => places[square]?.block ?? [])
    expect(owners).toEqual([...owners].sort((a, b) => a - b))
  })

  it('gives the same code for the same text', () => {
    expect(qr.encode(ADDRESS)).toEqual(qr.encode(ADDRESS))
  })
})

describe('toBits', () => {
  const read = (stream: qr.BitStream) =>
    stream.parts.map((part) => stream.bits.subarray(part.start, part.start + part.length).join(''))

  it('spells "Hi" the way it works out by hand', () => {
    const stream = qr.toBits('Hi') as qr.BitStream
    expect(stream).toMatchObject({ ok: true, version: 1, level: 'L', byteCount: 2, characterCount: 2, capacity: 17 })
    expect(stream.bits).toHaveLength(208)
    expect(stream.parts.map((part) => part.kind)).toEqual([
      'mode',
      'length',
      'character',
      'character',
      'terminator',
      ...Array(15).fill('padding'),
      ...Array(7).fill('check'),
    ])
    expect(read(stream).slice(0, 7)).toEqual(['0100', '00000010', '01001000', '01101001', '0000', '11101100', '00010001'])
    expect(stream.parts.slice(0, 7).map((part) => part.value)).toEqual([4, 2, 72, 105, 0, 236, 17])
    expect(stream.parts[3]).toMatchObject({ character: 'i', characterIndex: 1, start: 20, length: 8 })
  })

  it('gives each byte of a character outside ASCII its own part', () => {
    const stream = qr.toBits('a₹') as qr.BitStream
    expect(stream).toMatchObject({ byteCount: 4, characterCount: 2 })
    expect(
      stream.parts.filter((part) => part.kind === 'character').map((part) => [part.character, part.characterIndex, part.value]),
    ).toEqual([['a', 0, 0x61], ['₹', 1, 0xe2], ['₹', 1, 0x82], ['₹', 1, 0xb9]])
    expect(qr.toBits('😀')).toMatchObject({ byteCount: 4, characterCount: 1 })
  })

  it('takes 17 bytes at version 1 level L and no padding is left, but not 18', () => {
    const full = qr.toBits('seventeen letters') as qr.BitStream
    expect(full.byteCount).toBe(17)
    expect(full.parts.some((part) => part.kind === 'padding')).toBe(false)
    expect(qr.toBits('seventeen letters!')).toEqual({
      ok: false,
      reason: 'too-long',
      byteCount: 18,
      capacity: 17,
      fitting: 'seventeen letters',
    })
    expect(qr.toBits('😀'.repeat(5))).toMatchObject({ ok: false, byteCount: 20, fitting: '😀'.repeat(4) })
    expect((qr.toBits('') as qr.BitStream).parts[1]!.value).toBe(0)
  })

  it('holds exactly the bits on the grid before masking, along the path, for every version and level', () => {
    for (const version of qr.VERSIONS) {
      for (const level of qr.LEVELS) {
        const text = 'Bits, bytes'.slice(0, qr.versionInfo(version, level).capacity)
        const stream = qr.toBits(text, { version, level }) as qr.BitStream
        const code = mustEncode(text, { version, level })
        const bare = qr.applyMask(code.modules, code.mask, code.roles)
        const squares = stream.parts.flatMap((part) => part.squares)
        expect(squares.map((square) => bare[square])).toEqual(Array.from(stream.bits))
        expect(new Set(squares)).toEqual(new Set(qr.placementPath(version)))
        expect(stream.parts.every((part, i) => part.start === (i ? stream.parts[i - 1]!.start + stream.parts[i - 1]!.length : 0))).toBe(true)
        for (const part of stream.parts) {
          expect(part.squares).toHaveLength(part.length)
          for (const square of part.squares) {
            const role = code.roles[square]
            expect(role).toBe(part.kind === 'check' || part.kind === 'remainder' ? part.kind : 'message')
          }
        }
        if (version === 1) expect(squares).toEqual(qr.placementPath(1))
      }
    }
  })
})
