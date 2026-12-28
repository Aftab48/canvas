import { describe, expect, it } from 'vitest'
import { draggedTo, reduce, satelliteAt, SKIES, START } from '@/content/phone-location/figures/drag-state'
import { signalPath, tagPlace, toStage, toStageAngle, toWorld } from '@/content/phone-location/figures/shared'

const near = (at: { x: number; y: number }, x: number, y: number) => {
  expect(at.x).toBeCloseTo(x, 6)
  expect(at.y).toBeCloseTo(y, 6)
}

describe('the state of figure 1', () => {
  it('moves one satellite, puts it in front and leaves the timings alone', () => {
    const moved = reduce(START, { type: 'move', satellite: 1, to: { x: -600, y: -300 } })
    expect(moved.satellites).toEqual([START.satellites[0], { x: -600, y: -300 }, START.satellites[2], START.satellites[3]])
    expect(moved).toMatchObject({ seed: 1, last: 'drag', front: 1 })
  })

  it('draws the next timings with every satellite where it was', () => {
    const again = reduce(reduce(START, { type: 'measure' }), { type: 'measure' })
    expect(again).toMatchObject({ satellites: START.satellites, seed: 3, last: 'measure' })
  })

  it('comes back from Reset as the very same state, with nothing marked as changed', () => {
    expect(reduce(reduce(START, { type: 'measure' }), { type: 'reset' })).toBe(START)
    expect([START.last, START.front]).toEqual(['none', null])
  })
})

describe('where a satellite stands', () => {
  const { narrow, wide } = SKIES

  it('stays off the phone, keeps its direction, and is null on top of it', () => {
    near(draggedTo(narrow, { x: 60, y: 160 })!, -600, -300)
    // 10 units to the right of the phone's middle, pushed out to 92.
    near(draggedTo(narrow, { x: 190, y: 220 })!, 460, 0)
    expect(draggedTo(narrow, { x: 182, y: 222 })).toBeNull()
  })

  it('is pulled in on the narrow drawing when the wide one had more room, and only the drawing changes', () => {
    const far = draggedTo(wide, { x: 600, y: 220 })!
    near(far, 266 / 0.24, 0)
    near(satelliteAt(narrow, far), 328, 220)
    near(satelliteAt(wide, far), 576, 220)
  })
})

describe('the way from the world to a drawing', () => {
  // The sheets of figure 2: its phone on both, as tests/gps/essay.test.ts has them.
  const flat = { x: 310, y: 220, scale: 0.45 }
  const turned = { x: 180, y: 220, scale: 0.36, turned: true }
  const phone = { x: 359.75, y: 269.81 }

  it('goes there and back, also where the sheet is turned', () => {
    near(toStage(flat, phone), 471.8875, 341.4145)
    near(toStage(turned, phone), 277.1316, 90.49)
    for (const sheet of [flat, turned]) near(toWorld(sheet, toStage(sheet, phone)), phone.x, phone.y)
  })

  it('turns an angle with the sheet, so that what points right in the world points up', () => {
    expect([toStageAngle(flat, 0), toStageAngle(turned, 0)]).toEqual([0, -90])
    const up = toStage(turned, { x: 1, y: 0 })
    near({ x: up.x - 180, y: up.y - 220 }, 0, -0.36)
  })

  it('draws a signal from the phone outwards, and puts the letter of a circle on it, 35 degrees past the phone', () => {
    expect(signalPath({ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 9, y: 1 })).toBe('M9 1L5 5L0 0')
    const tag = tagPlace({ x: 10, y: 10 }, { x: 60, y: 10 }, 100)
    near(tag, 10 + 100 * Math.cos((35 * Math.PI) / 180), 10 + 100 * Math.sin((35 * Math.PI) / 180))
  })
})
