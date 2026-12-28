import { describe, expect, it } from 'vitest'
import { gapTo } from '@/content/phone-location/figures/city-balloons'
import { leaves, mapOn, onSheet } from '@/content/phone-location/figures/city-map'
import { CITY, FIRST, LAST, MODEL, moveOn, reduce, SHEETS, START } from '@/content/phone-location/figures/city-state'
import { toStage, toWorld } from '@/content/phone-location/figures/shared'
import { keyTarget, layoutOf } from '@/kit/geometry'
import { distance, judgeCity, type Point } from '@/lib/gps'

const LAYOUTS = [layoutOf('narrow', 420), layoutOf('wide', 440)]

describe('the state of figure 7', () => {
  it('walks, and flips a switch, and knows that it has been touched', () => {
    const walked = reduce(START, { type: 'walk', to: { x: 200.004, y: 180 } })
    expect(walked).toEqual({ ...START, phone: { x: 200, y: 180 }, touched: true })
    expect(reduce(walked, { type: 'help', on: true })).toEqual({ ...walked, help: true })
    expect(reduce(START, { type: 'reflections', on: false })).toEqual({ ...START, reflections: false, touched: true })
  })

  it('comes back from Reset as the very same state', () => {
    expect(reduce(reduce(START, { type: 'help', on: true }), { type: 'reset' })).toBe(START)
    expect(START.touched).toBe(false)
  })

  it('takes the same steps on both drawings, 2 m to a key and 20 with Shift, and stops at the same places', () => {
    const into = { narrow: 'ArrowUp', wide: 'ArrowRight' }
    const across = { narrow: 'ArrowRight', wide: 'ArrowDown' }
    for (const { name } of LAYOUTS) {
      const sheet = SHEETS[name]
      const press = (state: typeof START, key: string, far = false) =>
        reduce(state, { type: 'walk', to: toWorld(sheet, keyTarget(moveOn(sheet), toStage(sheet, state.phone), key, far)!) })
      expect(press(START, into[name]).phone).toEqual({ x: 168, y: 180 })
      expect([1, 2, 3, 4].reduce((state) => press(state, into[name], true), START).phone).toEqual({ x: 246, y: 180 })
      const corner = Array.from({ length: 20 }).reduce<typeof START>((state) => press(press(state, into[name], true), across[name], true), START)
      expect(corner.phone).toEqual(LAST)
    }
  })
})

describe('the way from a building to a drawing', () => {
  it('turns it with the sheet', () => {
    expect(onSheet(SHEETS.narrow, CITY.buildings[0]!)).toEqual({ x: 90, y: 200, width: 60, height: 40 })
    const { x, y, width, height } = onSheet(SHEETS.wide, CITY.buildings[0]!)
    expect([x, y, width, height].map(Math.round)).toEqual([404, 112, 48, 72])
  })

  it('cuts the way to a satellite at the frame, and leaves a point inside it alone', () => {
    const frame = { x: [0, 100], y: [0, 50] } as const
    expect(leaves({ x: 50, y: 25 }, { x: 250, y: 25 }, frame)).toEqual({ x: 100, y: 25 })
    expect(leaves({ x: 50, y: 25 }, { x: 0, y: -25 }, frame)).toEqual({ x: 25, y: 0 })
    expect(leaves({ x: 50, y: 25 }, { x: 60, y: 30 }, frame)).toEqual({ x: 60, y: 30 })
  })
})

describe.each(LAYOUTS)('the $name drawing, with the phone at every fourth metre', (layout) => {
  const { name, px, width, height } = layout
  const away = (a: Point, b: Point) => distance(a, b) * px
  const maps = [false, true].flatMap((help) => {
    const all = []
    for (let x = FIRST.x; x <= LAST.x; x += 4)
      for (let y = FIRST.y; y <= LAST.y; y += 4) {
        const reading = judgeCity(CITY, { x, y }, { help, reflections: true }, MODEL)
        all.push({ reading, help, map: mapOn(layout, reading, { x, y }, reading.dot ? `${Math.round(reading.dot.miss)} m` : '') })
      }
    return all
  })

  it('has a balloon beside every part, but for a handful of places where the dot has none', () => {
    const missing = { 1: 0, 2: 0, 3: 0, 4: 0 }
    for (const { reading, help, map } of maps) {
      const has = (n: number) => map.balloons.some((balloon) => balloon.n === n)
      if (map.dot && !has(1)) missing[1]++
      if (reading.late && !has(2)) missing[2]++
      if (reading.blocked && !has(3)) missing[3]++
      if (help && !has(4)) missing[4]++
      expect(map.detour === null).toBe(reading.late === 0)
    }
    expect(missing).toMatchObject({ 2: 0, 3: 0, 4: 0 })
    expect(missing[1]).toBeLessThan(maps.length / 500)
  })

  it('keeps the balloons on the stage and off the phone, the dot, the satellites, the crosses and each other', () => {
    /** The nearest that a balloon ever comes to each kind of thing, in pixels between their middles. */
    const least = { edge: Infinity, phone: Infinity, dot: Infinity, satellite: Infinity, cross: Infinity, balloon: Infinity }
    const see = (kind: keyof typeof least, gap: number) => (least[kind] = Math.min(least[kind], gap))
    for (const { map } of maps)
      for (const [i, { at }] of map.balloons.entries()) {
        see('edge', Math.min(at.x, width - at.x, at.y, height - at.y) * px)
        see('phone', away(at, map.phone))
        if (map.dot) see('dot', away(at, map.dot.at))
        for (const { state, points } of map.signals) {
          see('satellite', away(at, points[0]))
          if (state === 'blocked') see('cross', away(at, points[1]!))
        }
        for (const other of map.balloons.slice(i + 1)) see('balloon', away(at, other.at))
      }
    // Half of a balloon is 9, of the phone's disc 17, of the dot and a cross 6, and of a satellite 11 at its flattest.
    expect(least.edge).toBeGreaterThan(9)
    expect(least.phone).toBeGreaterThan(9 + 17)
    expect(least.dot).toBeGreaterThan(9 + 6)
    expect(least.satellite).toBeGreaterThan(9 + 11)
    expect(least.cross).toBeGreaterThan(9 + 6)
    // 10 px between two balloons, or they read as a pair. Places are rounded to sixty-fourths of a unit.
    expect(least.balloon).toBeGreaterThan(9 + 9 + 9.9)
  })

  it('runs no leader over the phone or the dot on its way to another part', () => {
    const over = maps.flatMap(({ map: { balloons, phone, dot } }) =>
      balloons.filter(({ n, at, to }) => {
        const leader = { from: at, to, half: 0 }
        return n !== 1 && (gapTo(phone, leader) * px < 17 || (dot && gapTo(dot.at, leader) * px < 6))
      }),
    )
    expect(over).toEqual([])
  })

  it('has every leader exactly level, upright or at 45 degrees, or the kit would bend it', () => {
    for (const { map } of maps)
      for (const { at, to } of map.balloons) {
        const [x, y] = [Math.abs(at.x - to.x), Math.abs(at.y - to.y)]
        expect(x === 0 || y === 0 || x === y).toBe(true)
      }
  })

  it('has no leader along a wall, where nobody could see it', () => {
    const walls = CITY.buildings.flatMap((building) => {
      const { x, y, width, height } = onSheet(SHEETS[name], building)
      const corners = [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }]
      return corners.map((from, i) => ({ from, to: corners[(i + 1) % 4]!, half: 0 }))
    })
    const along = maps.flatMap(({ map }) =>
      map.balloons.filter(({ at, to }) => {
        const middle = { x: (at.x + to.x) / 2, y: (at.y + to.y) / 2 }
        return walls.some((wall) => gapTo(middle, wall) * px < 1.9 && gapTo(to, wall) * px < 1.9)
      }),
    )
    expect(along).toEqual([])
  })

  it('points at a dot that is off the stage with an arrow that no satellite covers', () => {
    const arrows = maps.filter(({ map }) => map.dot && !map.dot.isSeen)
    expect(arrows.length).toBeGreaterThan(0)
    for (const { map } of arrows) for (const { points } of map.signals) expect(away(map.dot!.at, points[0])).toBeGreaterThanOrEqual(11)
  })

  it(name === 'narrow' ? 'writes the detour on a building' : 'writes the detour beside its balloon', () => {
    for (const { map } of maps) {
      const balloon = map.balloons.find(({ n }) => n === 2)
      expect(balloon?.side === undefined).toBe(name === 'narrow' || !map.detour)
      const at = map.detour?.at
      expect(!!at).toBe(name === 'narrow' && !!map.detour)
      // By 24 units at the sides, which is half of "+100 m" and the space round it.
      if (at)
        expect(
          CITY.buildings.map((building) => onSheet(SHEETS.narrow, building)).some(
            (on) => at.x - on.x >= 24 && on.x + on.width - at.x >= 24 && at.y - on.y >= 14 && on.y + on.height - at.y >= 14,
          ),
        ).toBe(true)
    }
  })
})
