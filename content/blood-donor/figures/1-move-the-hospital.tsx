'use client'

import { useReducer } from 'react'
import { Figure } from '@/kit/Figure'
import { fmt, length, measure, thousands } from '@/kit/format'
import { pathOf } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Arrowhead } from '@/kit/Mark'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import * as blood from '@/lib/blood'
import { bloodDonorFigure1 as words } from '@/strings/en'
import { CITY, Extent, onSheet, People, Region, SHEETS, SIZES, type Part } from './map'
import { GroupPicker, Hospital, PersonMark, PlaceNames, Sieve } from './parts'

const DONORS = blood.makeDonors()
const RADIUS_KM = blood.RADIUS_BY_URGENCY.high
const RADIUS = length(RADIUS_KM * 1000)

/** The rows of the sieve. */
const SIEVE = { narrow: { top: 272, down: 18 }, wide: { top: 44, down: 56 } }

const PARTS: Record<blood.Stage, Part> = { incompatible: 'wrong', ineligible: 'out', 'too-far': 'out', matched: 'found' }

interface State {
  /** In km. */
  hospital: blood.Point
  group: blood.BloodGroup
}

type Action = { type: 'move'; to: blood.Point } | { type: 'group'; group: blood.BloodGroup } | { type: 'reset' }

const START: State = { hospital: CITY, group: 'O-' }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'move':
      return { ...state, hospital: action.to }
    case 'group':
      return { ...state, group: action.group }
    case 'reset':
      return START
  }
}

/** Where the arrow of the radius ends: level with the hospital, on the side where the value fits on the map beyond it. */
const edgeOf = ({ x, y }: blood.Point) => ({ x: x + (x > 87 ? -1 : 1) * RADIUS_KM, y })

const matchFor = ({ hospital, group }: State) =>
  blood.match({ group, hospital, radiusKm: RADIUS_KM, units: 2, urgency: 'high' }, DONORS, blood.CLOCK)

/** The longest captions: the most people who suit one group, and the group that all of them suit. */
const LONGEST = (['B+', 'AB+'] as const).map((group) => captionOf(group, matchFor({ ...START, group }).counts))

function captionOf(group: blood.BloodGroup, counts: blood.MatchResult['counts']) {
  return words.caption[blood.matchCaption(counts)](counts, words.groups[group], RADIUS)
}

export default function MoveTheHospital() {
  const [state, dispatch] = useReducer(reduce, START)
  const { hospital, group } = state
  const { outcomes, matched, counts, nearestKm } = matchFor(state)
  const nearest = matched.find((one) => one.distanceKm === nearestKm)
  const { place, km } = blood.whereabouts(hospital)
  const distance = (spoken = false) => (nearestKm === null ? words.readouts.none : measure(thousands(nearestKm), 'km', spoken))

  return (
    <Figure
      number={1}
      title={words.title}
      caption={captionOf(group, counts)}
      captionRoom={LONGEST}
      say={words.say(words.hospital.at(place, km), words.groups[group])}
      description={words.description(place, km, words.groups[group], length(RADIUS_KM * 1000, { spoken: true }), counts.inRadius, distance(true))}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <GroupPicker
          label={words.picker.patient}
          group={group}
          onChange={(next) => dispatch({ type: 'group', group: next })}
          words={words.picker}
        />
      }
      readouts={
        <>
          <Readout value={words.verdict(counts.inRadius)} />
          <Readout label={words.readouts.nearest} value={distance()} spoken={distance(true)} />
        </>
      }
      keyItems={(['found', 'out', 'wrong'] as const).map((part) => ({ mark: <PersonMark part={part} />, text: words.key[part] }))}
    >
      <Stage
        wide={{ height: 440 }}
        narrow={{ height: 340 }}
        art={({ name }) => {
          const sheet = SHEETS[name]
          const at = onSheet(sheet, hospital)
          const spokes = [edgeOf(hospital), ...(nearest ? [nearest.donor] : [])]
          return (
            <>
              <Region sheet={sheet} />
              <Extent sheet={sheet}>
                <circle cx={fmt(at.x)} cy={fmt(at.y)} r={RADIUS_KM * sheet.scale} />
              </Extent>
              <path className="line-detail" d={spokes.map((end) => pathOf([at, onSheet(sheet, end)])).join('')} />
              <People {...SIZES[name]} people={outcomes.map(({ donor, stage }) => ({ at: onSheet(sheet, donor), part: PARTS[stage] }))} />
            </>
          )
        }}
        marks={(layout) => {
          const sheet = SHEETS[layout.name]
          const at = onSheet(sheet, hospital)
          const edge = onSheet(sheet, edgeOf(hospital))
          const isRight = edge.x > at.x
          return (
            <>
              <PlaceNames layout={layout} names={words.places} />
              <Arrowhead at={edge} from={at} />
              {/* Outside the circle, where nobody is yellow, and without paper, so that it hides nobody. */}
              <Label at={edge} dx={isRight ? 6 : -6} anchor={isRight ? 'start' : 'end'} bare>
                {RADIUS}
              </Label>
              <Sieve
                layout={layout}
                {...SIEVE[layout.name]}
                rows={[
                  { label: words.sieve.donors, people: counts.donors },
                  { label: words.sieve.compatible, people: counts.compatible },
                  { label: words.sieve.eligible, people: counts.eligible },
                  { label: words.sieve.inRadius(RADIUS), people: counts.inRadius },
                ]}
              />
              <Hospital
                layout={layout}
                at={hospital}
                onMove={(to) => dispatch({ type: 'move', to })}
                nearest={nearest?.donor}
                words={words.hospital}
              />
            </>
          )
        }}
      />
    </Figure>
  )
}
