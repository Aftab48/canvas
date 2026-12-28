import { use, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { StageContext, useFigure } from './context'
import { figureId } from './ids'

export interface HatchProps {
  /** A name of its own within the figure, because the pattern needs an id. */
  name: string
  /**
   * 'fault': failed or blocked, always with a <Cross>. 'plain': a second material, leaning the other way, never with a
   * cross. 'ink': a part under attack, with a cross.
   */
  kind?: 'fault' | 'plain' | 'ink'
  /** Lines 4 px apart in place of 6, for a shape under 16 px across. Plain hatching is always this close. */
  close?: boolean
  /** The scale of the group it is written in, if it is in one, so that the server's drawing is right too. */
  scale?: number
  /** The shapes to fill. Each one that comes has its hatching ruled in, so give what can fail by itself a shape by itself. */
  children: ReactNode
}

/**
 * Fills shapes with hatching whose lines stay 1 px wide and the same number of pixels apart at every scale. The server
 * draws it for a stage at full size, and the browser corrects the pitch when the stage is smaller.
 */
export function Hatch({ name, kind = 'fault', close = kind === 'plain', scale = 1, children }: HatchProps) {
  const { number } = useFigure()
  const layout = use(StageContext)?.layout.name
  const id = figureId(number, name, layout)
  const shapes = useRef<SVGGElement>(null)
  const [seen, setSeen] = useState<number | null>(null)
  useLayoutEffect(() => {
    const measure = () => {
      const { a, b } = shapes.current!.getScreenCTM()!
      setSeen(Math.hypot(a, b))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(shapes.current!.ownerSVGElement!)
    return () => observer.disconnect()
  }, [scale])
  const pitch = close ? 4 : 6
  return (
    <>
      <pattern
        id={id}
        width={pitch}
        height={pitch}
        patternUnits="userSpaceOnUse"
        patternTransform={`scale(${Math.round(10_000 / (seen || scale)) / 10_000}) rotate(${kind === 'plain' ? -45 : 45})`}
      >
        <path className={`hatch hatch-${kind}`} d={`M${pitch / 2} 0V${pitch}`} />
      </pattern>
      <g ref={shapes} className={kind === 'plain' ? 'hatched hatched-plain' : 'hatched'} fill={`url(#${id})`} stroke="none">
        {children}
      </g>
    </>
  )
}
