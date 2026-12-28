'use client'

import { useMemo, useReducer, useRef } from 'react'
import { Choice } from '@/kit/Choice'
import { Figure } from '@/kit/Figure'
import { duration, plural, rupees } from '@/kit/format'
import { pathOf } from '@/kit/geometry'
import { Mark } from '@/kit/Mark'
import { useClock, useReducedMotion } from '@/kit/motion'
import { Envelope } from '@/kit/objects/Envelope'
import { Readout } from '@/kit/Readout'
import { Route } from '@/kit/Route'
import { Stage } from '@/kit/Stage'
import {
  after,
  breakAt,
  breakCaption,
  breakVerdict,
  brokenBy,
  brokenPayment,
  changeOf,
  faultAt,
  isSent,
  markBetween,
  REVERSAL_DAYS_SHOP,
  SAMPLE_PAYMENT,
  sayingOf,
  stepAt,
  waitsBy,
  type BreakHop,
  type BreakKind,
  type BreakPhase,
  type LateEnding,
} from '@/lib/upi'
import { upiPaymentFigure5 as words } from '@/strings/en'
import { BreakArt, breakGlyph, BreakMarker, breakUnder, brokenWay, Waits } from './break'
import { PartyMap, partyKey, PartyWords, Saying, screensOf } from './party-map'
import { lineOf, LINES, partyPlaces, routeOf } from './places'

const PLACES = partyPlaces(32)
/** What a sender says stands over the switch in the wide drawing, because the waits have the room under it. */
const SAYS = { narrow: PLACES.narrow.says, wide: { x: 440, y: 84 } }

const AMOUNT = rupees(SAMPLE_PAYMENT.amountPaise)
const SCREENS = screensOf(words.map)
const CAPTIONS = words.caption(AMOUNT)
const VERDICTS = words.verdict(AMOUNT)
const LEFT = words.readouts.within(AMOUNT, plural(REVERSAL_DAYS_SHOP, ...words.readouts.days))

const KINDS: readonly BreakKind[] = ['fail', 'stall']
const ENDINGS: readonly LateEnding[] = ['creditedLate', 'returnedLate']
const TONES: Partial<Record<keyof typeof VERDICTS, 'pass' | 'fault'>> = {
  failed: 'fault',
  returned: 'fault',
  returnedLate: 'fault',
  creditedLate: 'pass',
  confirmedLate: 'pass',
}

interface State {
  hop: BreakHop
  /** What the reader picked last. A hop that can only do the other thing does that, and leaves this as it was. */
  wanted: BreakKind
  /** How the reader has let a pending payment end. */
  later: LateEnding | null
  phase: BreakPhase
  /** While a payment is playing, the step that is under way. */
  at: number
  /** How many times something has been sent, so that the verdict is read out again when it comes out the same. */
  plays: number
}

type Action =
  | { type: 'hop'; hop: BreakHop }
  | { type: 'kind'; kind: BreakKind }
  | { type: 'play'; later: LateEnding | null; at: number }
  | { type: 'tick'; at: number }
  /** The replay has run to its end, or the figure has left the screen. */
  | { type: 'stop' }
  | { type: 'reset' }

const START: State = { hop: 'creditReply', wanted: 'stall', later: null, phase: 'rest', at: 0, plays: 0 }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'reset':
      return START
    case 'hop':
      return { ...state, hop: action.hop, later: null, phase: 'set' }
    case 'kind':
      return { ...state, wanted: action.kind, later: null, phase: 'set' }
    case 'play':
      return { ...state, later: action.later, phase: 'sending', at: action.at, plays: state.plays + 1 }
    case 'tick':
      return { ...state, at: action.at }
    case 'stop':
      return { ...state, phase: 'done' }
  }
}

const spoken = (paise: number | null) => words.map.change[changeOf(paise)](rupees(Math.abs(paise ?? 0), true))

/** The block of waits in one line, for the description. */
function spokenWaits({ waits, none }: ReturnType<typeof waitsBy>) {
  const { heading, names, time } = words.waits
  if (none) return words.waits.none[none]
  if (!waits.length) return ''
  return [heading[waits[0]!.limit], ...waits.map((one) => `${names[one.id]}: ${time[one.limit](duration(one.seconds * 1000, { spoken: true }))}`)]
    .map((sentence) => `${sentence}.`)
    .join(' ')
}

export default function BreakAHop() {
  const [{ hop, wanted, later, phase, at, plays }, dispatch] = useReducer(reduce, START)
  const isReduced = useReducedMotion()
  const figure = useRef<HTMLElement>(null)
  const envelope = useRef<(progress: number) => void>(null)

  const { fault, kind } = breakAt(hop, wanted)
  const { result, first, last, startMs } = useMemo(() => brokenPayment(SAMPLE_PAYMENT, fault, later), [fault, later])
  const clock = useClock(
    figure,
    (elapsed) => {
      const { index, progress } = stepAt(result, startMs + elapsed)
      if (index > last) return
      // The next line is drawn before anything moves along it.
      if (index !== at) dispatch({ type: 'tick', at: index })
      else envelope.current?.(progress)
    },
    () => dispatch({ type: 'stop' }),
  )

  const step = phase === 'sending' ? result.steps[at] : undefined
  /** With nothing sent yet, that is the moment before the PIN: the phone shows whom you are about to pay. */
  const seen = phase === 'set' ? first - 2 : step ? at - 1 : last
  const now = after(result, seen)
  /** Since the reader's press once it is over, and since the last hop while it is playing. */
  const before = phase === 'done' ? first - 1 : step && seen >= first ? seen - 1 : seen
  const map = { now, fresh: phase === 'rest' ? undefined : markBetween(after(result, before), now) }
  const verdict = breakVerdict(phase, result, later)
  const waits = waitsBy(result, step ? at : seen)

  const isCut = step?.outcome === 'silent'
  const message = step && isSent(step)
  /** A bank that is silent uses its line for nothing that anybody could draw. */
  const isUsed = step && (!isCut || message)
  /** With no motion to follow, a replay leaves its whole way drawn: every hop that arrived. */
  const trail = isReduced && phase === 'done' ? result.steps.slice(first, last + 1).filter((one) => one.outcome !== 'silent') : []
  const used = isUsed ? [lineOf(step)] : trail.map(lineOf)

  const change = (action: Action) => {
    clock.stop()
    dispatch(action)
  }
  const pickHop = (picked: BreakHop | null) => {
    if (picked && picked !== hop) change({ type: 'hop', hop: picked })
  }
  const play = (ending: LateEnding | null) => {
    const next = brokenPayment(SAMPLE_PAYMENT, fault, ending)
    dispatch({ type: 'play', later: ending, at: next.first })
    clock.start(next.lengthMs)
  }

  return (
    <Figure
      ref={figure}
      number={5}
      title={words.title}
      caption={CAPTIONS[breakCaption(phase, fault, later)]}
      captionRoom={[CAPTIONS.creditUnanswered, CAPTIONS.debitUnanswered]}
      sayCaption
      sayKey={plays}
      hold={phase === 'sending'}
      description={words.description({
        stop: words.stops[hop],
        kind: words.kinds[kind],
        phone: SCREENS[now.appShows].replace('\n', ' '),
        speaker: words.speaker[now.shopShows],
        yours: spoken(now.yourChangePaise),
        shops: spoken(now.shopChangePaise),
        waits: spokenWaits(waits),
      })}
      onReset={() => change({ type: 'reset' })}
      controls={
        <>
          <Choice
            name="kind"
            label={words.stops[hop]}
            options={KINDS.map((value) => ({ value, text: words.kinds[value], disabled: !faultAt(hop, value) }))}
            value={kind}
            onChange={(picked) => change({ type: 'kind', kind: picked })}
            help={KINDS.every((one) => faultAt(hop, one)) ? '' : words.only[kind]}
          />
          <button type="button" onClick={() => play(null)}>
            {words.send}
          </button>
          {/* Always there, struck through while it can't be used, so that no control comes, goes or moves another. */}
          <Choice
            name="later"
            label={words.later.label}
            options={ENDINGS.map((value) => ({ value, text: words.later[value], disabled: verdict !== 'pending' && !later }))}
            value={later}
            onChange={play}
          />
        </>
      }
      readouts={
        <>
          <Readout
            value={VERDICTS[verdict]}
            tone={TONES[verdict]}
            mark={
              verdict === 'pending' ? (
                <Mark width={12} height={12}>
                  <path d={breakGlyph.stall} />
                </Mark>
              ) : undefined
            }
            room={VERDICTS.pending}
          />
          <Readout label={words.readouts.left} value={verdict === 'pending' ? LEFT : words.readouts.nothing} room={LEFT} />
        </>
      }
      keyWhen="narrow"
      keyItems={partyKey(words.map.parties)}
      note={words.map.stripNote}
    >
      <Stage
        wide={{ height: 408 }}
        narrow={{ height: 448 }}
        onTap={(point, layout) => pickHop(breakUnder(PLACES[layout.name], layout, point))}
        art={({ name }) => {
          const places = PLACES[name]
          return (
            <>
              <PartyMap
                places={places}
                {...map}
                used={used}
                dealingWith={step && lineOf(step) !== 'you' ? lineOf(step) : null}
                atOnce={phase === 'sending'}
              />
              {isCut && message && <path className="line-context" d={pathOf(brokenWay(places, hop).slice(1))} />}
              <BreakArt places={places} hop={hop} outcome={brokenBy(result, hop, step ? at : last)} />
            </>
          )
        }}
        marks={(layout) => {
          const places = PLACES[layout.name]
          const width = 24 * places.scale
          return (
            <>
              {LINES.map((line) => {
                const on = trail.filter((one) => lineOf(one) === line)
                if (!on.length) return null
                const heads = on.some(({ to }) => to !== on[0]!.to) ? 'both' : 'end'
                return <Route key={line} points={routeOf(places, on[0]!)} heads={heads} />
              })}
              {isUsed && (
                <Route
                  key={at}
                  points={isCut ? brokenWay(places, hop).slice(0, 2) : routeOf(places, step)}
                  heads={isCut ? 'none' : 'end'}
                  driver={envelope}
                  progress={0}
                >
                  {message && (
                    <Mark width={width} height={(width * 2) / 3} units>
                      <Envelope width={width} way="live" />
                    </Mark>
                  )}
                </Route>
              )}
              <PartyWords layout={layout} places={places} {...map} words={words.map} />
              <Waits layout={layout} {...waits} words={words.waits} />
              {step && (
                <Saying at={SAYS[layout.name]} from={step.from}>
                  {words.map.says[sayingOf(step)]}
                </Saying>
              )}
              <BreakMarker places={places} hop={hop} kind={kind} onPick={pickHop} words={words} />
            </>
          )
        }}
      />
    </Figure>
  )
}
