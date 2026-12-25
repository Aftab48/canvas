import { distance, type Point } from './range'

/** How far a unit step in one direction can go before it leaves a box round the origin. */
const reach = (step: Point, half: Point) => Math.min(half.x / Math.abs(step.x), half.y / Math.abs(step.y))

/**
 * Keeps the direction of `offset` and clamps its length between the places where that direction leaves two boxes round
 * the origin. Figure 1: a satellite stays off the phone and on the stage, and only its direction counts.
 *
 * @param inner Half sizes of the box to stay out of.
 * @param outer Half sizes of the box to stay in.
 * @returns An offset of zero has no direction and comes back unchanged.
 */
export function alongRay(offset: Point, inner: Point, outer: Point): Point {
  const length = Math.hypot(offset.x, offset.y)
  if (length === 0) return offset
  const step = { x: offset.x / length, y: offset.y / length }
  const clamped = Math.min(Math.max(length, reach(step, inner)), reach(step, outer))
  return { x: clamped * step.x, y: clamped * step.y }
}

/**
 * The hour on a clock face laid round `centre` that a point stands at, 1 to 12, with 12 straight up. y points down, so
 * give it places on the stage: "Satellite B, 1 o'clock from the phone" has to agree with what a reader sees there.
 * Figures 1 and 6.
 */
export const oclock = (centre: Point, point: Point) =>
  (Math.round((Math.atan2(point.x - centre.x, centre.y - point.y) * 6) / Math.PI) + 12) % 12 || 12

/**
 * Pushes a point straight out from the nearest of the others until it is `gap` away. Farther than that, it stays where
 * it is. Figures 2 and 3. It looks at the nearest one only, so a push can end too close to another: check when there
 * is more than one.
 */
export function apart(point: Point, others: readonly Point[], gap: number): Point {
  let nearest: Point | null = null
  for (const other of others) if (!nearest || distance(point, other) < distance(point, nearest)) nearest = other
  if (!nearest) return point
  const between = distance(point, nearest)
  if (between >= gap) return point
  // On top of the other one there is no way out to prefer, so take +x.
  if (between === 0) return { x: nearest.x + gap, y: nearest.y }
  return {
    x: nearest.x + ((point.x - nearest.x) * gap) / between,
    y: nearest.y + ((point.y - nearest.y) * gap) / between,
  }
}

/**
 * The nearest point on the endless line through `a` and `b` if it is no farther than `within`, else the point itself.
 * Also the point itself when `a` and `b` are the same place. Figure 3, to line three satellites up.
 */
export function ontoLine(point: Point, a: Point, b: Point, within: number): Point {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const squared = dx * dx + dy * dy
  if (squared === 0) return point
  const along = ((point.x - a.x) * dx + (point.y - a.y) * dy) / squared
  const foot = { x: a.x + along * dx, y: a.y + along * dy }
  return distance(point, foot) <= within ? foot : point
}

/**
 * Turns one bead on a ring and pushes the beads ahead of it, in the direction of travel, so that neighbours keep
 * `gap` between them. Figure 6.
 *
 * @param angles Degrees, unwrapped and rising in ring order: [225, 315, 405, 495] for four evenly round. They stay
 *   within one turn of each other, so the first comes after the last again at 360 more. `gap` times the number of
 *   beads must be under 360.
 * @param to Where the bead goes, in degrees. It takes the short way round, so the direction of a pointer will do.
 */
export function bunch(angles: readonly number[], index: number, to: number, gap: number): number[] {
  const next = [...angles]
  const turn = (((to - next[index]!) % 360) + 540) % 360 - 180
  const way = turn < 0 ? -1 : 1
  next[index]! += turn
  for (let k = 1; k < next.length; k++) {
    const at = index + way * k
    const bead = (at + next.length) % next.length
    // A bead on the far side of the end of the list is a whole turn away.
    const lap = 360 * Math.floor(at / next.length)
    const least = next[(bead - way + next.length) % next.length]! + 360 * Math.floor((at - way) / next.length) + way * gap
    if ((next[bead]! + lap - least) * way < 0) next[bead] = least - lap
  }
  return next
}
