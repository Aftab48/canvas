import { describe, expect, it } from 'vitest'
import * as qr from '@/lib/qr'

const plain = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i))

describe('plainText', () => {
  it('leaves every plain character alone, spaces at the ends included', () => {
    for (const character of plain) expect(qr.plainText(character)).toEqual({ text: character, dropped: false })
    expect(qr.plainText('Chai at 4 pm')).toEqual({ text: 'Chai at 4 pm', dropped: false })
    expect(qr.plainText('  a  ')).toEqual({ text: '  a  ', dropped: false })
    expect(qr.plainText('')).toEqual({ text: '', dropped: false })
  })

  it('swaps what phones put in by themselves for its plain form, and does not call that dropping', () => {
    const swaps = [
      ['\u2018a\u2019', "'a'"],
      ['\u201ca\u201d', '"a"'],
      ['1\u20132\u20143', '1-2-3'],
      ['so\u2026', 'so...'],
      ['a\u00a0b\u202fc\u2009d\u3000e\tf', 'a b c d e f'],
    ] as const
    for (const [typed, text] of swaps) expect(qr.plainText(typed)).toEqual({ text, dropped: false })
  })

  it('leaves out everything else and says so', () => {
    const dropped = [
      ['\u0928\u092e\u0938\u094d\u0924\u0947', ''],
      ['caf\u00e9', 'caf'],
      ['\u20b9500', '500'],
      ['hi \u{1f44b}\u{1f3fd}', 'hi '],
      ['a\nb\u0000c\u007f', 'abc'],
    ] as const
    for (const [typed, text] of dropped) expect(qr.plainText(typed)).toEqual({ text, dropped: true })
  })

  it('cuts to 17 last, and a cut alone is not a drop', () => {
    expect(qr.plainText('abcdefghijklmnopqrs')).toEqual({ text: 'abcdefghijklmnopq', dropped: false })
    // What is left out makes room for what follows, and an ellipsis takes up three places.
    expect(qr.plainText('\u00e9\u00e9\u00e9abcdefghijklmnopqrs')).toEqual({ text: 'abcdefghijklmnopq', dropped: true })
    expect(qr.plainText('abcdefghijklmnop\u2026')).toEqual({ text: 'abcdefghijklmnop.', dropped: false })
  })

  it('gives a text that always fits and does not change when cleaned again', () => {
    for (const typed of ['\u2026'.repeat(9), '\u{1f44b}'.repeat(30) + 'x'.repeat(30), plain.join('')]) {
      const { text } = qr.plainText(typed)
      expect(text).toHaveLength(17)
      expect(qr.toBits(text)).toMatchObject({ ok: true, byteCount: 17, characterCount: 17 })
      expect(qr.plainText(text)).toEqual({ text, dropped: false })
    }
  })
})
