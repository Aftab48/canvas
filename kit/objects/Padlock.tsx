import { fmt } from '../format'
import { ways, type ObjectProps } from './ways'

/** A lock on something: 24 by 18 with a shackle 10 above it. */
export function Padlock({ x = 0, y = 0, scale = 1, open, way = 'subject' }: ObjectProps & { scale?: number; open?: boolean }) {
  const shackle = open ? 'M-7 -6V-13A7 7 0 0 1 6 -16' : 'M-7 -6V-9A7 7 0 0 1 7 -9V-6'
  return (
    <g transform={`translate(${fmt(x)} ${fmt(y)}) scale(${fmt(scale)})`}>
      <path className={way === 'subject' || way === 'live' ? undefined : ways[way].outline} d={shackle} />
      <rect className={ways[way].outline} x={-12} y={-6} width={24} height={18} rx={2} />
    </g>
  )
}
