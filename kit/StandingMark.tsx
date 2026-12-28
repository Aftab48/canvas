'use client'

import { useRef } from 'react'
import type { Point } from './geometry'
import { Drawn, type MarkProps } from './Mark'
import { useSettling } from './motion'

/** A mark with a place on the stage, which settles when the place changes. Use `Mark`, which knows when it needs this. */
export function StandingMark(props: MarkProps & { at: Point }) {
  const mark = useRef<SVGSVGElement>(null)
  useSettling(mark, props.at)
  return <Drawn {...props} ref={mark} />
}
