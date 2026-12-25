import { createContext, use, useEffect, type RefObject } from 'react'
import type { Layout, Point } from './geometry'

// A figure is its own React root, so these two never reach past the figure they are in.

/** What the parts of a figure know about it. */
export interface FigureParts {
  number: number
  root: RefObject<HTMLElement | null>
  /** Goes up by one at each Reset. */
  resets: number
  /** Tells the figure what a part says now, so that a change can be read out. */
  tell: (kind: Kind, key: string, words: string | null) => void
}

/** In the order they are read out. */
export const kinds = ['step', 'verdict', 'readout'] as const
export type Kind = (typeof kinds)[number]

export const FigureContext = createContext<FigureParts | null>(null)

export function useFigure() {
  const figure = use(FigureContext)
  if (!figure) throw new Error('This part of the kit works only inside a <Figure>')
  return figure
}

/** Puts words into the figure's announcements for as long as the part is there. */
export function useTell(kind: Kind, key: string, words: string) {
  const { tell } = useFigure()
  useEffect(() => tell(kind, key, words), [tell, kind, key, words])
  useEffect(() => () => tell(kind, key, null), [tell, kind, key])
}

export interface StageParts {
  layout: Layout
  box: RefObject<HTMLDivElement | null>
  /** True from just after the drawing came into the page until just before it leaves. For the parts' layout effects. */
  isStanding: () => boolean
  /** The pointer's place on the drawing. */
  toPoint: (event: { clientX: number; clientY: number }) => Point
}

export const StageContext = createContext<StageParts | null>(null)

export function useStage() {
  const stage = use(StageContext)
  if (!stage) throw new Error('This part of the kit works only on a <Stage>')
  return stage
}
