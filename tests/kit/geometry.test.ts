import { describe, expect, it } from 'vitest'
import {
  along,
  between,
  constrain,
  dimensionShape,
  dotsPath,
  isOnStage,
  keyTarget,
  layoutOf,
  leaderPoints,
  nearest,
  pathOf,
  reachOnStage,
  snapTo,
  toDrawing,
  type Move,
} from '@/kit/geometry'
import { figureId, slug } from '@/kit/ids'

const wide = layoutOf('wide', 400)
const narrow = layoutOf('narrow', 300)
const p = (x: number, y: number) => ({ x, y })

describe('ids', () => {
  it('hold the figure, the local name and the layout', () => {
    expect(figureId(3)).toBe('figure-3')
    expect(figureId(0, 'mask', 'narrow')).toBe('figure-0-mask-narrow')
    expect(figureId(3, 'hatch', 'wide')).not.toBe(figureId(3, 'hatch', 'narrow'))
  })

  it('take their local name from a label', () => {
    expect(slug('Check bytes')).toBe('check-bytes')
    expect(slug('Wi-Fi and cell help')).toBe('wi-fi-and-cell-help')
  })
})

describe('pointer to drawing', () => {
  it('scales with the stage', () => {
    const box = { left: 100, top: 50, width: 440, height: 200 }
    expect(toDrawing(box, wide, 100, 50)).toEqual(p(0, 0))
    expect(toDrawing(box, wide, 320, 150)).toEqual(p(440, 200))
    expect(toDrawing(box, wide, 540, 250)).toEqual(p(880, 400))
  })

  it('measures from the middle when the box is taller than the drawing', () => {
    // 320 px wide, so the 300-unit drawing is 266.67 px tall in a box that is never under 300.
    const box = { left: 0, top: 0, width: 320, height: 300 }
    expect(toDrawing(box, narrow, 160, 150)).toEqual(p(180, 150))
    expect(toDrawing(box, narrow, 0, 150 - 400 / 3).y).toBeCloseTo(0)
  })

  it('knows what is off the stage', () => {
    expect(isOnStage(p(0, 300), narrow)).toBe(true)
    expect(isOnStage(p(361, 10), narrow)).toBe(false)
  })
})

describe('snapping', () => {
  it('counts from where the grid starts', () => {
    expect(snapTo(17, 5)).toBe(15)
    expect(snapTo(12.2, 1, 9.5)).toBe(12.5)
  })

  it('finds the nearest place', () => {
    expect(nearest([p(0, 0), p(10, 0), p(10, 10)], p(9, 7))).toBe(2)
  })
})

describe('a free handle', () => {
  const move: Move = { kind: 'free', step: 8, bounds: { x: [20, 100], y: [30, 90] } }

  it('stays in its bounds', () => {
    expect(constrain(move, p(500, -5), p(50, 50))).toEqual(p(100, 30))
    expect(constrain(move, p(55.5, 60), p(50, 50))).toEqual(p(55.5, 60))
  })

  it('snaps to a grid that starts at its bounds', () => {
    expect(constrain({ ...move, snap: true }, p(33, 47), p(50, 50))).toEqual(p(36, 46))
  })

  it('goes one step on an arrow and ten on Shift', () => {
    expect(keyTarget(move, p(50, 50), 'ArrowRight', false)).toEqual(p(58, 50))
    expect(keyTarget(move, p(50, 50), 'ArrowUp', false)).toEqual(p(50, 42))
    expect(keyTarget({ ...move, step: 2 }, p(50, 50), 'ArrowDown', true)).toEqual(p(50, 70))
    expect(keyTarget(move, p(50, 50), 'ArrowLeft', true)).toEqual(p(20, 50))
    expect(keyTarget(move, p(50, 50), 'a', false)).toBeUndefined()
  })
})

describe('a handle on a line', () => {
  const move: Move = { kind: 'line', axis: 'x', step: 5, from: 10, to: 200 }

  it('leaves the other axis alone', () => {
    expect(constrain(move, p(90, 999), p(50, 40))).toEqual(p(90, 40))
    expect(keyTarget(move, p(50, 40), 'End', false)).toEqual(p(200, 40))
  })

  it('takes Up for more, as a slider does', () => {
    expect(keyTarget(move, p(50, 40), 'ArrowUp', false)).toEqual(p(55, 40))
    expect(keyTarget(move, p(50, 40), 'ArrowDown', true)).toEqual(p(10, 40))
  })

  it('points the way the arrow does when it runs up the page', () => {
    const upwards: Move = { kind: 'line', axis: 'y', step: 5, from: 200, to: 10 }
    expect(keyTarget(upwards, p(50, 100), 'ArrowUp', false)).toEqual(p(50, 95))
    expect(keyTarget(upwards, p(50, 100), 'ArrowRight', false)).toEqual(p(50, 95))
    expect(keyTarget(upwards, p(50, 100), 'Home', false)).toEqual(p(50, 200))
  })
})

describe('a handle with stops', () => {
  const stops = [p(0, 0), p(50, 50), p(100, 0)]
  const move: Move = { kind: 'stops', stops }

  it('goes to the nearest, and through them in order', () => {
    expect(constrain(move, p(60, 30), stops[0]!)).toBe(stops[1])
    expect(keyTarget(move, stops[0]!, 'ArrowDown', false)).toBe(stops[1])
    expect(keyTarget(move, stops[1]!, 'ArrowLeft', false)).toBe(stops[0])
    expect(keyTarget(move, stops[2]!, 'ArrowRight', false)).toBe(stops[2])
    expect(keyTarget(move, stops[0]!, 'ArrowRight', true)).toBe(stops[2])
    expect(keyTarget(move, stops[2]!, 'Home', false)).toBe(stops[0])
  })

  it('can take Up for the next one', () => {
    expect(keyTarget({ ...move, up: 'next' }, stops[1]!, 'ArrowUp', false)).toBe(stops[2])
    expect(keyTarget({ ...move, up: 'next' }, stops[1]!, 'ArrowRight', false)).toBe(stops[2])
    expect(keyTarget({ ...move, up: 'next' }, stops[1]!, 'ArrowDown', false)).toBe(stops[0])
  })
})

describe('the reach of a handle', () => {
  const plain = { width: 24, height: 24 }

  it('keeps half a touch area on the stage, wherever that stands beside the point', () => {
    expect(reachOnStage(narrow, plain, plain)).toEqual({ x: [22, 338], y: [22, 278] })
    expect(reachOnStage(narrow, plain, { width: 44, height: 44, dx: 13 })).toEqual({ x: [18.5, 325], y: [22, 278] })
    const { x } = reachOnStage(wide, plain, plain)
    expect(x[0] * wide.px).toBeCloseTo(22)
    expect((880 - x[1]) * wide.px).toBeCloseTo(22)
  })

  it('keeps the focus ring there too, round a look that is larger than the touch area', () => {
    expect(reachOnStage(narrow, { width: 49, height: 30 }, plain)).toEqual({ x: [31, 329], y: [22, 278] })
    expect(reachOnStage(narrow, { width: 60, height: 20, dx: 10 }, plain).x).toEqual([26.5, 313.5])
    // In units the look grows with the drawing, and its ring doesn't.
    expect(reachOnStage(wide, { width: 100, height: 100, units: true }, plain).x[0]).toBeCloseTo(50 + 6.5 / wide.px)
  })
})

describe('leaders', () => {
  it('run level and then at 45 degrees', () => {
    expect(leaderPoints(p(650, 180), p(400, 230))).toEqual([p(650, 180), p(450, 180), p(400, 230)])
  })

  it('are one straight line when they can be', () => {
    expect(leaderPoints(p(10, 10), p(90, 10))).toEqual([p(10, 10), p(90, 10)])
    expect(leaderPoints(p(10, 10), p(40, 40))).toEqual([p(10, 10), p(40, 40)])
  })

  it('run upright when the target is mostly above or below', () => {
    expect(leaderPoints(p(0, 0), p(10, 60))).toEqual([p(0, 0), p(0, 50), p(10, 60)])
  })
})

describe('dimension lines', () => {
  const shape = (length: number, text = '35 km', options?: Parameters<typeof dimensionShape>[4]) =>
    dimensionShape(p(100, 50), p(100 + length, 50), text, narrow, options)

  it('put the value in the break when there is room', () => {
    const { lines, heads, label } = shape(120)
    expect(lines).toEqual([[p(100, 50), p(220, 50)]])
    expect(heads.map(({ at }) => at)).toEqual([p(100, 50), p(220, 50)])
    expect(heads[0]!.from).toEqual(p(220, 50))
    expect(label).toEqual({ at: p(160, 50), toX: 0, toY: 0 })
  })

  it('flip the arrows outside when the gap is short, with the value at either end', () => {
    const { lines, heads, label } = shape(20)
    expect(lines).toEqual([[p(84, 50), p(136, 50)]])
    expect(heads[0]).toEqual({ at: p(100, 50), from: p(84, 50) })
    expect(label.at.x).toBe(140)
    expect(label.toX).toBe(1)
    expect(shape(20, '35 km', { beyond: 'start' }).label).toEqual({ at: p(80, 50), toX: -1, toY: -0 })
  })

  it('need less room for a level value on an upright line', () => {
    const upright = (length: number) => dimensionShape(p(0, 0), p(0, length), 'a long value', narrow)
    expect(upright(50).heads[0]!.from).toEqual(p(0, 50))
    expect(shape(50, 'a long value').lines[0]![0]!.x).toBeLessThan(100)
  })

  it('go by the smallest window that shows the wide layout', () => {
    const inWide = (length: number) => dimensionShape(p(0, 0), p(length, 0), '35 km', wide).label.toX
    // 80 units are 80 px at 880 and 56 px at 620, which is too few.
    expect(inWide(80)).toBe(1)
    expect(inWide(100)).toBe(0)
  })

  it('of a reach have no arrowhead at the near end', () => {
    expect(shape(120, '35 km', { reach: true }).heads).toEqual([{ at: p(220, 50), from: p(100, 50) }])
    const beyond = shape(30, '35 km', { reach: true })
    expect(beyond.lines).toEqual([[p(100, 50), p(130, 50)]])
    expect(beyond.label.toX).toBe(1)
    const short = shape(10, '35 km', { reach: true })
    expect(short.heads).toEqual([{ at: p(110, 50), from: p(126, 50) }])
  })

  it('can have the value beyond an end when it would fit in the line, and keep their arrows inside', () => {
    const { lines, heads, label } = shape(120, '35 km', { outside: true })
    expect(lines).toEqual([[p(100, 50), p(220, 50)]])
    expect(heads.map(({ at, from }) => [at.x, from.x])).toEqual([[100, 220], [220, 100]])
    expect([label.at.x, label.toX]).toEqual([224, 1])
    const before = shape(120, '35 km', { outside: true, beyond: 'start' }).label
    expect([before.at.x, before.toX]).toEqual([96, -1])
    // Too short for two arrowheads, whatever stands beside it.
    expect(shape(20, '35 km', { outside: true })).toEqual(shape(20))
    const reach = shape(120, '35 km', { outside: true, reach: true })
    expect([reach.heads.length, reach.label.at.x]).toEqual([1, 224])
  })

  it('survive a gap of nothing', () => {
    expect(JSON.stringify(shape(0))).not.toContain('null')
  })
})

it('writes paths with two decimals', () => {
  expect(pathOf([p(1 / 3, 2), p(4, 5.006)])).toBe('M0.33 2L4 5.01')
  expect(dotsPath([p(1, 2), p(3, 4)])).toBe('M1 2h.01M3 4h.01')
})

describe('a route', () => {
  const corner = [p(0, 0), p(30, 0), p(30, 10)]

  it('is as long as all its pieces', () => {
    expect(along(corner, 0)).toEqual(p(0, 0))
    expect(along(corner, 0.5)).toEqual(p(20, 0))
    expect(along(corner, 0.75)).toEqual(p(30, 0))
    expect(along(corner, 1)).toEqual(p(30, 10))
  })

  it('survives having no length', () => {
    expect(along([p(5, 5), p(5, 5)], 0.5)).toEqual(p(5, 5))
  })
})

describe('numbers that settle', () => {
  it('go from the old value to the new one', () => {
    expect(between({ x: 10, y: 4 }, { x: 20, y: 4 }, 0)).toEqual({ x: 10, y: 4 })
    expect(between({ x: 10, y: 4 }, { x: 20, y: 0 }, 0.25)).toEqual({ x: 12.5, y: 3 })
  })

  it('go at once if they have nowhere to come from', () => {
    expect(between({ x: 10 }, { x: 20, y: 8 }, 0)).toEqual({ x: 10, y: 8 })
    // A figure keeps NaN as null, because it compares its numbers as JSON.
    for (const nowhere of [NaN, Infinity, null as unknown as number]) expect(between({ x: nowhere }, { x: 20 }, 0.5)).toEqual({ x: 20 })
    expect(between({ x: 10 }, { x: NaN }, 0.5)).toEqual({ x: NaN })
  })
})
