import { describe, expect, it } from 'vitest'
import { balloonsOn } from '@/content/phone-location/figures/clock-map'
import { PUZZLE, SHEETS } from '@/content/phone-location/figures/clock-state'
import { toStage } from '@/content/phone-location/figures/shared'
import * as gps from '@/lib/gps'

describe('the numbers on the drawing of figure 5', () => {
  /** The places of the slider at which a balloon has a circle running through it or along its edge. */
  function taken(layout: { name: 'narrow' | 'wide'; px: number }, balloon: 'phone' | 'miss') {
    const { [layout.name]: sheet } = SHEETS
    return Array.from({ length: 51 }, (_, i) => i * 20).filter((off) => {
      const clock = gps.readClock(PUZZLE, off)
      // Where the circles meet there is no miss. Wide, both numbers stand in the column until the circles are too small.
      if (off === 500 || (layout.name === 'wide' && off < 500)) return false
      const at = balloonsOn(layout, clock, off > 500)[balloon]
      return PUZZLE.satellites.some((satellite, i) => {
        const line = Math.abs(gps.distance(toStage(sheet, satellite), at) - clock.radii[i]! * sheet.scale)
        return line * layout.px < 9.5
      })
    })
  }

  it('keep off the circles as they shrink, but for two places on a phone where the miss has no room', () => {
    expect(taken({ name: 'narrow', px: 1 }, 'phone')).toEqual([])
    expect(taken({ name: 'narrow', px: 1 }, 'miss')).toEqual([320, 340])
    expect(taken({ name: 'wide', px: 0.7 }, 'phone')).toEqual([])
    expect(taken({ name: 'wide', px: 0.7 }, 'miss')).toEqual([])
  })
})
