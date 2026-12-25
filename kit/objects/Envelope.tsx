import { fmt } from '../format'
import { ways, type ObjectProps } from './ways'

/** One message or one email, three wide to two tall. */
export function Envelope({ x = 0, y = 0, width = 24, way = 'subject' }: ObjectProps & { width?: number }) {
  return (
    <g transform={`translate(${fmt(x)} ${fmt(y)}) scale(${fmt(width / 24)})`}>
      <rect className={ways[way].outline} x={-12} y={-8} width={24} height={16} />
      <path className={ways[way].inside} d="M-12 -8L0 2L12 -8" />
    </g>
  )
}
