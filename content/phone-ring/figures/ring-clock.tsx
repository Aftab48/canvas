import { Dimension } from '@/kit/Dimension'
import { clock, duration, fmt } from '@/kit/format'
import { Label } from '@/kit/Label'
import { Cross, Tick } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { moveTo, ways, type Way } from '@/kit/objects/ways'
import { Scale } from '@/kit/Scale'
import { Over } from '@/kit/Stage'
import { CLOCK_MS, type PlayedOut } from '@/lib/ring'
import { phoneRingFigure6 as words } from '@/strings/en'

const MINUTE = 60_000
/** With something off the clock, its line breaks after this minute. */
const BROKEN_AT = 7

export interface ClockPlaces {
  /** The ends of the clock's line and its height. */
  from: number
  to: number
  y: number
  /** How tall a ring is, and how far apart the lines in it are. */
  ring: number
  lines: number
  card: { width: number; height: number }
  /** Where the clock's line goes on after its break, and what stands there. */
  later: { from: number; at: number; to: number }
}

interface RingingProps {
  left: number
  right: number
  foot: number
  tall: number
  /** About how far apart its lines are. */
  lines: number
  way: Way
  /** It went on, and nobody could know. */
  empty?: boolean
}

/** A stretch of ringing: a box of upright lines, as long as the phone rings. */
function Ringing({ left, right, foot, tall, lines, way, empty }: RingingProps) {
  const { outline, inside } = ways[way]
  const parts = Math.max(1, Math.round((right - left) / lines))
  const strokes = Array.from({ length: parts - 1 }, (_, i) => `M${fmt(left + ((i + 1) * (right - left)) / parts)} ${foot}v${-tall}`)
  return (
    <>
      <path className={outline} d={`M${fmt(left)} ${foot}V${foot - tall}H${fmt(right)}V${foot}Z`} />
      {!empty && <path className={inside} d={strokes.join('')} />}
    </>
  )
}

/** The email as a message in the app: a card on a post, which stands on the clock when the message comes. */
function Card({ x, foot, tall, width, height, way, flips }: { x: number; foot: number; tall: number; width: number; height: number; way: Way; flips?: boolean }) {
  const { outline, inside } = ways[way]
  return (
    <g transform={moveTo(x, foot - tall)}>
      <path d={`M0 ${tall}V0`} />
      <g transform={flips ? moveTo(-width) : undefined}>
        <rect className={outline} width={width} height={height} />
        <path className={inside} d={`M${fmt(width * 0.2)} ${fmt(height / 3)}H${fmt(width * 0.8)}M${fmt(width * 0.2)} ${fmt((2 * height) / 3)}H${fmt(width * 0.6)}`} />
      </g>
    </g>
  )
}

/** The same two in the key, where they are small. */
export const ringingSign = <Ringing left={-8} right={8} foot={8} tall={16} lines={4} way="subject" />
export const messageSign = <Card x={-8} foot={8} tall={16} width={16} height={11} way="subject" />

const TICKS = [0, 2, 4, 6, 8]

/** Eight minutes from the first try: when the phone rings, when it only tried to, and what comes of the email. */
export function RingClock({ places, played, live }: { places: ClockPlaces; played: PlayedOut; live: 0 | 1 | null }) {
  const { from, to, y, ring, lines, card, later } = places
  const { attempts, ending } = played
  const isLater = ending.atMs > CLOCK_MS
  const x = (ms: number) => from + (ms / CLOCK_MS) * (to - from)
  const last = isLater ? BROKEN_AT : CLOCK_MS / MINUTE
  const top = y - ring
  /** The box of a try that never rang is lower than a ring, and higher than the line that measures the wait. */
  const low = 0.7 * ring

  const ends: Record<string, number> = {
    ...Object.fromEntries(attempts.flatMap(({ startMs, endMs }, i) => [[`from ${i}`, startMs], [`to ${i}`, endMs]])),
    ...(!isLater && { end: ending.atMs }),
  }
  // A try that comes back while the last change is still settling has no place in what is settling yet.
  const at = { ...ends, ...useSettled(ends) }
  // Only a ring that was there to be noticed can have been changed by what the owner did.
  const isLive = live !== null && !!attempts[live]?.ring?.noticed
  const way = isLive ? 'live' : 'subject'

  const tries = attempts.map((attempt, i) => {
    const [left, right] = [x(at[`from ${i}`]!), x(at[`to ${i}`]!)]
    return { ...attempt, left, right, isPoint: attempt.startMs === attempt.endMs }
  })
  const isUnknown = ending.kind === 'unknown'

  return (
    <>
      <Scale
        from={{ x: from, y }}
        to={{ x: x(last * MINUTE), y }}
        min={0}
        max={last}
        ticks={TICKS.filter((minute) => minute <= last)}
        format={(minute) => words.minutes(minute, minute === last)}
      />
      <Over>
        {isLater && <path className="line-detail" d={`M${later.from - 7} ${y + 6}l6 -12M${later.from - 1} ${y + 6}l6 -12M${later.from + 2} ${y}H${later.to}`} />}
        {isUnknown && <rect className="line-past" x={from} y={y - 28} width={to - from} height={28} />}
        {tries.map(({ number, ring: rang, left, right, isPoint }, i) =>
          isUnknown ? null : rang ? (
            <Ringing key={number} left={left} right={right} foot={y} tall={ring} lines={lines} way={!rang.noticed ? 'past' : i === live ? 'live' : 'subject'} empty={!rang.noticed} />
          ) : isPoint ? (
            <path key={number} className="line-past" d={`M${fmt(left)} ${y}V${top}`} />
          ) : (
            <path key={number} className="line-past" d={`M${fmt(left)} ${y}V${fmt(y - low)}H${fmt(right)}V${y}`} />
          ),
        )}
        {ending.kind === 'snoozed' && (
          <Ringing left={later.at - 12} right={later.at + 12} foot={y} tall={ring} lines={6} way={isLive ? 'live' : 'past'} />
        )}
        {(ending.kind === 'message' || ending.kind === 'digest') && (
          <Card
            {...card}
            x={isLater ? later.at - card.width / 2 : x(at.end!)}
            foot={y}
            tall={ring}
            way={way}
            flips={!isLater && x(ending.atMs) + card.width > to + 16}
          />
        )}
      </Over>
      {tries.map(({ number, ring: rang, left, right, isPoint }) =>
        isUnknown || rang?.noticed ? null : (
          <Cross key={number} at={{ x: (left + right) / 2, y: rang ? y - ring / 2 : isPoint ? top : y - low / 2 }} dy={isPoint ? -12 : undefined} />
        ),
      )}
      {tries[1] && (
        <Dimension from={{ x: tries[0]!.right, y: y - ring / 2 }} to={{ x: tries[1].left, y: y - ring / 2 }}>
          {duration(attempts[1]!.startMs - attempts[0]!.endMs)}
        </Dimension>
      )}
      {ending.kind === 'handled' && <Tick size={12} at={{ x: tries.at(-1)!.right, y: y - ring / 2 }} dx={14} />}
      {isUnknown && <Label at={{ x: (from + to) / 2, y: y - 14 }}>{words.notDocumented}</Label>}
      {isLater && <Label at={{ x: later.at, y: top }} dy={-15}>{words.when[played.when.is](timeOf(played))}</Label>}
    </>
  )
}

/** The time in `when`, printed or spoken. */
export function timeOf({ when }: PlayedOut, spoken = false) {
  return 'ms' in when ? duration(when.ms, { spoken }) : 'minute' in when ? clock(when.minute) : ''
}
