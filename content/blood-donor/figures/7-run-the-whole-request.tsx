'use client'

import { useReducer } from 'react'
import { Figure } from '@/kit/Figure'
import { length, measure, percent } from '@/kit/format'
import type { Layout } from '@/kit/geometry'
import { Readout } from '@/kit/Readout'
import { Slider } from '@/kit/Slider'
import { Stage } from '@/kit/Stage'
import * as blood from '@/lib/blood'
import { bloodDonorFigure7 as words } from '@/strings/en'
import { CITY, Extent, onSheet, People, Region, SHEETS, SIZES, type Part } from './map'
import { GroupPicker, Hospital, PersonMark, PlaceNames, Sieve } from './parts'
import { AskedOnStem, Circles, FirstYes, isUnderPin, WayIn, WayInHead } from './run-parts'

const DONORS = blood.makeDonors()

/** The first four rows stand where figure 1 has them. */
const SIEVE = { narrow: { top: 272, down: 18 }, wide: { top: 44, down: 56 } }

const PARTS: Record<Exclude<blood.RunStage, 'first-yes'>, Part> = {
  incompatible: 'wrong',
  ineligible: 'out',
  'too-far': 'out',
  'not-asked': 'waiting',
  asked: 'asked',
}

interface State {
  group: blood.BloodGroup
  /** In km. */
  hospital: blood.Point
  /** Per cent of people who say yes when asked. Nobody has measured it: the reader sets it. */
  rate: number
  seed: number
  /** The runs before this one with the same settings, and how many of them found somebody. */
  earlier: { runs: number; found: number }
}

type Action =
  | { type: 'group'; group: blood.BloodGroup }
  | { type: 'move'; to: blood.Point }
  | { type: 'rate'; rate: number }
  /** `found`: whether the run on the page found somebody. */
  | { type: 'again'; found: boolean }
  | { type: 'reset' }

const NONE = { runs: 0, found: 0 }
const START: State = { group: 'O-', hospital: CITY, rate: 20, seed: 2, earlier: NONE }

function reduce(state: State, action: Action): State {
  const { hospital, seed, earlier } = state
  switch (action.type) {
    // The seed stays when a setting changes. A higher rate then only adds people who say yes.
    case 'group':
      return { ...state, group: action.group, earlier: NONE }
    case 'rate':
      return { ...state, rate: action.rate, earlier: NONE }
    case 'move': {
      const { x, y } = action.to
      // A press on the pin that doesn't move it leaves the count of runs alone.
      return x === hospital.x && y === hospital.y ? state : { ...state, hospital: { x, y }, earlier: NONE }
    }
    case 'again':
      return { ...state, seed: seed + 1, earlier: { runs: earlier.runs + 1, found: earlier.found + Number(action.found) } }
    case 'reset':
      return START
  }
}

/** One request, run to its first yes or to nobody, and what became of every donor. */
function runFor({ group, hospital, rate, seed }: State) {
  const request = { group, hospital, radiusKm: blood.FORM_RADIUS_KM, units: 2, urgency: 'critical' } as const
  const run = blood.simulate(request, DONORS, { ...blood.CLOCK, assumedResponseRate: rate / 100, seed })
  const { radiusKm } = run.steps.at(-1)!
  const { outcomes } = blood.match({ ...request, radiusKm }, DONORS, blood.CLOCK)
  const stages = blood.runStages(run, outcomes)
  const people = outcomes.flatMap(({ donor }, i) => {
    const stage = stages[i]!
    // The first yes has a mark of its own.
    return stage === 'first-yes' ? [] : [{ donor, part: PARTS[stage] }]
  })
  return { run, radiusKm, people }
}

/** The longest captions: a first yes from very near, and nobody. */
const LONGEST = (['first-yes', 'nobody'] as const).map((key) =>
  words.caption[key]({ group: words.groups['AB-'], rate: percent(1), asked: 40, widest: length(100_000), away: words.under(measure('1', 'km')) }),
)

export default function RunTheWholeRequest() {
  const [state, dispatch] = useReducer(reduce, START)
  const { group, hospital, rate, earlier } = state
  const { run, radiusKm, people } = runFor(state)
  const { confirmed, funnel, steps } = run
  const persons = (layout: Layout) => people.map(({ donor, part }) => ({ at: onSheet(SHEETS[layout.name], donor), part }))
  const where = blood.whereabouts(hospital)
  const minutes = confirmed && Math.round(confirmed.yesMinute)
  const widest = (spoken = false) => length(radiusKm * 1000, { spoken })
  const facts = (spoken = false) => {
    const away = Math.round(confirmed?.distanceKm ?? 0)
    return {
      group: words.groups[group],
      rate: percent(rate, 100),
      asked: funnel.alerted,
      widest: widest(spoken),
      away: away === 0 ? words.under(measure('1', 'km', spoken)) : measure(String(away), 'km', spoken),
    }
  }

  return (
    <Figure
      number={7}
      title={words.title}
      caption={words.caption[blood.runCaption(run, rate)](facts())}
      captionRoom={LONGEST}
      say={words.say(words.hospital.at(where.place, where.km), words.groups[group], percent(rate, 100))}
      description={words.description(where, facts(true), funnel, confirmed && { minutes: minutes!, ...blood.whereabouts(confirmed.donor) })}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <>
          <GroupPicker
            label={words.picker.patient}
            group={group}
            onChange={(next) => dispatch({ type: 'group', group: next })}
            words={words.picker}
          />
          <Slider
            label={words.rate}
            value={rate}
            min={0}
            max={100}
            step={5}
            format={(value) => percent(value, 100)}
            onChange={(value) => dispatch({ type: 'rate', rate: value })}
          />
          <button type="button" onClick={() => dispatch({ type: 'again', found: confirmed !== null })}>
            {words.again}
          </button>
        </>
      }
      readouts={
        <>
          <Readout value={words.verdict(minutes)} tone={confirmed ? 'pass' : 'fault'} />
          <Readout label={words.readouts.widest} value={widest()} spoken={widest(true)} room={length(100_000)} />
          <Readout
            label={words.readouts.runs}
            value={words.readouts.found(earlier.found + funnel.confirmed, earlier.runs + 1)}
            room={words.readouts.found(99, 99)}
          />
        </>
      }
      keyItems={[
        { mark: <FirstYes />, text: words.key.yes },
        ...(['asked', 'waiting', 'out', 'wrong'] as const).map((part) => ({ mark: <PersonMark part={part} />, text: words.key[part] })),
      ]}
    >
      <Stage
        wide={{ height: 440 }}
        narrow={{ height: 392 }}
        art={(layout) => {
          const sheet = SHEETS[layout.name]
          return (
            <>
              <Region sheet={sheet} />
              {confirmed && <WayIn layout={layout} from={confirmed.donor} to={hospital} />}
              <People {...SIZES[layout.name]} people={persons(layout)} />
              {/* Over the people, who for a common group would cover most of the smallest circle. */}
              <Extent sheet={sheet}>
                <Circles sheet={sheet} at={hospital} radii={steps.map((step) => step.radiusKm)} />
              </Extent>
            </>
          )
        }}
        marks={(layout) => {
          const firstYes = confirmed && <FirstYes at={onSheet(SHEETS[layout.name], confirmed.donor)} />
          const isUnder = confirmed && isUnderPin(layout, confirmed.donor, hospital)
          return (
            <>
              <PlaceNames layout={layout} names={words.places} />
              <Sieve
                layout={layout}
                {...SIEVE[layout.name]}
                rows={[
                  { label: words.sieve.donors, people: funnel.donors },
                  { label: words.sieve.compatible, people: funnel.compatible },
                  { label: words.sieve.eligible, people: funnel.eligible },
                  { label: words.sieve.inRadius(widest()), people: funnel.inRadius },
                  { label: words.sieve.asked, people: funnel.alerted },
                  { label: words.sieve.sayYes, people: funnel.sayYes },
                  { label: words.sieve.confirmed, people: funnel.confirmed },
                ]}
              />
              {confirmed && <WayInHead layout={layout} from={confirmed.donor} to={hospital} />}
              {isUnder && firstYes}
              <Hospital layout={layout} at={hospital} onMove={(to) => dispatch({ type: 'move', to })} words={words.hospital}>
                <AskedOnStem layout={layout} people={persons(layout)} at={hospital} />
                {!isUnder && firstYes}
              </Hospital>
            </>
          )
        }}
      />
    </Figure>
  )
}
