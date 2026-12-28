'use client'

import { useMemo, useReducer } from 'react'
import { Figure } from '@/kit/Figure'
import { fmt, length, list, measure, plural } from '@/kit/format'
import { degrees, type Point } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Disc, Mark } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { Readout } from '@/kit/Readout'
import { Over, Stage } from '@/kit/Stage'
import { Stepper } from '@/kit/Stepper'
import * as blood from '@/lib/blood'
import { bloodDonorFigure6 as words } from '@/strings/en'
import { CITY, Extent, layersOf, onSheet, People, PinHead, PinStem, Region, SHEETS, SIZES, type Part, type Person } from './map'
import { GroupPicker, PersonMark, PlaceNames } from './parts'
import { TimeAxis } from './time-axis'

const DONORS = blood.makeDonors()

/** Which way the handle stands from the hospital: up and to the right, where none of its four places is on a town or a name. */
const OUT = { x: 0.9, y: -0.436 }
const OUTWARDS = fmt(degrees({ x: 0, y: 0 }, OUT))

const requestFor = (group: blood.BloodGroup) =>
  ({ group, hospital: CITY, radiusKm: blood.FORM_RADIUS_KM, units: 2, urgency: 'critical' }) satisfies blood.BloodRequest
const searchFor = (group: blood.BloodGroup) => blood.escalate(requestFor(group), DONORS, blood.CLOCK)
/** Everybody suits this group, so its search is the longest, finds the most people and has the longest caption at its end. */
const LONGEST = searchFor('AB+')

interface State {
  group: blood.BloodGroup
  /** Which circle is being searched, from 0. */
  step: number
}

type Action = { type: 'step'; to: number } | { type: 'group'; group: blood.BloodGroup } | { type: 'reset' }

const START: State = { group: 'O-', step: 0 }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'step':
      // A drag reports the nearest circle at every move, and most of them change nothing.
      return action.to === state.step ? state : { ...state, step: action.to }
    case 'group':
      return { ...state, group: action.group }
    case 'reset':
      return START
  }
}

const isIn = (...parts: Part[]) => ({ part }: { part: Part }) => parts.includes(part)
const asAsked = (layer: Point[]) => layer.map((at): Person => ({ at, part: 'asked' }))

const people = (count: number) => plural(count, ...words.people)

function captionOf(group: blood.BloodGroup, search: blood.Escalation, step: number) {
  const { radiusKm, minute, waitMinutes, inCircle, alerted } = search.steps[step]!
  return words.caption[blood.searchCaption(search, step)]({
    group: words.groups[group],
    km: length(radiusKm * 1000),
    minute,
    wait: waitMinutes,
    thin: blood.THIN_MOST,
    inCircle: people(inCircle),
    asked: alerted.length,
    more: plural(alerted.length, ...words.morePeople),
  })
}

export default function WidenTheSearch() {
  const [{ group, step }, dispatch] = useReducer(reduce, START)
  // The four circles of a group. A step needs no new search.
  const search = useMemo(() => searchFor(group), [group])
  const { steps } = search
  const { radiusKm, minute, inCircle, alerted, alertedTotal } = steps[step]!
  const { outcomes } = blood.match({ ...requestFor(group), radiusKm }, DONORS, blood.CLOCK)
  const persons = outcomes.map((outcome) => ({ km: outcome.donor, part: blood.searchPart(outcome, search, step) }))
  const spokenKm = length(radiusKm * 1000, { spoken: true })
  const goTo = (to: number) => dispatch({ type: 'step', to })

  return (
    <Figure
      number={6}
      title={words.title}
      caption={captionOf(group, search, step)}
      captionRoom={[captionOf('AB+', LONGEST, 3)]}
      say={words.say(words.groups[group], spokenKm)}
      description={words.description({
        group: words.groups[group],
        circles: list(steps.map((one) => String(one.radiusKm))),
        minutes: list(steps.map((one) => String(one.minute))),
        km: spokenKm,
        inCircle: people(inCircle),
        now: alerted.length,
        earlier: alertedTotal - alerted.length,
        waiting: inCircle - alertedTotal,
      })}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <>
          <Stepper count={steps.length} step={step + 1} onStep={(to) => goTo(to - 1)} />
          <GroupPicker
            label={words.picker.patient}
            group={group}
            onChange={(next) => dispatch({ type: 'group', group: next })}
            words={words.picker}
          />
        </>
      }
      readouts={
        <>
          <Readout value={words.verdict[blood.searchVerdict(search, step)](people(alertedTotal))} />
          <Readout
            label={words.readouts.minute}
            value={measure(String(minute), 'min')}
            spoken={measure(String(minute), 'min', true)}
            room={measure(String(LONGEST.endMinute), 'min')}
          />
          <Readout
            label={words.readouts.inCircle}
            value={inCircle}
            unit={words.people[inCircle === 1 ? 0 : 1]}
            room={people(LONGEST.steps[3]!.inCircle)}
          />
        </>
      }
      keyItems={(['found', 'asked', 'waiting', 'out', 'wrong'] as const).map((part) => ({ mark: <PersonMark part={part} />, text: words.key[part] }))}
      note={words.note(search.batchSize)}
    >
      <Stage
        wide={{ height: 440 }}
        narrow={{ height: 336 }}
        art={({ name }) => {
          const sheet = SHEETS[name]
          const { ring, disc } = SIZES[name]
          const { x, y } = onSheet(sheet, CITY)
          const placed = persons.map(({ km, part }) => ({ at: onSheet(sheet, km), part }))
          const asked = placed.filter(isIn('asked')).map(({ at }) => at)
          return (
            <>
              <Region sheet={sheet} />
              <Extent sheet={sheet}>
                {steps.map((one, i) =>
                  i === step ? null : (
                    <circle key={i} className={i < step ? 'line-past' : 'line-context'} cx={fmt(x)} cy={fmt(y)} r={fmt(one.radiusKm * sheet.scale)} />
                  ),
                )}
                <People ring={ring} disc={disc} people={placed.filter(isIn('wrong', 'out', 'waiting'))} />
                {/* Over the people not asked, or a crowd in the city would hide it. Nobody stands near enough to the edge to be cut. */}
                <SearchedCircle x={x} y={y} radius={radiusKm * sheet.scale} />
              </Extent>
              {/* Those asked earlier lie over each other like coins too. As one path, thirty rings in the city would be a blot. */}
              {[...layersOf(asked, disc).map(asAsked), placed.filter(isIn('found'))].map((layer, i) => (
                <People key={i} ring={ring} disc={disc} people={layer} />
              ))}
            </>
          )
        }}
        marks={(layout) => {
          const sheet = SHEETS[layout.name]
          const { disc } = SIZES[layout.name]
          const at = onSheet(sheet, CITY)
          const stops = steps.map((one) => onSheet(sheet, { x: CITY.x + one.radiusKm * OUT.x, y: CITY.y + one.radiusKm * OUT.y }))
          return (
            <>
              <PlaceNames layout={layout} names={words.places} />
              <Mark at={at} width={26} height={78}>
                <PinStem />
              </Mark>
              {/* Once more in front of the stem, or it would split them in two. Anybody closer would hide the dot at the exact place. */}
              <Over>
                <People
                  {...SIZES[layout.name]}
                  people={persons
                    .filter(isIn('found'))
                    .map(({ km, part }) => ({ at: onSheet(sheet, km), part }))
                    .filter((one) => Math.hypot(one.at.x - at.x, one.at.y - at.y) > disc + 2)}
                />
              </Over>
              <Mark at={at} width={26} height={78}>
                <PinHead />
              </Mark>
              <TimeAxis layout={layout} steps={steps} step={step} end={LONGEST.endMinute} words={words.axis} />
              <Handle
                name={words.handle}
                value={spokenKm}
                at={stops[step]!}
                move={{ kind: 'stops', stops, up: 'next' }}
                onMove={(_, { stop }) => goTo(stop)}
              >
                <Disc>
                  <path transform={`rotate(${OUTWARDS})`} d="M-7 0H7M-3.5 -3.5L-7 0L-3.5 3.5M3.5 -3.5L7 0L3.5 3.5" />
                </Disc>
              </Handle>
            </>
          )
        }}
      />
    </Figure>
  )
}

/** It grows or shrinks to its new radius, and nothing else is drawn again on the way. */
function SearchedCircle({ x, y, radius }: Point & { radius: number }) {
  const shown = useSettled({ radius })
  return <circle cx={fmt(x)} cy={fmt(y)} r={fmt(shown.radius)} />
}
