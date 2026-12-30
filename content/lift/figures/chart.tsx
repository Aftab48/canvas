import { memo, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useStage } from '@/kit/context'
import { fmt, measure } from '@/kit/format'
import type { Point } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Label } from '@/kit/Label'
import { Scale } from '@/kit/Scale'
import * as lift from '@/lib/lift'
import { kit } from '@/strings/en'
import { xOf, yOf, type Axis, type House } from './building'
import { Moved } from './moving'
import { usePaint, useRead, type Time } from './time'

/** The floors at the left, or every second one of them, each a little above its line, as high as a person's head. */
export const FloorNumbers = memo(function FloorNumbers({ house, x, every = 1 }: { house: House; x: number; every?: number }) {
  return Array.from({ length: Math.floor(house.top / every) + 1 }, (_, i) => (
    <Label key={i} at={{ x, y: yOf(house, i * every) }} dy={-9} soft>
      {i * every}
    </Label>
  ))
})

/** The line that a lift draws, in ink as far as the clock has got. With `ahead` the rest is there too, in softer ink. */
export const Trace = ({ d, time, axis, ahead }: { d: string; time: Time; axis: Axis; ahead?: boolean }) => (
  <>
    {ahead && <path className="line-context" d={d} />}
    {/* A window over the line, as wide as the time. Unlike a clip path it needs no id, which an old print would share
        with the new one. A browser may take it for a second picture inside the first, so it is hidden from screen readers. */}
    <Moved as="svg" aria-hidden="true" time={time} height={axis.y} at={(now) => ({ width: xOf(axis, now) })}>
      <path d={d} />
    </Moved>
  </>
)

interface PenProps {
  house: House
  axis: Axis
  time: Time
  /** The one lift that draws, as in a run or a trip. */
  track: readonly lift.Stretch[]
  floor: number
  /** How far up the hairline goes. */
  top: number
  /** Where the line ends. After that the pen is off the paper. */
  until?: number
}

/** The pen on its level arm from the lift, and the hairline that joins it to the handle on the time axis. */
export function Pen({ house, axis, time, track, floor, top, until = Infinity }: PenProps) {
  const at = (now: number) => [xOf(axis, now), yOf(house, lift.placeAt(track, floor, now).floor)] as const
  const side = house.shafts[0]! + house.car.width / 2
  return (
    <>
      <Moved
        as="path"
        time={time}
        className="line-detail"
        at={(now) => {
          const [x, y] = at(now)
          return { d: `M${x} ${top}V${axis.y}${now <= until ? `M${side} ${y}H${x}` : ''}` }
        }}
      />
      <Moved as="path" time={time} className="leader-dot" at={(now) => ({ d: now <= until ? `M${at(now).join(' ')}h.01` : '' })} />
    </>
  )
}

const Line = memo(function Line({ axis: { from, to, y, end, ticks, format } }: { axis: Axis }) {
  const inSeconds = (time: number) => (time === ticks.at(-1) ? measure(String(time), 's') : String(time))
  return <Scale from={{ x: from, y }} to={{ x: to, y }} min={0} max={end} ticks={ticks} format={format ?? inSeconds} line="object" />
})

/** The second that has come, which is also the one that the clock prints. */
const seconds = (time: number) => measure(String(Math.floor(time)), 's', true)

interface TimeAxisProps {
  axis: Axis
  time: Time
  /** Where the clock stands, or where it set out from. Null as long as nothing can run: then the axis has no handle. */
  at: number | null
  /** The end of the run, which is as far as the handle goes. */
  last: number
  /** Seconds to an arrow key. Shift makes ten of them. */
  step?: number
  name: string
  /** The time for a screen reader, "38 seconds" if it is left out. */
  spoken?: (time: number) => string
  /** How far up the drawing over the axis goes. A tap or a sideways rub on it brings the handle there. */
  top: number
  onSeek: (to: number) => void
  /** The reader takes hold of the handle while the clock moves it. */
  onHold: () => void
}

const KEYS = /^(?:Arrow|Home|End)/

/** The line of time under a chart, and the handle that goes along it with the clock and takes the clock along with the hand. */
export const TimeAxis = memo(function TimeAxis({ axis, time, at, last, step = 1, name, spoken = seconds, top, onSeek, onHold }: TimeAxisProps) {
  const { box, layout } = useStage()
  const { from, to, y, end } = axis
  // React hears of the time only when the clock stands. In between the handle is moved here, in units of the stage's own width,
  // so that a window that changes its size takes it along.
  usePaint(time, () => {
    const knob = box.current?.querySelector<HTMLElement>('.time-knob')
    if (!knob || at === null) return
    const shift = fmt(((xOf(axis, time.now) - xOf(axis, at)) / layout.width) * 100)
    knob.style.translate = shift ? `${shift}cqi` : ''
  })
  // A handle takes it that a press or a key finds it where React drew it last. So the clock has to stand before the handle hears.
  const hold = useRef(onHold)
  useLayoutEffect(() => {
    hold.current = onHold
  })
  useEffect(() => {
    const stage = box.current!
    const take = (event: PointerEvent | KeyboardEvent) => {
      if ((event.target as Element).closest('.time-knob') && (!('key' in event) || KEYS.test(event.key))) hold.current()
    }
    stage.addEventListener('pointerdown', take, true)
    stage.addEventListener('keydown', take, true)
    return () => {
      stage.removeEventListener('pointerdown', take, true)
      stage.removeEventListener('keydown', take, true)
    }
  }, [box])
  return (
    <>
      <Line axis={axis} />
      {at !== null && (
        <Handle
          className="time-knob"
          name={name}
          value={spoken(at)}
          at={{ x: xOf(axis, at), y }}
          move={{ kind: 'line', axis: 'x', step: ((to - from) * step) / end, from, to: xOf(axis, last) }}
          catches={{ x: from, y: top, width: xOf(axis, last) - from, height: y - top }}
          onMove={({ x }, { by }) => {
            // To a tenth of a second. The place of the handle is rounded, so at the end of its way it would stand just short of it.
            const wanted = Math.round(((x - from) / (to - from)) * end * 10) / 10
            onSeek(Math.min(by === 'key' ? Math.floor(wanted / step) * step : wanted, last))
          }}
        />
      )}
    </>
  )
})

interface ClockWordsProps {
  time: Time
  at: Point
  /** How many times faster than life the clock runs, in words: one line, or two. */
  pace: string
  /** The pace stands in the same line as the time, this many pixels further right. Otherwise it stands under it. */
  beside?: number
  /** How many simulated seconds go by from one time to the next. More than one where a second is over in a frame. */
  step?: number
  format?: (time: number) => string
}

/** What the clock says and how fast it runs. The words change once in a simulated second, or in `step` of them. */
export function ClockWords({ time, at, pace, beside, step = 1, format = (value) => measure(String(value), 's') }: ClockWordsProps) {
  const now = useRead(time, (value) => Math.floor(value / step) * step)
  return (
    <>
      <Label at={at} dy={beside ? 0 : -9} anchor="start" large>
        {format(now)}
      </Label>
      {/* One label to a line, because the lines of one label stand in the middle of it. */}
      {pace.split('\n').map((line, i) => (
        <Label key={line} at={at} dx={beside} dy={beside ? 0 : 9 + 16 * i} anchor="start" soft>
          {line}
        </Label>
      ))}
    </>
  )
}

interface RunButtonsProps {
  /** The figure's own buttons, which stand first in the row. */
  children?: ReactNode
  running: boolean
  /** Nothing can run yet. */
  disabled?: boolean
  onPlay: () => void
  onPause: () => void
  onNext: () => void
  /** How far Next goes, for a screen reader: "Next moment". */
  nextName: string
}

/** Play, which is Pause while the clock runs, and Next. The kit's class for a stepper keeps the row still when one becomes the other. */
export const RunButtons = ({ children, running, disabled, onPlay, onPause, onNext, nextName }: RunButtonsProps) => (
  <div className="stepper">
    {children}
    <button type="button" disabled={disabled} onClick={running ? onPause : onPlay}>
      {running ? kit.pause : kit.play}
    </button>
    <button type="button" disabled={disabled} aria-label={nextName} onClick={onNext}>
      {kit.next}
    </button>
  </div>
)
