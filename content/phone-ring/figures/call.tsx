import type { ReactNode } from 'react'
import { fmt } from '@/kit/format'
import type { Point } from '@/kit/geometry'
import { Disc, Mark } from '@/kit/Mark'
import { Padlock } from '@/kit/objects/Padlock'
import { Phone, phoneScreen } from '@/kit/objects/Phone'
import { SoundArcs } from '@/kit/objects/SoundArcs'
import { moveTo, ways, type ObjectProps, type Way } from '@/kit/objects/ways'
import type { Landing, PhoneState } from '@/lib/ring'

// The parts every figure of this essay draws a call with. No hooks here: the still of the contents page is drawn on the
// server only.

/**
 * A phone call: one closed outline, 18 by 10, lying down. `isLifted` stands it up, which is how a call is answered. Both
 * have the middle of their outline on the point, so that they stand in the middle of a round button.
 */
export const Handset = ({ x, y, scale = 1, isLifted }: { x?: number; y?: number; scale?: number; isLifted?: boolean }) => (
  <path
    transform={[moveTo(x, y), scale !== 1 && `scale(${fmt(scale)})`, isLifted && 'rotate(-135)translate(0 -2.3)'].filter(Boolean).join(' ') || undefined}
    d="M-9 1.9C-9 -7.1 9 -7.1 9 1.9V4.9H4V.9Q0 -1.1 -4 .9V4.9H-9Z"
  />
)

/** A call that travels on a <Route>, or the handle that is one: a handset on the yellow disc, 24 px across on every screen. */
export const CallDisc = () => (
  // In a line of text, which a <Route> puts it in, the disc would stand 2 px above the route.
  <span style={{ display: 'grid' }}>
    <Disc>
      <Handset scale={0.8} />
    </Disc>
  </span>
)

/** The same call standing still, where it sets out from. It isn't yellow, because nobody can grab it. */
export const CallAtRest = ({ at }: { at: Point }) => (
  <Mark at={at} width={24} height={24}>
    <circle className="solid" r={11.25} />
    <Handset scale={0.8} />
  </Mark>
)

/** How far down the phone the middle of each part of a call stands, in widths of the phone from its top edge. */
const DOWN = { banner: 0.47, caller: 0.66, name: 0.98, line: 1.46, buttons: 1.62 }

/** Where a leader to the call ends, down the phone as in DOWN: at the strip, at the line, or in the free part of the screen. */
export const callAt = (landing: Landing) => (landing === 'full-screen' ? 1.3 : landing === 'banner' ? DOWN.banner : DOWN.line)

interface CallProps {
  width: number
  landing: Landing
  way: Way
}

/** The call itself, on a phone this wide and around its middle. */
function Call({ width, landing, way }: CallProps) {
  const at = (share: number) => fmt(share * width)
  const down = (share: number) => fmt((share - 1) * width)
  const inside = ways[way].inside
  // The dashes of a phone that isn't there stop at its outline.
  const box = way === 'past' ? 'solid line-context' : ways[way].outline
  if (landing === 'full-screen')
    return (
      <>
        {way === 'live' && width >= 100 && <rect className="live line-detail" {...phoneScreen(width)} />}
        <g className={inside}>
          <circle cy={down(DOWN.caller)} r={at(0.17)} />
          {/* On a phone smaller than this it is a blot. */}
          {width >= 36 && <Handset y={down(DOWN.caller)} scale={width / 97} />}
          {width >= 48 && (
            <path d={`M${at(-0.2)} ${down(DOWN.name)}H${at(0.2)}M${at(-0.12)} ${down(DOWN.name + 0.1)}H${at(0.12)}`} />
          )}
          {[-0.22, 0.22].map((side) => (
            <g key={side} transform={moveTo(at(side), down(DOWN.buttons))}>
              <circle r={at(0.11)} />
              {width >= 100 && <Handset scale={width / 150} isLifted={side > 0} />}
            </g>
          ))}
        </g>
      </>
    )
  if (landing === 'banner')
    return (
      <g transform={moveTo(0, down(DOWN.banner))}>
        <rect className={box} x={at(-0.4)} y={at(-0.15)} width={at(0.8)} height={at(0.3)} rx={at(0.037)} />
        <g className={inside}>
          <circle cx={at(-0.28)} r={at(0.07)} />
          <circle cx={at(0.12)} r={at(0.065)} />
          <circle cx={at(0.29)} r={at(0.065)} />
        </g>
      </g>
    )
  return <ListLine width={width} y={down(DOWN.line)} box={box} inside={inside} />
}

/** One line of the notification list. Only Pager's own has a box, so that it can be told from the others without a colour. */
const ListLine = ({ width, y, box, inside }: { width: number; y: number; box?: string; inside: string }) => {
  const at = (share: number) => fmt(share * width)
  return (
    <g transform={moveTo(0, y)}>
      {box && <rect className={box} x={at(-0.4)} y={at(-0.1)} width={at(0.8)} height={at(0.2)} rx={at(0.03)} />}
      <g className={inside}>
        <circle cx={at(-0.3)} r={at(0.04)} />
        <path d={`M${at(-0.18)} 0H${at(0.26)}`} />
      </g>
    </g>
  )
}

/** What a call lands among in each of the three ways. A locked phone has nothing on its screen. */
export const BEHIND = { 'full-screen': undefined, banner: 'app', silent: 'list' } as const

/** What is on the screen anyway: the app somebody has open, as lines of text, or two other lines of the list. */
const Behind = ({ width, what }: { width: number; what: 'app' | 'list' }) =>
  what === 'app' ? (
    <path
      className="line-context"
      d={Array.from({ length: 7 }, (_, i) => `M${fmt(-0.36 * width)} ${fmt((-0.22 + 0.14 * i) * width)}H${fmt((i % 3 === 2 ? 0.1 : 0.36) * width)}`).join('')}
    />
  ) : (
    [-1, 1].map((side) => (
      <ListLine key={side} width={width} y={fmt((DOWN.line - 1 + side * 0.25) * width)} inside="line-context" />
    ))
  )

interface CallPhoneProps extends ObjectProps {
  /** Twice as tall as this. */
  width: number
  /** How the call has landed, or null while there is none. */
  landing: Landing | null
  /** Sound on both sides. */
  rings?: boolean
  /** What the call lands among: an app that is open, or other lines of the notification list. */
  behind?: 'app' | 'list'
  /** The marks of its state, which lie over the call. */
  children?: ReactNode
}

/**
 * A phone with Pager's call on it. With `way="live"` the part of the phone that the call has taken is yellow, so that how
 * much is yellow is how much the call got. Without a call the phone itself is.
 */
export function CallPhone({ x, y, width, landing, rings, behind, way = 'subject', children }: CallPhoneProps) {
  const isAllLive = way === 'live' && landing === 'full-screen'
  // Below 100 the body is the screen, so a call that takes all of it takes the body.
  const isBodyLive = way === 'live' && (!landing || (isAllLive && width < 100))
  const body = way === 'live' && !isBodyLive ? 'subject' : way
  const arcs = width < 100 ? ({} as const) : { heights: [fmt(0.23 * width), fmt(0.38 * width)], gaps: [fmt(0.074 * width), fmt(0.147 * width)] } as const
  return (
    <g transform={moveTo(x, y)}>
      <Phone x={0} y={0} width={width} way={body}>
        {behind && <Behind width={width} what={behind} />}
        {landing && <Call width={width} landing={landing} way={way} />}
        {children}
      </Phone>
      {/* The phone's own camera, once more in the ink for yellow. */}
      {isAllLive && !isBodyLive && <circle className="line-detail on-signal" cy={fmt(-0.88 * width)} r={fmt(width / 50)} />}
      {rings && (
        <g className={way === 'context' || way === 'past' ? 'line-context' : undefined}>
          {[-1, 1].map((side) => (
            <SoundArcs key={side} x={fmt((side * width) / 2)} y={fmt(-0.1 * width)} turn={side < 0 ? 180 : 0} {...arcs} />
          ))}
        </g>
      )}
    </g>
  )
}

const signs: Record<Exclude<PhoneState, 'locked' | 'in-use'>, ReactNode> = {
  // A circle with a bar.
  dnd: <path d="M8 0A8 8 0 1 1 -8 0A8 8 0 1 1 8 0M-4 0H4" />,
  // A battery with a plus.
  saver: <path d="M-10 -5.5H7V5.5H-10ZM7 -2H9.5V2H7M-1.5 -3V3M-4.5 0H1.5" />,
  // A crescent moon.
  dozing: <path d="M3 -8A8.5 8.5 0 1 0 8 3.5A7.5 7.5 0 0 1 3 -8Z" />,
}

/** The sign of a phone's state, in a box of 20 units around its point. `isOnLive` when it lies on a yellow screen. */
export function StateMark({ state, x, y, scale = 1, isOnLive }: { state: PhoneState; x?: number; y?: number; scale?: number; isOnLive?: boolean }) {
  return (
    <g className={isOnLive ? 'line-detail on-signal' : 'line-detail'} transform={`${moveTo(x, y) ?? ''}scale(${fmt(scale)})`}>
      {state === 'locked' || state === 'in-use' ? (
        <Padlock y={1.4} scale={0.7} open={state === 'in-use'} way={isOnLive ? 'live' : 'subject'} />
      ) : (
        signs[state]
      )}
    </g>
  )
}

/** Where the signs of a phone's state stand, in its widths from its top left corner: their left edge, and their middle down. */
export const STATE_AT = { left: 0.1, down: 0.18 }

/** The state of a phone at the top of its screen, around the phone's middle: a padlock, and the sign of a mode beside it. */
export function ScreenState({ state, width, isOnLive }: { state: PhoneState; width: number; isOnLive?: boolean }) {
  const marks = state === 'locked' || state === 'in-use' ? [state] : (['locked', state] as const)
  return marks.map((mark, i) => (
    <StateMark
      key={mark}
      state={mark}
      // The padlock starts where the banner and the list under it do, and the other sign stays clear of the camera.
      x={(STATE_AT.left - 0.438 + 0.17 * i) * width}
      y={(STATE_AT.down - 1) * width}
      scale={width / 136}
      isOnLive={isOnLive}
    />
  ))
}
