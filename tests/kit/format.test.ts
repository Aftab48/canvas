import { describe, expect, it } from 'vitest'
import { clock, count, duration, fmt, length, list, percent, plural, rupees, thousands } from '@/kit/format'

const NBSP = '\u00a0'
/** Formatted text with its no-break spaces as plain ones, so that the expectations can be read. */
const plain = (text: string) => text.replaceAll(NBSP, ' ')

describe('fmt', () => {
  it('rounds to two decimals, so that two engines write the same number', () => {
    expect(fmt(0.1 + 0.2)).toBe(0.3)
    expect(fmt(12.344999)).toBe(12.34)
    expect(fmt(Math.sin(1) * 100)).toBe(84.15)
    expect(String(fmt(1e-9))).toBe('0')
  })

  it('never writes -0', () => {
    expect(Object.is(fmt(-0.001), 0)).toBe(true)
  })
})

it('groups thousands, and writes a real minus sign', () => {
  expect([0, 999, 1000, 1369, 1234567, -5, 1234.5678].map(thousands)).toEqual([
    '0',
    '999',
    '1,000',
    '1,369',
    '1,234,567',
    '−5',
    '1,234.57',
  ])
})

it('writes shares as per cent', () => {
  expect(percent(145, 1369)).toBe('11%')
  expect(percent(0.42)).toBe('42%')
  expect(percent(0.02, 1, 1)).toBe('2.0%')
})

it('counts things', () => {
  expect(plural(0, 'byte', 'bytes')).toBe('0 bytes')
  expect(plural(1, 'byte', 'bytes')).toBe('1 byte')
  expect(plural(1369, 'square', 'squares')).toBe('1,369 squares')
  expect([0, 1, 9, 10].map((n) => count(n, 'byte is', 'bytes are'))).toEqual([
    'No bytes are',
    'One byte is',
    'Nine bytes are',
    '10 bytes are',
  ])
  expect(count(3)).toBe('Three')
})

it('joins a list with commas and one "and"', () => {
  expect([[], ['A'], ['A', 'B'], ['A', 'B', 'C']].map(list)).toEqual(['', 'A', 'A and B', 'A, B and C'])
})

describe('rupees', () => {
  it('groups the Indian way and shows paise only when there are any', () => {
    expect([0, 18_000, -18_000, 10_643_300, 1_00_00_000_00, 18_050, 18_005].map((paise) => rupees(paise))).toEqual([
      '₹0',
      '₹180',
      '−₹180',
      '₹1,06,433',
      '₹1,00,00,000',
      '₹180.50',
      '₹180.05',
    ])
  })

  it('has words for a screen reader', () => {
    expect([100, 18_000, -18_050].map((paise) => rupees(paise, true))).toEqual([
      '1 rupee',
      '180 rupees',
      'minus 180 rupees and 50 paise',
    ])
  })
})

describe('length', () => {
  const at = (metres: number, options?: Parameters<typeof length>[1]) => plain(length(metres, options))

  it('changes unit as it grows', () => {
    expect([0, 4.2, 104, 1139, 1999.4, 1999.6, 2400, 5000, 6600, 9960, 35_000].map((m) => at(m))).toEqual([
      '0 m',
      '4 m',
      '104 m',
      '1,139 m',
      '1,999 m',
      '2 km',
      '2.4 km',
      '5 km',
      '6.6 km',
      '10 km',
      '35 km',
    ])
  })

  it('goes down to centimetres when asked', () => {
    expect([0, 0.3, 0.994, 0.996, 3.04, 4.5, 9.96, 12.6].map((m) => at(m, { fine: true }))).toEqual([
      '0 m',
      '30 cm',
      '99 cm',
      '1 m',
      '3 m',
      '4.5 m',
      '10 m',
      '13 m',
    ])
  })

  it('has words for a screen reader', () => {
    expect([1, 4, 2400].map((m) => length(m, { spoken: true }))).toEqual(['1 metre', '4 metres', '2.4 kilometres'])
  })
})

describe('duration', () => {
  const at = (ms: number, options?: Parameters<typeof duration>[1]) => plain(duration(ms, options))

  it('carries from 59 to 60', () => {
    expect([0, 400, 5000, 9940, 9960, 40_000, 59_400, 59_600, 140_000, 180_000, 3_599_600, 5_700_000].map((ms) => at(ms))).toEqual([
      '0 s',
      '0.4 s',
      '5 s',
      '9.9 s',
      '10 s',
      '40 s',
      '59 s',
      '1 min',
      '2 min 20 s',
      '3 min',
      '1 h',
      '1 h 35 min',
    ])
  })

  it('keeps a tenth while something is being dragged', () => {
    expect([700, 4000, 12_000].map((ms) => at(ms, { tenths: true }))).toEqual(['0.7 s', '4.0 s', '12 s'])
  })

  it('has words for a screen reader', () => {
    expect([1000, 180_000, 140_000].map((ms) => duration(ms, { spoken: true }))).toEqual([
      '1 second',
      '3 minutes',
      '2 minutes 20 seconds',
    ])
  })
})

it('writes a time of day, rounding down and wrapping at midnight', () => {
  expect([0, 540, 1381.67, 1440, 1441, -60].map(clock)).toEqual(['00:00', '09:00', '23:01', '00:00', '00:01', '23:00'])
})
