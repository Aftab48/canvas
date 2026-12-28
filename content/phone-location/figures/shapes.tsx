import type { ReactNode } from 'react'
import { fmt } from '@/kit/format'
import { Disc, Mark, type Place } from '@/kit/Mark'
import { phoneScreen } from '@/kit/objects/Phone'
import { vars } from '@/kit/style'
import type { Ellipse, Point } from '@/lib/gps'

// The symbols of this essay's maps. Each is drawn round 0,0, which is its exact place, and keeps its size in pixels.
// The still on the contents page draws them too, so nothing in this file may use a hook.

/** Its two panels, for a hatch over a satellite that the phone doesn't hear. */
export const PANELS = 'M-23.25 -5.25h8.5v10.5h-8.5zM14.75 -5.25h8.5v10.5h-8.5z'

/** 48 by 22: a round hub, and a panel on each side. `live` when it can be dragged, which turns the hub yellow and nothing else. */
export const SatelliteShape = ({ letter, live }: { letter?: string; live?: boolean }) => (
  <>
    <path d="M-14.75 0h4.5M10.25 0h4.5" />
    <path className="solid" d={PANELS} />
    <path className="line-detail" d="M-19 -5.25v10.5M19 -5.25v10.5" />
    <circle className={live ? 'live' : 'solid'} r={10.25} />
    {letter && (
      <g className={live ? 'on-signal' : undefined}>
        <text>{letter}</text>
      </g>
    )}
  </>
)

/** One that stands still. Its children lie over it: hatching on the panels. */
export const Satellite = ({ letter, children, ...place }: Place & { letter: string; children?: ReactNode }) => (
  <Mark width={48} height={22} {...place}>
    <SatelliteShape letter={letter} />
    {children}
  </Mark>
)

const centre = (dot: '2' | '3', className = '') => (
  <path className={`dots ${className}`} style={vars({ '--dot': `var(--dot-${dot})` })} d="M0 0h.01" />
)

/** Where the phone says it is: a ring round a point, 12 across. `live` once the last action has moved it. */
export const DotShape = ({ live }: { live?: boolean }) => (
  <>
    <circle className={live ? 'live' : 'solid'} r={5.25} />
    {centre('3', live ? 'on-signal' : '')}
  </>
)

export const Dot = ({ live, ...place }: Place & { live?: boolean }) => (
  <Mark width={12} height={12} {...place}>
    <DotShape live={live} />
  </Mark>
)

/** Where the phone really is, when no phone stands there: a surveyor's triangle round a point. */
export const TruePlaceShape = () => (
  <>
    <path className="solid line-detail" d="M0 -7L6.5 4H-6.5z" />
    {centre('2')}
  </>
)

export const TruePlace = (place: Place) => (
  <Mark width={14} height={14} {...place}>
    <TruePlaceShape />
  </Mark>
)

/**
 * The site's phone at the size of a map, 12 by 24. `past` is a place that fits just as well and has no phone in it,
 * and `out` strikes that off. On a <PhoneDisc> it is bare lines.
 */
export const MapPhone = ({ way = 'subject', out, ...place }: Place & { way?: 'subject' | 'past'; out?: boolean }) => (
  <Mark width={26} height={26} {...place}>
    <rect className={way === 'past' ? 'line-past' : 'solid'} x={-5.25} y={-11.25} width={10.5} height={22.5} rx={2.5} />
    {way === 'subject' && <PhoneScreen />}
    {out && <path className="line-context drawn" pathLength={1} d="M-9.2 -9.2L9.2 9.2" />}
  </Mark>
)

const PhoneScreen = () => <rect className="line-detail" x={-3.5} y={-8.5} width={7} height={17} />

/** What a <Handle look={{ width: 34, height: 34 }}> looks like when the reader can drag the phone itself. */
export const PhoneDisc = () => (
  <Disc size={34}>
    <rect x={-5.25} y={-11.25} width={10.5} height={22.5} rx={2.5} />
    <PhoneScreen />
  </Disc>
)

/** In `art`: the area that holds the phone 19 times in 20. `scale` is drawing units to a metre, `turn` the angle on this drawing. */
export const Oval = ({ at, oval, scale, turn = oval.angle }: { at: Point; oval: Ellipse; scale: number; turn?: number }) => (
  <ellipse
    rx={fmt(oval.semiMajor * scale)}
    ry={fmt(oval.semiMinor * scale)}
    transform={`translate(${fmt(at.x)} ${fmt(at.y)}) rotate(${fmt(turn)})`}
  />
)

// The large phone of figure 1, 125 units wide, with a map of the ground round it on its screen.

export const PHONE_WIDTH = 125
export const SCREEN = phoneScreen(PHONE_WIDTH)
/** Units to a metre on the screen. The map round the phone has a fifth of one, where the dot would lie on the phone. */
export const SCALE = 3
/** Two roads that cross, from 6 to 13 m east of the phone. */
const ROADS = 'M18 -120V-66H-58M18 120V-51H-58M39 -120V-66H58M39 120V-51H58'

/** On the screen of a <Phone>: the roads, and the oval round a dot that is given in metres from the phone. `clip` is an id. */
export const ScreenMap = ({ clip, oval, dot }: { clip: string; oval: Ellipse; dot: Point }) => (
  <>
    <clipPath id={clip}>
      <rect {...SCREEN} />
    </clipPath>
    <g clipPath={`url(#${clip})`}>
      <path className="line-context" d={ROADS} />
      <Oval at={{ x: dot.x * SCALE, y: dot.y * SCALE }} oval={oval} scale={SCALE} />
    </g>
  </>
)

/** The phone's own camera has no fill, so this goes under it, and the map and the hatching stop at its edge. */
export const Camera = () => <circle className="solid line-detail" cy={-0.88 * PHONE_WIDTH} r={PHONE_WIDTH / 50} />
