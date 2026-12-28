'use client'

import { memo, useReducer, type Dispatch, type ReactNode } from 'react'
import { Callout } from '@/kit/Callout'
import { Choice } from '@/kit/Choice'
import { Figure } from '@/kit/Figure'
import { clock, duration, fmt, measure } from '@/kit/format'
import { Handle } from '@/kit/Handle'
import { Hatch } from '@/kit/Hatch'
import { Label } from '@/kit/Label'
import { Arrowhead, Cross, Disc, Mark } from '@/kit/Mark'
import { breakStrokes } from '@/kit/objects/breakStrokes'
import { Envelope } from '@/kit/objects/Envelope'
import { Readout } from '@/kit/Readout'
import { Slider } from '@/kit/Slider'
import { Stage } from '@/kit/Stage'
import { Switch } from '@/kit/Switch'
import * as ring from '@/lib/ring'
import { phoneRingFigure6 as words } from '@/strings/en'
import { StateMark } from './call'
import { Door } from './door'
import { messageSign, RingClock, ringingSign, timeOf } from './ring-clock'
import { Stop, STOP_SIZE } from './stops'

const PARTS = ['you', 'email', 'day', 'phone', 'startup'] as const
const SENDERS = ['never', 'none', 'always'] as const
const PHONES = ['locked', 'in-use', 'dnd', 'saver', 'dozing'] as const
const ORDERS = ['show-first', 'connect-first'] as const
const STEPS = ['wake', 'show', 'ringtone', 'voice'] as const

interface State extends ring.Choices {
  /** Whose controls are showing. */
  part: (typeof PARTS)[number]
  /** What the last action changed. Null at rest, when only the break is yellow. */
  last: keyof ring.Choices | null
}

type Action = { type: 'set'; change: Partial<ring.Choices> } | { type: 'part'; part: State['part'] } | { type: 'reset' }

const START: State = {
  first: 'ignore',
  second: 'ignore',
  cut: null,
  rules: { list: 'none', minute: 630, ageMinutes: 2, callsToday: 1, threadRang: false, nightCalls: false },
  phone: 'locked',
  lowered: false,
  lengths: ring.EXAMPLE_STEPS,
  order: 'show-first',
  part: 'you',
  last: null,
}

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'set': {
      // A drag of the break asks for the same place many times over.
      if (action.change.cut !== undefined && action.change.cut === state.cut) return state
      return { ...state, ...action.change, last: Object.keys(action.change)[0] as State['last'] }
    }
    case 'part':
      return { ...state, part: action.part }
    case 'reset':
      return START
  }
}

/** The stop that turns yellow after a change to the phone or the app. A break marks the stop before it. */
const CHANGES: Partial<Record<NonNullable<State['last']>, ring.StopId>> = {
  phone: 'phone',
  lowered: 'push-network',
  lengths: 'app',
  order: 'app',
}

/**
 * The relay runs along `row`, with the names or balloons at `names`. The break slides along `rail`, under the links it can
 * cut, and `clock` is the drawing of what follows.
 */
const PLACES = {
  narrow: {
    row: 60,
    email: { x: 22, width: 22.5 },
    door: { x: 58, gap: 18 },
    stops: [104, 148, 192, 236, 280, 326],
    scale: 0.54,
    clear: 2,
    names: 102,
    state: { y: 31, scale: 0.8 },
    hatch: { width: 16, height: 10 },
    rail: 148,
    clock: { from: 28, to: 332, y: 264, ring: 44, lines: 6, card: { width: 24, height: 18 }, later: { from: 298, at: 322, to: 346 } },
  },
  wide: {
    row: 72,
    email: { x: 48, width: 33 },
    door: { x: 128, gap: 28 },
    stops: [232, 356, 480, 604, 728, 832],
    scale: 0.89,
    clear: 6,
    names: 126,
    state: { y: 28, scale: 1 },
    hatch: { width: 24, height: 12 },
    rail: 184,
    clock: { from: 48, to: 832, y: 296, ring: 48, lines: 9, card: { width: 32, height: 24 }, later: { from: 744, at: 790, to: 832 } },
  },
} as const
type Places = (typeof PLACES)[keyof typeof PLACES]

const LINES = { done: undefined, dropped: 'line-past', unanswered: 'line-route', 'not-reached': 'line-past', unknown: 'line-context' } as const
const WAYS = { reached: 'subject', waiting: 'context', never: 'past' } as const

/** Where the link of each handover begins and ends, and where the break goes on it. */
const linksOf = ({ stops, scale, clear }: Places) =>
  ring.HANDOVERS.map(({ from, to }, i) => {
    const half = (id: ring.StopId) => (STOP_SIZE[id].width / 2) * scale + clear
    const ends = { from: fmt(stops[i]! + half(from)), to: fmt(stops[i + 1]! - half(to)) }
    return { ...ends, middle: fmt((ends.from + ends.to) / 2) }
  })
const LINKS = { narrow: linksOf(PLACES.narrow), wide: linksOf(PLACES.wide) }

/** The time slider runs from noon to noon, so that the night is in one piece. This goes both ways. */
const fromNoon = (minutes: number) => (minutes + 720) % 1440

/** Declining and hanging up are answers, so they get no cross. */
const TONES: Partial<Record<ring.PlayedVerdict, 'pass' | 'fault'>> = {
  handledFirst: 'pass',
  handledSecond: 'pass',
  digest: 'fault',
  refused: 'fault',
  neverRang: 'fault',
  missedTwice: 'fault',
  unnoticed: 'fault',
  failed: 'fault',
}

const age = (minutes: number, isSpoken = false) => measure(String(minutes), 'min', isSpoken)
const seconds = (ms: number) => duration(ms, { tenths: true })
const KEY = [
  ...ring.STOPS.map((id, i) => ({ mark: i + 1, text: words.stops[id], when: 'narrow' as const })),
  ...[{ sign: <Envelope width={18} />, text: words.email }, { sign: ringingSign, text: words.ringing }, { sign: messageSign, text: words.message }].map(({ sign, text }) => ({
    // As wide as a balloon, and lower than the drawing in it, so that this stands level with the words.
    mark: <Mark width={18} height={10}>{sign}</Mark>,
    text,
  })),
]

function describe(played: ring.PlayedOut) {
  const { attempts, refusedBy, ending } = played
  const links = attempts.at(-1)?.handovers ?? []
  const lost = links.find(({ status }) => status === 'dropped')
  const end = links.at(-1)?.status
  return words.description({
    sets: refusedBy ? 'refused' : lost ? 'lost' : ending.kind === 'unknown' ? 'unknown' : end === 'done' ? 'answered' : 'unanswered',
    lost: lost ? words.gaps[lost.id] : null,
    tries: attempts.map(({ ring: rang, startMs, endMs }) => ({
      is: ending.kind === 'unknown' ? 'unknown' : !rang ? 'silent' : rang.noticed ? 'rings' : 'hidden',
      time: duration(endMs - startMs, { spoken: true }),
    })),
    wait: duration(ring.TIMES.secondRingWaitMs, { spoken: true }),
    ends: ending.kind === 'unknown' ? '' : `${words.gets[ending.kind as keyof typeof words.gets]}, ${words.when[played.when.is](timeOf(played, true))}`,
  })
}

/** Everything the reader can set but the break. A drag of that leaves these alone, because React writes to every radio button that it draws again. */
const Controls = memo(function Controls({ part, first, second, rules, phone, lowered, lengths, order, dispatch }: Omit<State, 'cut' | 'last'> & { dispatch: Dispatch<Action> }) {
  const set = (change: Partial<ring.Choices>) => dispatch({ type: 'set', change })
  const setRules = (change: Partial<ring.Controls>) => set({ rules: { ...rules, ...change } })
  const controls: Record<State['part'], ReactNode> = {
    you: (
      <>
        {([['first', first], ['second', second]] as const).map(([which, reply]) => (
          <Choice
            key={which}
            label={words[which]}
            options={ring.REPLIES.map((value) => ({ value, text: words.replies[value] }))}
            value={reply}
            onChange={(value) => set({ [which]: value })}
          />
        ))}
      </>
    ),
    email: (
      <>
        <Choice
          label={words.sender}
          options={SENDERS.map((value) => ({ value, text: words.senders[value] }))}
          value={rules.list}
          onChange={(list) => setRules({ list })}
        />
        <div className="control-columns">
          <Slider
            label={words.age}
            value={rules.ageMinutes}
            min={0}
            max={60}
            ticks={6}
            snap={[ring.GATE_LIMITS.oldestEventMs / 60_000]}
            unit="min"
            spoken={(minutes) => age(minutes, true)}
            onChange={(ageMinutes) => setRules({ ageMinutes })}
          />
          <Switch label={words.night} on={!!rules.nightCalls} onChange={(nightCalls) => setRules({ nightCalls })} />
        </div>
      </>
    ),
    day: (
      <>
        <div className="control-columns">
          <Slider
            label={words.time}
            value={fromNoon(rules.minute)}
            min={0}
            max={1438}
            step={2}
            ticks={8}
            format={(minutes) => clock(fromNoon(minutes))}
            onChange={(minutes) => setRules({ minute: fromNoon(minutes) })}
          />
          <Slider
            label={words.calls}
            value={rules.callsToday}
            min={0}
            max={ring.DEFAULT_SETTINGS.callsPerDay}
            // A thread that rang is a call that was made, so the two never disagree.
            onChange={(callsToday) => setRules({ callsToday, threadRang: rules.threadRang && callsToday > 0 })}
          />
        </div>
        <Switch
          label={words.thread}
          on={rules.threadRang}
          onChange={(threadRang) => setRules({ threadRang, callsToday: Math.max(rules.callsToday, threadRang ? 1 : 0) })}
        />
      </>
    ),
    phone: (
      <>
        <Choice
          label={words.phoneState}
          options={PHONES.map((value) => ({ value, text: words.phoneStates[value] }))}
          value={phone}
          onChange={(value) => set({ phone: value })}
        />
        <Switch label={words.lower} on={lowered} onChange={(on) => set({ lowered: on })} />
      </>
    ),
    startup: (
      <>
        <Choice
          label={words.order}
          options={ORDERS.map((value) => ({ value, text: words.orders[value] }))}
          value={order}
          onChange={(value) => set({ order: value })}
        />
        <div className="control-halves">
          {STEPS.map((step) => (
            <Slider
              key={step}
              label={words.steps[step]}
              value={lengths[step]}
              min={0}
              max={6000}
              step={100}
              ticks={6}
              format={seconds}
              spoken={(ms) => duration(ms, { spoken: true })}
              onChange={(ms) => set({ lengths: { ...lengths, [step]: ms } })}
            />
          ))}
        </div>
      </>
    ),
  }

  return (
    <>
      <Choice
        label={words.part}
        options={PARTS.map((value) => ({ value, text: words.parts[value] }))}
        value={part}
        onChange={(value) => dispatch({ type: 'part', part: value })}
      />
      {controls[part]}
    </>
  )
})

export default function MissTheCall() {
  const [state, dispatch] = useReducer(reduce, START)
  const { last, cut, ...settings } = state
  // The controls can't give a time, a count or a length that has no answer.
  const played = ring.playOut(state)!
  const { attempts, ending, refusedBy, stops, landing, rings, verdict, when } = played
  const handovers = attempts.at(-1)?.handovers
  const cutAt = ring.HANDOVERS.findIndex(({ id }) => id === cut)
  const changed = last === 'cut' ? ring.HANDOVERS[cutAt]?.from : last ? CHANGES[last] : undefined

  return (
    <Figure
      number={6}
      title={words.title}
      caption={words.caption[played.caption]({
        because: words.because[refusedBy as keyof typeof words.because],
        until: played.decided.heldUntil,
        night: clock(played.nightMinute ?? 0),
        label: ending.label,
      })}
      captionRoom={[words.caption['window-missed'](), words.caption.unknown()]}
      sayCaption
      description={describe(played)}
      onReset={() => dispatch({ type: 'reset' })}
      controls={<Controls {...settings} dispatch={dispatch} />}
      readouts={
        <>
          <Readout value={words.verdict[verdict]} tone={TONES[verdict]} room={words.verdict.handledSecond} />
          <Readout label={words.readouts.rings} value={rings ?? words.unknown} room={words.unknown} />
          <Readout label={words.readouts.gets} value={words.gets[ending.kind as keyof typeof words.gets]} room={words.gets.handled} />
          <Readout
            label={words.readouts.when}
            value={words.when[when.is](timeOf(played))}
            spoken={words.when[when.is](timeOf(played, true))}
            room={words.when.unknown()}
          />
        </>
      }
      keyItems={KEY}
      note={words.note}
    >
      <Stage
        wide={{ height: 344 }}
        narrow={{ height: 304 }}
        art={({ name, px }) => {
          const places = PLACES[name]
          const { row, email, door, scale, state: mark, hatch, rail } = places
          const links = LINKS[name]
          const [out, into] = [email.x + email.width / 2, fmt(places.stops[0]! - (STOP_SIZE.server.width / 2) * scale - places.clear)]
          const lost = handovers?.findIndex(({ status }) => status === 'dropped') ?? -1
          const at = links[cutAt]?.middle
          // The rail stops at the edge of the outline that the break, 24 px across, leaves behind.
          const railFrom = door.x + (cut ? 12 / px : 0)
          return (
            <>
              <path d={`M${out} ${row}H${refusedBy ? door.x - 4 : into}`} />
              {refusedBy && <path className="line-past" d={`M${door.x + 4} ${row}H${into}`} />}
              <Door name="rules" x={door.x} y={row} gap={door.gap} runs="right" is={refusedBy ? 'shut' : 'open'} />
              <Envelope x={email.x} y={row} width={email.width} way={last === 'rules' ? 'live' : 'subject'} />
              {links.map(({ from, to }, i) => (
                <path key={i} className={LINES[handovers?.[i]!.status ?? 'not-reached']} d={`M${from} ${row}H${to}`} />
              ))}
              {lost >= 0 && (
                <Hatch name="lost" close>
                  <rect key={lost} x={fmt(links[lost]!.middle - hatch.width / 2)} y={row - hatch.height / 2} {...hatch} />
                </Hatch>
              )}
              {ring.STOPS.map((id, i) => (
                <Stop
                  key={id}
                  id={id}
                  x={places.stops[i]!}
                  y={row}
                  scale={scale}
                  landing={landing}
                  way={id === changed && stops[i] === 'reached' ? 'live' : WAYS[stops[i]!]}
                />
              ))}
              <StateMark state={state.phone} x={places.stops[2]} y={mark.y} scale={mark.scale} />
              <path className="line-detail" d={`M${fmt(railFrom)} ${rail}H${links[4]!.middle}${links.map(({ middle }) => `M${middle} ${rail - 5}v10`).join('')}`} />
              {at && <path d={`M${at} ${rail}V${row + (cutAt === lost ? hatch.height / 2 : 0)}`} />}
            </>
          )
        }}
        marks={({ name }) => {
          const places = PLACES[name]
          const { row, door, names, rail } = places
          const links = LINKS[name]
          const isWide = name === 'wide'
          const parked = { x: door.x, y: rail }
          const breaks = [parked, ...links.map(({ middle }) => ({ x: middle, y: rail }))]
          return (
            <>
              {isWide && <Arrowhead at={{ x: links[0]!.from - 2 * places.clear - STOP_SIZE.server.width * places.scale, y: row }} from={{ x: door.x, y: row }} className={refusedBy ? 'line-context' : ''} />}
              {links.map(({ from, to, middle }, i) => {
                const status = handovers?.[i]!.status
                return (
                  <span key={i}>
                    {isWide && <Arrowhead at={{ x: to, y: row }} from={{ x: from, y: row }} className={status === 'done' ? '' : status === 'unanswered' ? 'line-detail' : 'line-context'} />}
                    {status === 'dropped' && <Cross size={12} at={{ x: middle, y: row }} dy={-18} />}
                    {status === 'unknown' && <Label at={{ x: middle, y: row }}>{words.unsure}</Label>}
                  </span>
                )
              })}
              {refusedBy && <Cross size={12} at={{ x: door.x, y: row - door.gap }} dy={-12} />}
              <Label at={{ x: door.x, y: names }}>{isWide ? words.rules.replace('\n', ' ') : words.rules}</Label>
              {ring.STOPS.map((id, i) =>
                isWide ? (
                  <Label key={id} at={{ x: places.stops[i]!, y: names }} soft={stops[i] !== 'reached'}>
                    {words.stops[id]}
                  </Label>
                ) : (
                  <Callout key={id} n={i + 1} at={{ x: places.stops[i]!, y: names }} />
                ),
              )}
              <Label at={parked} dy={28} soft={cut !== null}>
                {words.break}
              </Label>
              <RingClock places={places.clock} played={played} live={last === 'first' ? 0 : last === 'second' ? 1 : null} />
              <Handle
                name={words.break}
                value={words.breakAt(cut && words.gaps[cut])}
                at={breaks[cutAt + 1]!}
                home={parked}
                move={{ kind: 'stops', stops: breaks }}
                onMove={(_, { stop }) => dispatch({ type: 'set', change: { cut: ring.HANDOVERS[stop - 1]?.id ?? null } })}
              >
                <Disc>
                  <path d={breakStrokes} />
                </Disc>
              </Handle>
            </>
          )
        }}
      />
    </Figure>
  )
}
