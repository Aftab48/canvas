import { describe, expect, it } from 'vitest'
import * as gps from '@/lib/gps'

const phone = { x: 0, y: 0 }
const noise = { sigma: 5, confidence: 0.95 }
/** Satellites 1,000 m away in these directions, in degrees. */
const around = (...directions: number[]) =>
  directions.map((degrees) => ({ x: 1000 * Math.cos((degrees * Math.PI) / 180), y: 1000 * Math.sin((degrees * Math.PI) / 180) }))
const judge = (satellites: gps.Point[], seed = 1) => gps.judgeLayout(satellites, phone, { ...noise, seed })

describe('the oval of a layout', () => {
  it('does not depend on the draw of the noise, and has none without a fix', () => {
    const square = around(45, 135, 225, 315)
    const oval = gps.layoutOval(square, phone, noise)
    expect(oval.ok && oval.radius).toBeCloseTo(8.65, 2)
    for (const seed of [1, 2, 3]) expect(judge(square, seed)).toMatchObject({ verdict: 'tight', oval })
    expect(gps.layoutOval(around(0, 90), phone, noise)).toEqual({ ok: false, status: 'no-fix' })
  })
})

describe('the verdict on a layout', () => {
  it('is the grade of the oval while there is one answer', () => {
    expect([around(0, 90, 180, 270), around(0, 25, 50, 135), around(60, 85, 110, 135)].map((sats) => judge(sats).verdict)).toEqual([
      'tight',
      'loose',
      'poor',
    ])
  })

  it('is "no-fix" under 30 degrees of fan, where the solver can call a place far away tight', () => {
    expect(judge(around(0, 10, 20, 29.9)).verdict).toBe('no-fix')
    // The case that tests/gps/solve.test.ts pins: a tight fix 900 m off.
    expect(judge(around(0, 0.3, 0.6, 1)).verdict).toBe('no-fix')
  })

  it('is "no-fix" where the oval reaches past 300 m, or where there is no answer at all', () => {
    const wide = around(0, 1, 32, 33)
    const oval = gps.layoutOval(wide, phone, noise)
    expect(oval.ok && oval.radius).toBeGreaterThan(300)
    expect(judge(wide)).toEqual({ verdict: 'no-fix', fan: expect.closeTo(33, 6) })
    expect(judge(around(0, 180)).verdict).toBe('no-fix')
  })

  it('is "two-places" when another place fits, with that place in the reading', () => {
    // Four in a line, 900 m above the phone.
    const reading = judge([-700, -250, 250, 700].map((x) => ({ x, y: -900 })))
    expect(reading.verdict).toBe('two-places')
    expect(reading.verdict !== 'no-fix' && gps.distance(reading.fix, reading.other!)).toBeGreaterThan(1500)
  })
})

describe('the caption of figure 1', () => {
  const caption = (verdict: gps.LayoutReading['verdict'], fan: number, last: 'none' | 'drag' | 'measure') =>
    gps.layoutCaption({ verdict, fan } as gps.LayoutReading, last)

  it('says what is wrong first, whatever the reader did', () => {
    for (const last of ['none', 'drag', 'measure'] as const) {
      expect(caption('no-fix', 20, last)).toBe('no-fix')
      expect(caption('two-places', 200, last)).toBe('two-places')
    }
  })

  it('speaks of the default state, then of the button, then of the grade', () => {
    expect(caption('tight', 238, 'none')).toBe('start')
    expect(caption('poor', 80, 'measure')).toBe('again')
    expect((['tight', 'loose'] as const).map((grade) => caption(grade, 150, 'drag'))).toEqual(['tight', 'loose'])
  })

  it('parts the two captions of a poor fix at 90 degrees', () => {
    expect([30, 89.9, 90, 180].map((fan) => caption('poor', fan, 'drag'))).toEqual([
      'poor-one-side',
      'poor-one-side',
      'poor-two-groups',
      'poor-two-groups',
    ])
  })
})
