import { distance, type Point } from './range'

/** A rectangle. `x` and `y` are its corner with the smallest coordinates; `width` and `height` are positive. Metres. */
export interface Building {
  x: number
  y: number
  width: number
  height: number
}

export interface Visibility {
  /**
   * - `direct`: nothing in the way.
   * - `reflected`: the straight path is blocked, and the signal arrives late off a wall.
   * - `blocked`: the signal does not arrive.
   */
  state: 'direct' | 'reflected' | 'blocked'
  /** Metres the signal travels beyond the straight distance. 0 unless reflected, and never negative. */
  extra: number
  /**
   * The line to draw, starting at the satellite. Direct: ends at the phone. Reflected: satellite, bounce point,
   * phone. Blocked: ends where the signal hits the first building.
   */
  path: Point[]
  /** Index of the first building across the straight path, counted from the satellite, or null. */
  blockedBy: number | null
  /** Index of the building whose wall the signal bounced off, or null. */
  reflectedBy: number | null
}

/** How far along a to b (0 to 1) the line enters the building, or null when it stays out. Touching is staying out. */
function entry(a: Point, b: Point, building: Building): number | null {
  let near = 0
  let far = 1
  for (const [from, step, low, high] of [
    [a.x, b.x - a.x, building.x, building.x + building.width],
    [a.y, b.y - a.y, building.y, building.y + building.height],
  ] as const) {
    if (step === 0) {
      if (from <= low || from >= high) return null
      continue
    }
    const t1 = (low - from) / step
    const t2 = (high - from) / step
    near = Math.max(near, Math.min(t1, t2))
    far = Math.min(far, Math.max(t1, t2))
  }
  return near < far ? near : null
}

const isClear = (a: Point, b: Point, buildings: readonly Building[]) => buildings.every((it) => entry(a, b, it) === null)

/** The four walls of a building. `outward` says on which side of the wall the street is. */
const walls = ({ x, y, width, height }: Building) =>
  [
    { across: 'x', along: 'y', at: x, outward: -1, from: y, to: y + height },
    { across: 'x', along: 'y', at: x + width, outward: 1, from: y, to: y + height },
    { across: 'y', along: 'x', at: y, outward: -1, from: x, to: x + width },
    { across: 'y', along: 'x', at: y + height, outward: 1, from: x, to: x + width },
  ] as const

/** Whether a point is inside a building. On the wall counts as outside. Figure 7, to say "indoors". */
export const isIndoors = (point: Point, buildings: readonly Building[]) =>
  buildings.some((b) => point.x > b.x && point.x < b.x + b.width && point.y > b.y && point.y < b.y + b.height)

/**
 * Whether a satellite's signal reaches the phone, and by which path. Figure 7.
 *
 * A clear straight path always wins. A blocked signal is lost, or with `reflections` on it arrives by the shortest
 * single bounce off a wall, if there is one. A phone inside a building receives nothing: every path crosses its walls.
 *
 * ponytail: one bounce only. A narrow street in life also carries double bounces; add them if a figure ever shows one.
 */
export function visible(
  satellite: Point,
  phone: Point,
  buildings: readonly Building[],
  { reflections = false }: { reflections?: boolean } = {},
): Visibility {
  let blockedBy: number | null = null
  let hit = Infinity
  buildings.forEach((building, index) => {
    const t = entry(satellite, phone, building)
    if (t !== null && t < hit) {
      hit = t
      blockedBy = index
    }
  })
  if (blockedBy === null) return { state: 'direct', extra: 0, path: [satellite, phone], blockedBy, reflectedBy: null }

  const result: Visibility = {
    state: 'blocked',
    extra: 0,
    path: [
      satellite,
      { x: satellite.x + hit * (phone.x - satellite.x), y: satellite.y + hit * (phone.y - satellite.y) },
    ],
    blockedBy,
    reflectedBy: null,
  }
  if (!reflections) return result

  let shortest = Infinity
  buildings.forEach((building, index) => {
    for (const { across, along, at, outward, from, to } of walls(building)) {
      const before = satellite[across] - at
      const after = phone[across] - at
      if (before * outward <= 0 || after * outward <= 0) continue
      // Mirror the phone in the wall. The bounced path is as long as the straight line to that image.
      const sideways = phone[along] - satellite[along]
      const length = Math.hypot(before + after, sideways)
      const spot = satellite[along] + (before / (before + after)) * sideways
      if (length >= shortest || spot <= from || spot >= to) continue
      const bounce = across === 'x' ? { x: at, y: spot } : { x: spot, y: at }
      if (!isClear(satellite, bounce, buildings) || !isClear(bounce, phone, buildings)) continue
      shortest = length
      result.state = 'reflected'
      result.extra = Math.max(0, length - distance(satellite, phone))
      result.path = [satellite, bounce, phone]
      result.reflectedBy = index
    }
  })
  return result
}
