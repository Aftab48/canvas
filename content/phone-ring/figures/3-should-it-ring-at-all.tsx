'use client'

import { Fragment, useReducer, type ReactNode } from 'react'
import { Choice } from '@/kit/Choice'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { clock, fmt, measure } from '@/kit/format'
import { pathOf } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Hatch } from '@/kit/Hatch'
import { Label } from '@/kit/Label'
import { Cross, Tick } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { Envelope } from '@/kit/objects/Envelope'
import { Readout } from '@/kit/Readout'
import { Scale } from '@/kit/Scale'
import { Slider } from '@/kit/Slider'
import { Over, Stage } from '@/kit/Stage'
import { Switch } from '@/kit/Switch'
import * as ring from '@/lib/ring'
import { phoneRingFigure3 as words } from '@/strings/en'
import { CallPhone } from './call'
import { Door } from './door'

interface State extends ring.Controls {
  nightCalls: boolean
  /** False at rest, when only the handle is yellow. */
  touched: boolean
}

type Action = { type: 'set'; change: Partial<ring.Controls> } | { type: 'reset' }

const START: State = {
  list: 'none',
  minute: 120,
  ageMinutes: 2,
  callsToday: 0,
  threadRang: false,
  nightCalls: false,
  touched: false,
}

function reduce(state: State, action: Action): State {
  if (action.type === 'reset') return START
  // Most moves of a pointer stay on the same six minutes.
  if (action.change.minute === state.minute) return state
  return { ...state, ...ring.adjust(state, action.change), touched: true }
}

const SENDERS = ['never', 'none', 'always'] as const
const { quietFrom, quietTo, callsPerDay } = ring.DEFAULT_SETTINGS
/** The longest thing Pager can write down here: a thread that has rung, asked about again at night. */
const LONGEST_WORDS = ring.atTheDoors({ ...START, list: 'always', nightCalls: true, threadRang: true, callsToday: 1 })!.decided.outcome
/** The time that takes the most room in a caption. */
const WIDEST = '00:00'
const OLDEST = ring.GATE_LIMITS.oldestEventMs / 60_000

/** The day runs from noon to noon, so that the night is in one piece. The handle goes in steps of six minutes. */
const DAY = 1440
const NOON = 720
const STEP = 6
const sinceNoon = (minute: number) => (minute - NOON + DAY) % DAY

/**
 * The email's way through the doors goes down the narrow drawing and across the wide one. `track` is where that way
 * lies, and the other places on it are counted along it: where it starts and ends, the doors, how far before a shut door
 * the email waits, and where it stands when it has got through them all.
 */
const PLACES = {
  narrow: {
    day: { y: 60, from: 28, to: 332, hours: 6 },
    // The ends of quiet hours are broken where the hours of the day are printed.
    quiet: { ends: [50, 70, 92, 112], line: 104, hatch: 8 },
    runs: 'down',
    track: 44,
    start: 130,
    // An open door ends above the email that waits at the next one, and above the email that has got through.
    doors: [160, 208, 256, 304, 352],
    gap: 24,
    before: 14,
    through: 386,
    end: 398,
    email: 21,
    phone: { x: 44, y: 418, width: 20 },
  },
  wide: {
    day: { y: 72, from: 60, to: 820, hours: 3 },
    quiet: { ends: [60, 144], line: 134, hatch: 10 },
    runs: 'right',
    track: 264,
    start: 60,
    doors: [164, 300, 436, 572, 708],
    gap: 36,
    before: 20,
    through: 766,
    end: 804,
    email: 27,
    phone: { x: 820, y: 264, width: 32 },
  },
} as const
type Places = (typeof PLACES)[keyof typeof PLACES]

const onDay = ({ from, to }: Places['day'], minute: number) => from + (sinceNoon(minute) / DAY) * (to - from)
const onTrack = ({ runs, track }: Places, along: number) => (runs === 'down' ? { x: track, y: along } : { x: along, y: track })

/** The way of the email, and the email on it. After an action that opens or shuts a door it goes there along the way. */
function Email({ places, passed, isLive, children }: { places: Places; passed: number; isLive: boolean; children: ReactNode }) {
  const { start, doors, before, through, end, email } = places
  const { stop } = useSettled({ stop: passed })
  const at = (door: number) => (door < doors.length ? doors[door]! - before : through)
  const along = at(Math.floor(stop)) + (at(Math.ceil(stop)) - at(Math.floor(stop))) * (stop % 1)
  const way = (from: number, to: number) => pathOf([onTrack(places, from), onTrack(places, to)])
  return (
    <>
      <path d={way(start, along)} />
      {/* Nothing is left of the way once the email is through, and the sound of the phone needs the room. */}
      {stop < doors.length && <path className="line-past" d={way(along, end)} />}
      {children}
      <Envelope {...onTrack(places, along)} width={email} way={isLive ? 'live' : 'subject'} />
    </>
  )
}

/** What stands at a place on the email's way, and what the settings make of it: beside the narrow drawing, and under the wide one. */
function Named({ isWide, along, name, value, isSoft }: { isWide: boolean; along: number; name: string; value?: string; isSoft?: boolean }) {
  return (
    <>
      <Label at={isWide ? { x: along, y: 330 } : { x: 96, y: along }} anchor={isWide ? 'middle' : 'start'} soft={isSoft}>
        {isWide ? name : name.replace('\n', ' ')}
      </Label>
      {value && (
        <Label at={isWide ? { x: along, y: 372 } : { x: 348, y: along }} anchor={isWide ? 'middle' : 'end'} soft={isSoft} strong={!isSoft}>
          {value}
        </Label>
      )}
    </>
  )
}

/** What no control changes: the hours of the day, and where quiet hours begin and end. */
const days = Object.fromEntries(
  (['narrow', 'wide'] as const).map((name) => {
    const { day, quiet } = PLACES[name]
    const ends = [quietFrom, quietTo].map((time) => onDay(day, ring.minutesOf(time)))
    const [from, to] = ends.map((x) => ({ x, y: quiet.line }))
    return [
      name,
      <>
        <Scale
          from={{ x: day.from, y: day.y }}
          to={{ x: day.to, y: day.y }}
          min={0}
          max={DAY}
          ticks={Array.from({ length: 24 / day.hours + 1 }, (_, i) => i * day.hours * 60)}
          format={(minutes) => clock(minutes + NOON)}
          line="object"
        />
        <Over>
          <path
            className="line-detail"
            d={ends.map((x) => quiet.ends.map((y, i) => `${i % 2 ? 'V' : `M${fmt(x)} `}${y}`).join('')).join('')}
          />
        </Over>
        <Dimension from={from!} to={to!}>
          {name === 'wide' ? words.quietLong(quietFrom, quietTo) : words.quiet}
        </Dimension>
      </>,
    ]
  }),
)

export default function ShouldItRingAtAll() {
  const [state, dispatch] = useReducer(reduce, START)
  const { list, minute, ageMinutes, callsToday, threadRang, nightCalls, touched } = state
  // The controls can't give a time or a count that Pager doesn't allow.
  const { rule, doors, passed, gets, caption, decided } = ring.atTheDoors(state)!
  const set = (change: Partial<ring.Controls>) => dispatch({ type: 'set', change })
  const now = clock(minute)
  const sentence = words.caption[caption](now, quietFrom, quietTo)
  const age = (minutes: number, isSpoken = false) => measure(String(minutes), 'min', isSpoken)
  const isCall = gets === 'call'
  const values: Record<ring.DoorId, string> = {
    'never-list': words.senders[list],
    'quiet-hours': doors[1]!.isWaived ? words.values.waived : now,
    'too-old': words.values.old(age(ageMinutes)),
    'thread-rang': threadRang ? words.values.rang : words.values.silent,
    'daily-limit': words.values.calls(callsToday),
  }

  return (
    <Figure
      number={3}
      title={words.title}
      caption={sentence}
      captionRoom={[words.caption.quiet(WIDEST, quietFrom, quietTo), words.caption['thread-rang-held'](WIDEST, quietFrom, quietTo)]}
      description={words.description(now, quietFrom, quietTo, rule)}
      onReset={() => dispatch({ type: 'reset' })}
      // The answer stays the same when one of these comes, so without it nothing would be heard of what the control did.
      say={caption === 'quiet-always' || caption === 'quiet-night' ? sentence : undefined}
      controls={
        <>
          <Choice
            label={words.sender}
            options={SENDERS.map((value) => ({ value, text: words.senders[value] }))}
            value={list}
            onChange={(value) => set({ list: value })}
          />
          <div className="control-columns">
            <Slider
              label={words.age}
              value={ageMinutes}
              min={0}
              max={60}
              ticks={6}
              snap={[OLDEST]}
              unit="min"
              spoken={(minutes) => age(minutes, true)}
              onChange={(value) => set({ ageMinutes: value })}
            />
            <Slider label={words.calls} value={callsToday} min={0} max={callsPerDay} onChange={(value) => set({ callsToday: value })} />
          </div>
          <div className="switches">
            <Switch label={words.thread} on={threadRang} onChange={(on) => set({ threadRang: on })} />
            <Switch label={words.night} on={nightCalls} onChange={(on) => set({ nightCalls: on })} />
          </div>
        </>
      }
      readouts={
        <>
          <Readout value={words.verdict[rule]} tone={isCall ? 'pass' : 'fault'} room={words.verdict['too-old']} />
          <Readout label={words.readouts.gets} value={words.gets[gets](clock(ring.minuteOfDay(decided.at)))} room={words.gets.held(quietTo)} />
          <Readout label={words.readouts.words} value={decided.outcome} room={LONGEST_WORDS} />
        </>
      }
    >
      <Stage
        wide={{ height: 388 }}
        narrow={{ height: 448 }}
        art={({ name }) => {
          const places = PLACES[name]
          const { day, quiet, phone } = places
          const [from, to] = [quietFrom, quietTo].map((time) => onDay(day, ring.minutesOf(time))) as [number, number]
          return (
            <>
              {rule === 'quiet-hours' && (
                <Hatch name="night" close>
                  <rect x={fmt(from)} y={day.y - quiet.hatch} width={fmt(to - from)} height={quiet.hatch} />
                </Hatch>
              )}
              <Email places={places} passed={passed} isLive={touched}>
                {doors.map(({ id, is }, i) => (
                  <Door key={id} name={id} {...onTrack(places, places.doors[i]!)} gap={places.gap} runs={places.runs} is={is} />
                ))}
              </Email>
              <CallPhone {...phone} landing={null} rings={isCall} way={!isCall ? 'past' : touched ? 'live' : 'subject'} />
            </>
          )
        }}
        marks={({ name }) => {
          const places = PLACES[name]
          const { day } = places
          const isWide = name === 'wide'
          const at = { x: onDay(day, minute), y: day.y }
          return (
            <>
              {days[name]}
              {/* In pixels, so that it stays clear of the handle's focus ring at every size. */}
              <Label at={at} dy={-28} strong>
                {now}
              </Label>
              <Named isWide={isWide} along={isWide ? places.start : places.start + 2} name={words.email} />
              {doors.map(({ id, is }, i) => {
                const along = places.doors[i]!
                const sign = isWide ? { x: along, y: 214 } : { x: 82, y: along }
                return (
                  <Fragment key={id}>
                    {is === 'open' && <Tick at={sign} />}
                    {is === 'shut' && <Cross at={sign} />}
                    <Named isWide={isWide} along={along} name={words.doors[id]} value={values[id]} isSoft={is === 'past'} />
                  </Fragment>
                )
              })}
              <Named
                isWide={isWide}
                along={isWide ? places.phone.x : places.phone.y}
                name={words.phone}
                value={words.phoneGets[isCall ? 'call' : 'none']}
                isSoft={!isCall}
              />
              <Handle
                name={words.time}
                value={now}
                at={at}
                move={{ kind: 'line', axis: 'x', step: ((day.to - day.from) * STEP) / DAY, from: day.from, to: onDay(day, NOON - STEP), snap: true }}
                onMove={({ x }) => {
                  const steps = Math.round((((x - day.from) / (day.to - day.from)) * DAY) / STEP)
                  set({ minute: (NOON + steps * STEP) % DAY })
                }}
              />
            </>
          )
        }}
      />
    </Figure>
  )
}
