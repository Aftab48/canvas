import { describe, expect, it } from 'vitest'
import { PHONE, pointAt, pointLevelWith, SATELLITE, SHEETS } from '@/content/phone-location/figures/timing-map'
import * as gps from '@/lib/gps'
import { phoneLocationFigure4 as words } from '@/strings/en'

const reading = (error: number) => gps.tooFar(gps.range(error * gps.NANOSECOND))

describe('how much too far, in things a reader has walked past', () => {
  it('has nothing at 0, and changes its measure at 45 cm, 5 m and 50 m', () => {
    expect([0, 0.01, 0.449, 0.45, 4.99, 5, 49.99, 50].map((metres) => gps.tooFar(metres).verdict)).toEqual([
      'right',
      'ruler',
      'ruler',
      'part-car',
      'part-car',
      'cars',
      'cars',
      'pitches',
    ])
  })

  it('counts whole cars of 5 m and half pitches of 100 m', () => {
    expect([5, 7.4, 7.6, 49.99].map((metres) => gps.tooFar(metres).count)).toEqual([1, 1, 2, 10])
    expect([50, 74, 76, 150, 299.8].map((metres) => gps.tooFar(metres).count)).toEqual([0.5, 0.5, 1, 1.5, 3])
  })

  it('has one caption for the right timing, one with pitches and one for everything shorter', () => {
    expect([0, 0.3, 3, 30, 150].map((metres) => gps.tooFarCaption(gps.tooFar(metres)))).toEqual(['right', 'too-far', 'too-far', 'too-far', 'pitches'])
  })
})

describe('the words of figure 4', () => {
  const verdictAt = (error: number) => {
    const { verdict, count } = reading(error)
    return words.verdict[verdict](count)
  }

  it('has a verdict for every place of the slider, and never one with a gap in it', () => {
    const verdicts = new Set(Array.from({ length: 1001 }, (_, error) => verdictAt(error)))
    expect([...verdicts]).toEqual([
      'Right on the phone',
      'About a school ruler too far',
      'Less than a car length too far',
      'About one car length too far',
      ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((cars) => `About ${cars} car lengths too far`),
      'About half a pitch too far',
      'About one pitch too far',
      'About one and a half pitches too far',
      'About two pitches too far',
      'About two and a half pitches too far',
      'About three pitches too far',
    ])
  })

  it('says football pitches in the caption, in the singular up to one', () => {
    const caption = (pitches: number) => words.caption.pitches({ error: '', distance: '', pitches })
    expect([0.5, 1, 1.5].map((pitches) => caption(pitches).split(', ')[1])).toEqual([
      'about half a football pitch.',
      'about one football pitch.',
      'about one and a half football pitches.',
    ])
  })
})

describe('the two drawings of figure 4', () => {
  it('has the satellite and the phone 300 m apart, as the description says, and level on both', () => {
    expect(gps.distance(SATELLITE, PHONE)).toBe(300)
    expect(PHONE.y).toBe(SATELLITE.y)
    for (const sheet of Object.values(SHEETS)) {
      const { x, y } = pointAt(sheet, 300, 0)
      expect([x, y]).toEqual([sheet.x + 300 * sheet.scale, sheet.y])
    }
  })

  it('finds places that lie on the circle', () => {
    for (const sheet of Object.values(SHEETS))
      for (const radius of [300, 450, 600]) {
        const from = (point: gps.Point) => gps.distance(point, sheet) / sheet.scale
        expect(from(pointAt(sheet, radius, -40))).toBeCloseTo(radius, 9)
        expect(from(pointLevelWith(sheet, radius, 40))).toBeCloseTo(radius, 9)
      }
  })
})
