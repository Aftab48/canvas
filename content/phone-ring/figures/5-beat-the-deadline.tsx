'use client'

import { useReducer } from 'react'
import { Choice } from '@/kit/Choice'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { duration, fmt, measure } from '@/kit/format'
import { Handle } from '@/kit/Handle'
import { Hatch } from '@/kit/Hatch'
import { Label } from '@/kit/Label'
import { Cross } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { Readout } from '@/kit/Readout'
import { Scale } from '@/kit/Scale'
import { Stage } from '@/kit/Stage'
import * as ring from '@/lib/ring'
import { phoneRingFigure5 as words } from '@/strings/en'

const ORDERS = ['show-first', 'connect-first'] as const
const SECONDS = Array.from({ length: ring.RACE_SCALE_MS / 1000 + 1 }, (_, i) => i)

interface State {
  lengths: Readonly<Record<ring.StartupStep, number>>
  order: ring.StartupOrder
  /** What the last action changed. Null at rest, when only the grips are yellow. */
  last: ring.Touched
}

type Action =
  | { type: 'stretch'; step: ring.StartupStep; ms: number }
  | { type: 'order'; order: ring.StartupOrder }
  | { type: 'reset' }

const START: State = { lengths: ring.EXAMPLE_STEPS, order: 'show-first', last: null }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'stretch': {
      const lengths = ring.stretch(state.lengths, action.step, action.ms)
      // A press on a grip changes nothing yet, and a drag asks for the same tenth many times over.
      return lengths[action.step] === state.lengths[action.step] ? state : { ...state, lengths, last: action.step }
    }
    case 'order':
      return { ...state, order: action.order, last: 'order' }
    case 'reset':
      return START
  }
}

/** `left` is where the scale starts and `ms` how many units one takes. The rows stand `gap` apart, from `first` down. */
const PLACES = {
  narrow: { left: 20, ms: 300 / ring.RACE_SCALE_MS, first: 88, gap: 52, bar: 18, window: 36, top: 28, scale: 284 },
  wide: { left: 168, ms: 600 / ring.RACE_SCALE_MS, first: 104, gap: 64, bar: 24, window: 52, top: 44, scale: 340 },
} as const

/** The grip hangs off the end of its bar, in px, or it would hide the shortest ones. The names clear its focus ring too. */
const GRIP = { width: 24, height: 24, dx: 13 }

/** Always with its tenth, also past ten seconds, where duration() has none: the lengths, the time and the verdict have to add up. */
const tenths = (ms: number) => measure((ms / 1000).toFixed(1), 's')
const spoken = (ms: number) => measure(String(ms / 1000), 's', true)

const second = (value: number) => (value % 2 ? null : value === SECONDS.at(-1) ? duration(value * 1000) : String(value))

export default function BeatTheDeadline() {
  const [{ lengths, order, last }, dispatch] = useReducer(reduce, START)
  // `stretch` lets no bad length through.
  const race = ring.budget(lengths, order) as ring.Budget
  const { steps, window, usedMs, spareMs, brokenBy } = race
  // After a change of order the bars slide to their new rows. A drag moves them at once.
  const settled = useSettled(
    Object.fromEntries(steps.flatMap(({ id, startMs, endMs }, row) => [[`${id} row`, row], [`${id} start`, startMs], [`${id} end`, endMs]])),
  )
  const bars = steps.map((step) => {
    const [row, start, end] = ['row', 'start', 'end'].map((part) => settled[`${step.id} ${part}`]!) as [number, number, number]
    return { ...step, row, start, end }
  })
  const rowOf = (id: ring.StartupStep) => bars.find((bar) => bar.id === id)!.row

  const verdict = ring.raceVerdict(race)
  const spare = Math.abs(spareMs)

  return (
    <Figure
      number={5}
      title={words.title}
      caption={words.caption[ring.raceCaption(race, order, last)]}
      captionRoom={[words.caption.first, words.caption['last-ringtone']]}
      description={words.description(
        steps.map(({ id }) => `${words.steps[id]}, ${spoken(lengths[id])}`).join('; '),
        order,
        spoken(usedMs),
        verdict === 'late',
      )}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <Choice
          label={words.order}
          options={ORDERS.map((value) => ({ value, text: words.orders[value] }))}
          value={order}
          onChange={(value) => dispatch({ type: 'order', order: value })}
        />
      }
      readouts={
        <>
          <Readout
            value={words.verdict[verdict](tenths(spare))}
            spoken={words.verdict[verdict](spoken(spare))}
            tone={brokenBy ? 'fault' : 'pass'}
            room={words.verdict.spare(tenths(ring.WINDOW_MS))}
          />
          <Readout label={words.shows} value={words.showsAfter(tenths(usedMs))} spoken={words.showsAfter(spoken(usedMs))} />
        </>
      }
      note={words.note(ring.MODEL.android)}
    >
      <Stage
        wide={{ height: 388 }}
        narrow={{ height: 320 }}
        art={({ name }) => {
          const { left, ms, first, gap, bar, top, scale } = PLACES[name]
          const x = (time: number) => fmt(left + time * ms)
          const y = (row: number) => first + row * gap
          const [open, close] = [x(window.startMs), x(window.endMs)]
          // The race is over once the call shows. Below that row the line is only where the deadline was.
          const over = fmt(y(rowOf('show')) + bar / 2 + 8)
          /** A path and not a rectangle, because a step of no length has to leave its line. */
          const box = (from: number, to: number, row: number) =>
            `M${x(from)} ${fmt(y(row) - bar / 2)}V${fmt(y(row) + bar / 2)}H${x(to)}V${fmt(y(row) - bar / 2)}Z`
          const late = bars.filter(({ counts, end }) => counts && end > window.endMs)
          return (
            <>
              <path className="line-past" d={`M${open} ${top}V${scale}M${close} ${over}V${scale}`} />
              <path d={`M${close} ${top}V${over}`} />
              {bars.map(({ id, row, start, end, counts }) => {
                const isLate = counts && end > window.endMs
                // Yellow stops at the deadline: what runs past it is hatched and nothing else.
                const inTime = (!isLate || start < window.endMs) && box(start, isLate ? window.endMs : end, row)
                return (
                  <g key={id}>
                    {isLate && <path className="solid" d={box(Math.max(start, window.endMs), end, row)} />}
                    {inTime && <path className={counts || id === last ? 'solid' : 'solid line-context'} d={inTime} />}
                    {inTime && id === last && (
                      <>
                        <path className="live" stroke="none" d={inTime} />
                        <path d={inTime} />
                      </>
                    )}
                  </g>
                )
              })}
              {late.length > 0 && (
                <Hatch name="late" close>
                  {late.map(({ id, start, end, row }) => (
                    <path key={id} d={box(Math.max(start, window.endMs), end, row)} />
                  ))}
                </Hatch>
              )}
            </>
          )
        }}
        marks={({ name }) => {
          const { left, ms, first, gap, window: level, scale } = PLACES[name]
          const x = (time: number) => left + time * ms
          const y = (row: number) => first + row * gap
          const isWide = name === 'wide'
          return (
            <>
              <Dimension from={{ x: x(window.startMs), y: level }} to={{ x: x(window.endMs), y: level }}>
                {words.allowed(duration(ring.WINDOW_MS))}
              </Dimension>
              {bars.map(({ id, row, end, counts }) => {
                const time = tenths(lengths[id])
                return isWide ? (
                  <span key={id}>
                    <Label at={{ x: left - 20, y: y(row) }} anchor="end" soft={!counts}>
                      {words.steps[id]}
                    </Label>
                    <Label at={{ x: x(end), y: y(row) }} dx={36} anchor="start">
                      {time}
                    </Label>
                  </span>
                ) : (
                  <Label key={id} at={{ x: left, y: y(row) - 25 }} anchor="start" soft={!counts}>
                    {words.steps[id]} {time}
                  </Label>
                )
              })}
              <Scale
                from={{ x: x(0), y: scale }}
                to={{ x: x(ring.RACE_SCALE_MS), y: scale }}
                min={0}
                max={SECONDS.length - 1}
                ticks={SECONDS}
                format={second}
              />
              {brokenBy && <Cross at={{ x: x(window.endMs), y: y(rowOf(brokenBy)) }} dx={9} dy={-19} />}
              {bars.map(({ id, row, start, end }) => (
                <Handle
                  key={id}
                  name={words.steps[id]}
                  value={spoken(lengths[id])}
                  at={{ x: x(end), y: y(row) }}
                  move={{ kind: 'line', axis: 'x', step: 100 * ms, from: x(start), to: x(start + ring.roomFor(lengths, id)), snap: true }}
                  look={GRIP}
                  onMove={(to) => dispatch({ type: 'stretch', step: id, ms: (to.x - x(start)) / ms })}
                />
              ))}
            </>
          )
        }}
      />
    </Figure>
  )
}
