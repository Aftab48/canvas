import { DOORS, travelled, type Shape } from './time'

export type Going = 1 | -1 | 0
export type Phase = 'idle' | 'moving' | 'opening' | 'open' | 'closing'

/** One stretch of a lift's day. A gap between two of them means the lift stood still with its doors shut. */
export interface Stretch {
  phase: Exclude<Phase, 'idle'>
  start: number
  end: number
  from: number
  /** The same as `from` unless the lift is moving. */
  to: number
  /** Which way it is going, or will go next as far as it knows. 0 when it doesn't know. */
  going: Going
  /** Only on a `trip`, whose speed can differ. */
  shape?: Shape
}

export interface Place {
  phase: Phase
  /** With a fraction while it is between floors. */
  floor: number
  /** 0 shut, 1 fully open. */
  doors: number
  going: Going
}

/** Where a lift is at a time, which may be part of a second. `floor` is where it stood before its first stretch. */
export function placeAt(track: readonly Stretch[], floor: number, time: number): Place {
  let low = 0
  let high = track.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (track[middle]!.start <= time) low = middle + 1
    else high = middle
  }
  const now = track[low - 1]
  if (!now) return { phase: 'idle', floor, doors: 0, going: 0 }
  if (time >= now.end) return { phase: 'idle', floor: now.to, doors: 0, going: 0 }
  const { phase, going } = now
  const gone = time - now.start
  if (phase === 'moving') {
    const way = now.to > now.from ? 1 : -1
    const floors = Math.abs(now.to - now.from)
    return { phase, floor: now.from + way * travelled(floors, now.end - now.start, gone, now.shape), doors: 0, going }
  }
  const doors = phase === 'open' ? 1 : phase === 'opening' ? gone / DOORS.opening : 1 - gone / DOORS.closing
  return { phase, floor: now.to, doors, going }
}
