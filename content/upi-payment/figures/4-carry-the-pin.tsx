'use client'

import { memo, useReducer } from 'react'
import { Balloon } from '@/kit/Balloon'
import { Figure } from '@/kit/Figure'
import { count } from '@/kit/format'
import type { Layout } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Mark, Tick } from '@/kit/Mark'
import { Padlock } from '@/kit/objects/Padlock'
import { Readout } from '@/kit/Readout'
import { Route } from '@/kit/Route'
import { Over, Stage } from '@/kit/Stage'
import { TextField } from '@/kit/TextField'
import {
  ACTORS,
  HOPS,
  pinCaption,
  pinCard,
  pinHops,
  pinLockedAfter,
  pinProblem,
  reveal,
  run,
  SAMPLE_PAYMENT,
  SAMPLE_PIN,
  visibility,
  type Actor,
} from '@/lib/upi'
import { upiPaymentFigure4 as words } from '@/strings/en'
import { Lens } from './lens'
import { LENS_MAP as MAP, partyTapped, routeUnder } from './lens-places'
import { PartyMap, partyKey, PartyWords } from './party-map'
import { lineOf } from './places'

/** What this figure adds to the map: a padlock for each party with a key, a word under your bank, and the lens's card. */
const PLACES = {
  narrow: {
    locks: { switch: { x: 143.1, y: 124.1 }, yourBank: { x: 144.8, y: 222.6 } },
    checked: { x: 98, y: 318 },
    /** Under the map, so a line parts it from the word above. */
    rule: 'M16 334H344',
    card: { x: 16, title: 352, text: 416 },
    boxes: { y: 368, width: 26, height: 30, gap: 4 },
  },
  wide: {
    locks: { switch: { x: 342, y: 161.3 }, yourBank: { x: 342, y: 257.8 } },
    checked: { x: 190, y: 387 },
    rule: '',
    card: { x: 288, title: 302, text: 387 },
    boxes: { y: 321, width: 37, height: 40, gap: 6 },
  },
}

const PIN_HOPS = pinHops().map((id) => HOPS[id])
/** Whose key is on the PIN in each message that carries it. Typing it into the phone isn't one. */
const HOLDERS = PIN_HOPS.flatMap(({ message, pinLockedFor }) => (message && pinLockedFor) || [])
/** The phone shows the PIN and not a step of the payment, and nothing else on the map has changed yet. */
const NOW = run(SAMPLE_PAYMENT).start

const numberOf = (actor: Actor) => ACTORS.indexOf(actor) + 1

interface State {
  /** The party under the lens. */
  actor: Actor
  typed: string
  /** The last thing typed that was a whole PIN. The drawing keeps to it. */
  pin: string
  /** The phone has a new PIN since the lens last moved. */
  fresh: boolean
  /** The last action, or null at rest, when the caption makes the whole point. */
  last: 'look' | 'type' | null
}

type Action = { type: 'look'; actor: Actor } | { type: 'type'; text: string } | { type: 'reset' }

const START: State = { actor: 'app', typed: SAMPLE_PIN, pin: SAMPLE_PIN, fresh: false, last: null }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'reset':
      return START
    case 'look':
      return action.actor === state.actor ? state : { ...state, actor: action.actor, fresh: false, last: 'look' }
    case 'type':
      if (pinProblem(action.text)) return { ...state, typed: action.text, last: 'type' }
      // Typing the last digit back in changes nothing on the drawing.
      return { ...state, typed: action.text, pin: action.text, fresh: state.fresh || action.text !== state.pin, last: 'type' }
  }
}

export default function CarryThePin() {
  const [{ actor, typed, pin, fresh, last }, dispatch] = useReducer(reduce, START)
  const problem = pinProblem(typed)
  const says = pinCard(actor)
  const balloon = <Balloon n={numberOf(actor)} />
  const holder = pinLockedAfter(actor)
  const card = {
    /** Null where the party can't read the PIN. */
    digits: reveal(SAMPLE_PAYMENT, 'pin', visibility(actor).pin, pin),
    boxes: says === 'no' ? 0 : pin.length,
  }
  const spoken = [
    card.digits ? words.boxes.read([...card.digits].join(' ')) : card.boxes > 0 && words.boxes.locked(count(card.boxes)),
    words.card[says](holder ? words.holders[holder] : ''),
  ]
    .filter(Boolean)
    .join(' ')
  /** What the PIN still needs is news of its own, and the verdict behind it would seem to be about what was typed. */
  const isUnfinished = problem !== null && last === 'type'
  const map = { now: NOW, fresh: fresh ? ('appShows' as const) : undefined, noStrips: true }

  return (
    <Figure
      number={4}
      title={words.title}
      caption={words.caption[pinCaption(actor, last !== null)]}
      captionRoom={[words.caption.start]}
      say={isUnfinished ? words.field.help[problem] : `${words.map.parties[actor]}. ${spoken}`}
      description={words.description(words.map.lens.at(numberOf(actor), words.map.parties[actor]), spoken)}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <TextField
          label={words.field.label}
          value={typed}
          hint={words.field.help[problem ?? 'ready']}
          error={problem === 'notDigits' ? words.field.help.notDigits : undefined}
          room={words.field.help.length}
          maxLength={6}
          inputMode="numeric"
          onChange={(text) => dispatch({ type: 'type', text })}
        />
      }
      readouts={
        <Readout
          value={words.verdict[says]}
          spoken={isUnfinished ? '' : undefined}
          mark={balloon}
          room={words.verdict.opensAndChecks}
        />
      }
      keyItems={[
        ...partyKey(words.map.parties).map((item) => ({ ...item, when: 'narrow' as const })),
        { mark: <KeyLock />, text: words.key },
      ]}
    >
      <Stage
        wide={{ height: 408 }}
        narrow={{ height: 436 }}
        onTap={(point, layout) => {
          const tapped = partyTapped(MAP[layout.name], layout, point)
          if (tapped) dispatch({ type: 'look', actor: tapped })
        }}
        art={({ name }) => (
          <>
            <PartyMap places={MAP[name]} {...map} used={PIN_HOPS.map(lineOf)} hub={<Padlock y={4} open />} />
            <path className="line-detail" d={PLACES[name].rule} />
            <path className={!card.digits ? 'solid line-past' : fresh ? 'live' : 'solid'} d={boxesPath(name, card.boxes)} />
          </>
        )}
        marks={(layout) => {
          const places = MAP[layout.name]
          const { card: at, boxes } = PLACES[layout.name]
          const middle = boxes.y + boxes.height / 2
          // Cut in two where the balloon of the party with the key goes.
          const [before, after] = words.card[says]('\n').split('\n')
          return (
            <>
              <PinRoute name={layout.name} on={actor} />
              <PartyWords layout={layout} places={places} {...map} words={words.map} screen={words.dots(pin.length)} />
              <Label at={{ x: at.x, y: at.title }} anchor="start" strong>
                {balloon} {words.map.parties[actor]}
              </Label>
              {Array.from(card.digits ?? '', (digit, i) => (
                <Label
                  key={i}
                  at={{ x: at.x + i * (boxes.width + boxes.gap) + boxes.width / 2, y: middle }}
                  className={fresh ? 'on-signal' : ''}
                  large
                  bare
                >
                  {digit}
                </Label>
              ))}
              {/* With no boxes it stands in their place. */}
              <Label at={{ x: at.x, y: card.boxes ? at.text : middle }} anchor="start">
                {before}
                {holder && after && <Balloon n={numberOf(holder)} />}
                {after}
              </Label>
              {/* Without this the page's line height lifts the lens two pixels off its point. */}
              <div style={{ display: 'contents', lineHeight: 0 }}>
                <Lens
                  layout={layout}
                  places={places}
                  on={actor}
                  onLook={(looked) => dispatch({ type: 'look', actor: looked })}
                  words={words.map}
                />
              </div>
            </>
          )
        }}
      />
    </Figure>
  )
}

function boxesPath(name: Layout['name'], boxes: number) {
  const { card, boxes: box } = PLACES[name]
  return Array.from(
    { length: boxes },
    (_, i) => `M${card.x + i * (box.width + box.gap)} ${box.y}h${box.width}v${box.height}h${-box.width}z`,
  ).join('')
}

/** The way the PIN goes, with a padlock on each message that carries it. A drag between two parties skips it. */
const PinRoute = memo(function PinRoute({ name, on }: { name: Layout['name']; on: Actor }) {
  const { locks, checked } = PLACES[name]
  const { scale } = MAP[name]
  return (
    <>
      {PIN_HOPS.map((hop) => (
        <Route key={hop.from} points={routeUnder(MAP[name], hop, on)} />
      ))}
      <Over>
        {HOLDERS.map((holder) => (
          <Padlock key={holder} {...locks[holder]} scale={scale} />
        ))}
      </Over>
      {HOLDERS.map((holder) => (
        <Label key={holder} at={{ x: locks[holder].x, y: locks[holder].y + 3 * scale }} bare>
          {numberOf(holder)}
        </Label>
      ))}
      <Label at={checked}>
        <Tick /> {words.checked}
      </Label>
    </>
  )
})

const KeyLock = () => (
  // As tall as the words beside it, so that they stand level. The shackle is taller and reaches over the edge.
  <Mark width={18} height={10}>
    <Padlock y={2} scale={0.7} />
  </Mark>
)
