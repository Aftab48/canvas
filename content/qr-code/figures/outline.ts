import type { Point } from '@/lib/qr'

/**
 * The outline of a set of squares, in units of one square, as closed loops with a corner only where it turns. A dash
 * pattern runs evenly along it, and it can be filled too: a hole runs the other way round from the loop outside it.
 */
export function outlinePath(squares: ReadonlySet<number>, size: number) {
  const across = size + 1
  /** Every side with nothing beyond it, from corner to corner, with the square on its right. */
  const sides = new Map<number, number[]>()
  const add = (from: number, step: number) => {
    const steps = sides.get(from)
    if (steps) steps.push(step)
    else sides.set(from, [step])
  }
  for (const square of squares) {
    const column = square % size
    const corner = square + Math.floor(square / size)
    if (!squares.has(square - size)) add(corner, 1)
    if (column === size - 1 || !squares.has(square + 1)) add(corner + 1, across)
    if (!squares.has(square + size)) add(corner + 1 + across, -1)
    if (column === 0 || !squares.has(square - 1)) add(corner + across, -across)
  }

  let path = ''
  for (const [start, left] of sides) {
    while (left.length > 0) {
      const steps: number[] = []
      let at = start
      do {
        const step = sides.get(at)!.pop()!
        steps.push(step)
        at += step
      } while (at !== start)
      // A loop may be entered half-way along a line.
      const turn = steps.findIndex((step, i) => step !== steps.at(i - 1))
      const from = steps.slice(0, turn).reduce((corner, step) => corner + step, start)
      path += `M${from % across} ${Math.floor(from / across)}`
      const ordered = [...steps.slice(turn), ...steps.slice(0, turn)]
      for (let i = 0, end = 0; i < ordered.length; i = end) {
        while (ordered[end] === ordered[i]) end++
        const step = ordered[i]!
        path += `${Math.abs(step) === 1 ? 'h' : 'v'}${Math.sign(step) * (end - i)}`
      }
      path += 'z'
    }
  }
  return path
}

/**
 * The lines between squares of different kinds, and round the outside, in units of one square. A line that two kinds
 * share is there once, so that it can be dashed: two outlines on top of each other would fill each other's gaps. A square
 * whose kind is null has no lines of its own.
 */
export function bordersPath(kinds: readonly (string | null)[], size: number) {
  const kindAt = (row: number, col: number) => (row < 0 || col < 0 || row >= size || col >= size ? null : kinds[row * size + col])
  let path = ''
  for (const isLevel of [true, false])
    for (let line = 0; line <= size; line++)
      for (let start = 0, i = 0; i <= size; i++) {
        if (i < size && (isLevel ? kindAt(line - 1, i) !== kindAt(line, i) : kindAt(i, line - 1) !== kindAt(i, line))) continue
        if (i > start) path += isLevel ? `M${start} ${line}h${i - start}` : `M${line} ${start}v${i - start}`
        start = i + 1
      }
  return path
}

/**
 * The way along the middle of the two-square columns that the bits fill, in units of one square, with a point wherever it
 * turns. It changes column on the level, also under a corner marker, which the bits pass over.
 *
 * @param path squares from `placementPath`, from the first of a pair to the last one
 */
export function trackOf(path: readonly number[], size: number): Point[] {
  const points: Point[] = []
  for (let i = 0; i < path.length; i += 2) {
    const next = { x: path[i]! % size, y: Math.floor(path[i]! / size) + 0.5 }
    const last = points.at(-1)
    if (last && last.x === points.at(-2)?.x && last.x === next.x) points.pop()
    if (last && last.x !== next.x && last.y !== next.y) points.push({ x: next.x, y: last.y })
    points.push(next)
  }
  return points
}
