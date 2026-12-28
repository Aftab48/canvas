import { fmt, length, measure } from '@/kit/format'
import { dotsPath, type Layout, type Point } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { useSettled } from '@/kit/motion'
import { Over } from '@/kit/Stage'
import { vars } from '@/kit/style'
import type { EscalationStep } from '@/lib/blood'

/** Drawing units. `minute` is how far a minute goes along the line, and `names` where the row names or the minutes start. */
const AXES = {
  narrow: { x: 92, y: 288, minute: 2.7, stop: 5, names: 16 },
  wide: { x: 712, y: 44, minute: 3.9, stop: 6, names: 640 },
}
/** Narrow: how far each row stands below the line. */
const ROWS = { circle: -18, minute: 18, asked: 36 }

interface TimeAxisProps {
  layout: Layout
  steps: readonly EscalationStep[]
  /** Which one is on, from 0. */
  step: number
  /** The minute at the end of the line. */
  end: number
  words: Record<keyof typeof ROWS, string> & { askedAt: (circle: string, people: number) => string }
}

/** In `marks`: when each circle of the search starts, and how many people it asks. Level on a phone, upright beside the map. */
export function TimeAxis({ layout: { name }, steps, step, end, words }: TimeAxisProps) {
  const { x, y, minute, stop, names } = AXES[name]
  const isWide = name === 'wide'
  const at = (minutes: number) => (isWide ? { x, y: y + minutes * minute } : { x: x + minutes * minute, y })
  const stops = steps.map((one) => ({ ...one, at: at(one.minute) }))
  const foot = at(end)
  const time = (minutes: number) => measure(String(minutes), 'min')
  const circles = (of: typeof stops) =>
    of.map((one) => `M${fmt(one.at.x - stop)} ${fmt(one.at.y)}a${stop} ${stop} 0 1 0 ${2 * stop} 0a${stop} ${stop} 0 1 0 ${-2 * stop} 0z`).join('')
  /** Bold for the step that is on, soft for those to come. */
  const weight = (i: number) => ({ strong: i === step, soft: i > step })
  return (
    <>
      <Over>
        <path className="line-context" d={isWide ? `M${x} ${y}V${fmt(foot.y)}m-4 0h8` : `M${x} ${y}H${fmt(foot.x)}m0 -4v8`} />
        <Elapsed x={x} y={y} way={isWide ? 'v' : 'h'} length={stops[step]!.minute * minute} />
        <path className="solid line-context" d={circles(stops.slice(step + 1))} />
        <path className="solid" d={circles(stops.slice(0, step + 1))} />
        {/* As on the map: these people have been asked, and nobody said yes. */}
        <path className="dots" style={vars({ '--dot': 'var(--dot-3)' })} d={dotsPath(stops.slice(0, step).map((one) => one.at))} />
      </Over>
      {isWide ? (
        <>
          {stops.map((one, i) => (
            <Label key={i} at={{ x: names, y: one.at.y }} anchor="start" {...weight(i)}>
              {time(one.minute)}
            </Label>
          ))}
          {stops.map(({ at, radiusKm, alerted }, i) => (
            <Label key={i} at={{ x: x + 18, y: at.y }} anchor="start" {...weight(i)}>
              {i > step ? length(radiusKm * 1000) : words.askedAt(length(radiusKm * 1000), alerted.length)}
            </Label>
          ))}
          <Label at={{ x: names, y: foot.y }} anchor="start" soft>
            {time(end)}
          </Label>
        </>
      ) : (
        <>
          {(['circle', 'minute', 'asked'] as const).map((row) => (
            <Label key={row} at={{ x: names, y: y + ROWS[row] }} anchor="start" soft>
              {words[row]}
            </Label>
          ))}
          {stops.map((one, i) => (
            <Label key={i} at={{ x: one.at.x, y: y + ROWS.circle }} {...weight(i)}>
              {one.radiusKm}
            </Label>
          ))}
          {stops.map((one, i) => (
            <Label key={i} at={{ x: one.at.x, y: y + ROWS.minute }} {...weight(i)}>
              {one.minute}
            </Label>
          ))}
          {stops.slice(0, step + 1).map((one, i) => (
            <Label key={i} at={{ x: one.at.x, y: y + ROWS.asked }} {...weight(i)}>
              {one.alerted.length}
            </Label>
          ))}
          <Label at={{ x: foot.x, y: y + ROWS.minute }} soft>
            {end}
          </Label>
        </>
      )}
    </>
  )
}

/** The time gone by, heavier than the rest of the line. It grows with the circle, and nothing else is drawn again on the way. */
function Elapsed({ x, y, way, length }: Point & { way: 'h' | 'v'; length: number }) {
  const shown = useSettled({ length })
  return <path d={`M${x} ${y}${way}${fmt(shown.length)}`} />
}
