import type { ReactNode } from 'react'
import { fmt } from '@/kit/format'
import { moveTo, ways, type ObjectProps, type Way } from '@/kit/objects/ways'
import type { Landing, StopId } from '@/lib/ring'
import { CallPhone, Handset } from './call'

/** How large each stop of the relay is, for the ends of the links between them. Multiply by the stop's scale. */
export const STOP_SIZE: Record<StopId, { width: number; height: number }> = {
  server: { width: 48, height: 40 },
  'push-network': { width: 44, height: 44 },
  phone: { width: 30, height: 60 },
  app: { width: 44, height: 44 },
  screen: { width: 30, height: 60 },
  voice: { width: 52, height: 52 },
}

/** Six strokes of a voice, each as tall as this. */
const STROKES = [10, 22, 30, 18, 26, 12]

type Classes = (typeof ways)[Way]

const looks: Record<Exclude<StopId, 'phone' | 'screen'>, (way: Classes) => ReactNode> = {
  // Two units in a rack, each with a slot and a lamp.
  server: ({ outline, inside }) => (
    <>
      <path className={outline} d="M-24 -20H24V-2H-24ZM-24 2H24V20H-24Z" />
      <path className={inside} d="M-17 -11H4M-17 11H4M13.5 -11a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0M13.5 11a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0" />
    </>
  ),
  // A cabinet of nine pigeonholes, because messages wait here until the phone can take them.
  'push-network': ({ outline, inside }) => (
    <>
      <path className={outline} d="M-20 -18H20V22H-20ZM-22 -22H22V-18H-22Z" />
      <path className={inside} d="M-20 -4.7H20M-20 8.7H20M-6.7 -18V22M6.7 -18V22" />
    </>
  ),
  app: ({ outline, inside }) => (
    <>
      <rect className={outline} x={-22} y={-22} width={44} height={44} rx={8} />
      <g className={inside}>
        <Handset scale={1.4} />
      </g>
    </>
  ),
  voice: ({ outline, inside }) => (
    <>
      <circle className={outline} r={26} />
      <path className={inside} d={STROKES.map((height, i) => `M${i * 6 - 15} ${-height / 2}v${height}`).join('')} />
    </>
  ),
}

interface StopProps extends ObjectProps {
  id: StopId
  scale?: number
  /** What the call looks like on the screen, or null while it isn't there. */
  landing?: Landing | null
}

/** One of the six stops of the relay, around its middle. */
export function Stop({ id, x, y, scale = 1, way = 'subject', landing = 'full-screen' }: StopProps) {
  return (
    <g transform={`${moveTo(x, y) ?? ''}scale(${fmt(scale)})`}>
      {id === 'phone' || id === 'screen' ? (
        <CallPhone width={STOP_SIZE[id].width} landing={id === 'screen' ? landing : null} way={way} />
      ) : (
        looks[id](ways[way])
      )}
    </g>
  )
}
