import { fmt } from '../format'

/**
 * The four ways to draw an object. An object keeps one drawing, and only its lines change.
 * - subject: what the figure is about.
 * - context: part of the scene, and not in play.
 * - past: not there, never reached, or only a candidate. The inside stays solid, because dashes that small turn to dust.
 * - live: just changed, or it can be grabbed.
 */
export type Way = 'subject' | 'context' | 'past' | 'live'

/** The classes for its outline and for the lines inside. */
export const ways: Record<Way, { outline: string; inside: string }> = {
  subject: { outline: 'solid', inside: 'line-detail' },
  context: { outline: 'solid line-context', inside: 'line-context' },
  past: { outline: 'line-past', inside: 'line-context' },
  live: { outline: 'live', inside: 'line-detail on-signal' },
}

export interface ObjectProps {
  /** Its middle, in drawing units. */
  x?: number
  y?: number
  way?: Way
}

export const moveTo = (x = 0, y = 0) => (x || y ? `translate(${fmt(x)} ${fmt(y)})` : undefined)
