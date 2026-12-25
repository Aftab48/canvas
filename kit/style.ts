import type { CSSProperties } from 'react'

/** A style prop with custom properties in it, which React's own types do not allow. */
export const vars = (style: Record<string, string | number | undefined>) => style as CSSProperties
