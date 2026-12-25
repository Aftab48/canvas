'use client'

import { useEffect } from 'react'
import { enhance } from './enhancers'

let enhanced = false

/**
 * Only for `next dev`, where Next's own runtime hydrates every figure and islands/entry.ts never loads. It does the
 * two other things the entry would do, so that styles and enhancers behave as they will on the built page.
 */
export function DevIsland({ id }: { id: string }) {
  useEffect(() => {
    document.querySelector<HTMLElement>(`[data-figure="${id}"]`)!.dataset.live = 'true'
    if (!enhanced) enhance()
    enhanced = true
  }, [id])
  return null
}
