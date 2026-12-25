import { describe, expect, it } from 'vitest'
import { balloons, isOnName, pointedAt, type Scene } from '@/content/phone-location/figures/circle-places'
import { draggedTo, FULL, moveOn, PHONE, reduce, SHEETS, START } from '@/content/phone-location/figures/circle-state'
import { NAMES, toStage } from '@/content/phone-location/figures/shared'
import { constrain, keyTarget } from '@/kit/geometry'
import { distance, oneSignal, type Point } from '@/lib/gps'

const { narrow, wide } = SHEETS

/** Every place that the arrow keys can take the satellite to, and those the phone pushes it to, on one of the drawings. */
const scenes = (sheet: typeof narrow): Scene[] => {
  const all: Scene[] = []
  for (let x = -550; x <= 550; x += 10)
    for (let y = -410; y <= 410; y += 10) {
      const satellite = draggedTo(sheet, toStage(sheet, { x, y }))
      const [first, second, ...others] = [satellite, PHONE, ...oneSignal(satellite, PHONE, FULL).others].map((at) => toStage(sheet, at)) as [Point, Point, ...Point[]]
      all.push({ satellite: first, phone: second, others })
    }
  return all
}

describe('the state of figure 2', () => {
  it('starts with the phone 1,500 billionths of a second from the satellite, on the largest circle that is dashed all round', () => {
    const { took, radius } = oneSignal(START.satellite, PHONE)
    expect(took).toBeCloseTo(1500, 1)
    expect(radius).toBeLessThanOrEqual(FULL)
  })

  it('moves the satellite, and comes back from Reset as the very same state', () => {
    const moved = reduce(START, { type: 'move', to: { x: 100, y: -50 } })
    expect(moved).toEqual({ satellite: { x: 100, y: -50 } })
    expect(reduce(moved, { type: 'reset' })).toBe(START)
  })

  it('lets the satellite go to the same places on both drawings, with its panels and their focus ring on the stage', () => {
    for (const [sheet, width, room] of [
      [narrow, 360, { x: 31, y: 22 }],
      // 620 px wide at the least, where a unit has 0.7 px.
      [wide, 880, { x: 44, y: 31 }],
    ] as const) {
      const far = (x: number, y: number) => constrain(moveOn(sheet), toStage(sheet, { x, y }), START.satellite)
      for (const x of [-9999, 9999])
        for (const y of [-9999, 9999]) {
          const at = far(x, y)
          expect(at.x).toBeGreaterThanOrEqual(room.x)
          expect(at.x).toBeLessThanOrEqual(width - room.x)
          expect(at.y).toBeGreaterThanOrEqual(room.y)
          expect(at.y).toBeLessThanOrEqual(440 - room.y)
          const { x: worldX, y: worldY } = draggedTo(sheet, at)
          expect([Math.abs(worldX), Math.abs(worldY)].map(Math.round)).toEqual([550, 410])
        }
    }
  })

  it('moves 10 m to the side that an arrow points to on the stage, and 100 m with Shift', () => {
    const pressed = (sheet: typeof narrow, key: string, far = false) => {
      const { x, y } = draggedTo(sheet, keyTarget(moveOn(sheet), toStage(sheet, START.satellite), key, far)!)
      return [Math.round(x) + 0, Math.round(y) + 0]
    }
    expect([pressed(wide, 'ArrowRight'), pressed(wide, 'ArrowUp', true)]).toEqual([[10, 0], [0, -100]])
    // Turned a quarter, up on the drawing is right in the world.
    expect([pressed(narrow, 'ArrowRight'), pressed(narrow, 'ArrowUp', true)]).toEqual([[0, 10], [100, 0]])
  })

  it('keeps the satellite 100 m from the phone, on the side it came from', () => {
    const above = draggedTo(wide, toStage(wide, { x: PHONE.x, y: PHONE.y - 30 }))
    expect(above.x).toBeCloseTo(PHONE.x, 9)
    expect(above.y).toBeCloseTo(PHONE.y - 100, 9)
    expect(distance(draggedTo(narrow, toStage(narrow, PHONE)), PHONE)).toBeCloseTo(100, 9)
  })
})

describe('the numbers of figure 2', () => {
  it('stand where the plan has them at rest', () => {
    const at = (sheet: typeof narrow) => scenes(sheet)[(55 * 83) + 41]!
    const [one, two] = balloons(at(narrow))
    expect([one.balloon, two!.balloon].map(({ x, y }) => [Math.round(x), Math.round(y)])).toEqual([[301, 66], [268, 393]])
    expect(Math.round(pointedAt(at(wide).others)!.x)).toBe(496)
  })

  it('have a place on both drawings wherever the satellite goes, beside a dashed phone that shows as a whole', () => {
    const shows = (width: number, half: Point) => ({ x, y }: Point) => x >= half.x && x <= width - half.x && y >= half.y && y <= 440 - half.y
    for (const scene of scenes(narrow)) {
      const [one, two] = balloons(scene)
      expect([one, two!].map(({ balloon }) => shows(360, { x: 12, y: 12 })(balloon))).toEqual([true, true])
    }
    for (const { others } of scenes(wide)) {
      const target = pointedAt(others)!
      expect([shows(NAMES.x, { x: 9, y: 17 })(target), isOnName(target)]).toEqual([true, false])
    }
  })
})
