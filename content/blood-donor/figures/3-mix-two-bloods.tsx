'use client'

import { useReducer } from 'react'
import { Figure } from '@/kit/Figure'
import { list } from '@/kit/format'
import { pathOf } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Arrowhead, Cross } from '@/kit/Mark'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import * as blood from '@/lib/blood'
import { bloodDonorFigure3 as words } from '@/strings/en'
import { Antibody, AntibodyMark, Attack, Cell, MarkerMark } from './cells'
import { GroupPicker } from './parts'

/**
 * The donor stands at the left, the patient at the right, and the vessel under both. `pours` are the ways into it, `free`
 * the places of the antibodies that have nothing to lock on to.
 */
const PLACES = {
  narrow: {
    height: 340,
    size: { radius: 26, scale: 1 },
    donor: { name: { x: 16, y: 14 }, cell: { x: 62, y: 84 }, bare: { x: 62, y: 122 } },
    patient: { name: { x: 180, y: 14 }, cell: { x: 226, y: 84 }, bare: { x: 226, y: 122 } },
    plasma: { heading: { x: 312, y: 48 }, middle: { x: 312, y: 84 }, apart: 28 },
    pours: [
      [{ x: 62, y: 134 }, { x: 62, y: 160 }],
      [{ x: 312, y: 110 }, { x: 312, y: 160 }],
    ],
    vessel: 'M16 150V316a14 14 0 0 0 14 14H330a14 14 0 0 0 14 -14V150',
    liquid: 'M16 162H344',
    mixture: { x: 180, y: 316 },
    cells: [{ x: 96, y: 238 }, { x: 264, y: 238 }],
    free: [
      { x: 180, y: 194, turn: -18 },
      { x: 180, y: 280, turn: 24 },
      { x: 36, y: 292, turn: -30 },
      { x: 326, y: 188, turn: 14 },
    ],
  },
  wide: {
    height: 432,
    size: { radius: 38, scale: 1.3 },
    donor: { name: { x: 170, y: 20 }, cell: { x: 170, y: 100 }, bare: { x: 170, y: 156 } },
    patient: { name: { x: 440, y: 20 }, cell: { x: 440, y: 100 }, bare: { x: 440, y: 156 } },
    plasma: { heading: { x: 710, y: 48 }, middle: { x: 710, y: 100 }, apart: 55 },
    pours: [
      [{ x: 170, y: 174 }, { x: 170, y: 204 }],
      [{ x: 710, y: 134 }, { x: 710, y: 204 }],
    ],
    vessel: 'M16 196V404a14 14 0 0 0 14 14H850a14 14 0 0 0 14 -14V196',
    liquid: 'M16 208H864',
    mixture: { x: 440, y: 400 },
    cells: [{ x: 170, y: 300 }, { x: 440, y: 300 }, { x: 710, y: 300 }],
    free: [
      { x: 58, y: 348, turn: -30 },
      { x: 305, y: 260, turn: 24 },
      { x: 575, y: 334, turn: -18 },
      { x: 822, y: 256, turn: 14 },
    ],
  },
} as const

type Person = 'donor' | 'patient'
const PEOPLE = ['donor', 'patient'] as const satisfies readonly Person[]

interface State extends Record<Person, blood.BloodGroup> {
  /** Whose group the last action changed. */
  last: Person | null
  picks: number
}

type Action = { type: 'pick'; who: Person; group: blood.BloodGroup } | { type: 'reset' }

const START: State = { donor: 'A+', patient: 'O+', last: null, picks: 0 }

const reduce = (state: State, action: Action): State =>
  action.type === 'reset' ? START : { ...state, [action.who]: action.group, last: action.who, picks: state.picks + 1 }

const TONES = { clear: 'pass', attacked: 'fault', sensitises: undefined } as const

const { caption } = words
const captionOf = (mixture: blood.Reaction) =>
  caption[blood.mixtureCaption(mixture)](list(mixture.attacked), mixture.attacked.length > 1)

export default function MixTwoBloods() {
  const [state, dispatch] = useReducer(reduce, START)
  const { donor, patient, last, picks } = state
  const mixture = blood.reaction(donor, patient)
  const { outcome, donorMarkers, patientMarkers, patientAntibodies, attacked, dIsNew } = mixture
  const own = { donor: donorMarkers, patient: patientMarkers }
  const free = blood.freeAntibodies(mixture)
  const inPlasma: blood.Marker[] = dIsNew ? [...patientAntibodies, 'D'] : patientAntibodies
  // How many places from the middle. An antibody that isn't there yet stands beside the way into the vessel, never on it.
  const across = (i: number) => (dIsNew && inPlasma.length === 1 ? 0.5 : i - (inPlasma.length - 1) / 2)

  return (
    <Figure
      number={3}
      title={words.title}
      caption={captionOf(mixture)}
      captionRoom={[caption['d-is-new'](), caption['no-antibodies']()]}
      say={words.say(words.groups[donor], words.groups[patient])}
      description={words.description(
        words.groups[donor],
        words.groups[patient],
        { carried: list(donorMarkers), own: list(patientMarkers), antibodies: list(patientAntibodies), attacked: list(attacked) },
        dIsNew,
      )}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <div className="control-columns">
          {PEOPLE.map((who) => (
            <GroupPicker
              key={who}
              label={words.pickers[who].label}
              group={state[who]}
              onChange={(group) => dispatch({ type: 'pick', who, group })}
              words={words.pickers[who]}
            />
          ))}
        </div>
      }
      readouts={<Readout value={words.verdict[outcome]} tone={TONES[outcome]} room={words.verdict.sensitises} />}
      keyItems={[
        ...(['A', 'B', 'D'] as const).map((marker) => ({ mark: <MarkerMark marker={marker} />, text: words.key[marker] })),
        { mark: <AntibodyMark />, text: words.key.antibody },
        { mark: <AntibodyMark later />, text: words.key.later, gone: !dIsNew },
      ]}
      note={words.note}
    >
      <Stage
        wide={{ height: PLACES.wide.height }}
        narrow={{ height: PLACES.narrow.height }}
        art={({ name }) => {
          const places = PLACES[name]
          const { size, cells } = places
          const { middle, apart } = places.plasma
          return (
            <>
              <path d={places.vessel} />
              <path className="line-detail" d={places.liquid} />
              <path className="line-route" d={places.pours.map(pathOf).join('')} />
              {PEOPLE.map((who) => (
                <Cell key={who} at={places[who].cell} size={size} group={state[who]} />
              ))}
              {inPlasma.map((marker, i) => (
                <Antibody
                  key={marker}
                  marker={marker}
                  at={{ x: middle.x + across(i) * apart, y: middle.y }}
                  scale={size.scale}
                  later={marker === 'D'}
                />
              ))}
              {cells.map((at) => (
                <Cell key={at.x} at={at} size={size} group={donor} />
              ))}
              <Attack cells={cells} size={size} markers={donorMarkers} attacked={attacked} picks={picks} />
              {free.length > 0 &&
                places.free.map(({ turn, ...at }, i) => (
                  <Antibody key={i} marker={free[i % free.length]!} at={at} turn={turn} scale={size.scale} />
                ))}
            </>
          )
        }}
        marks={({ name }) => {
          const places = PLACES[name]
          return (
            <>
              {PEOPLE.map((who) => (
                <Label key={who} at={places[who].name} anchor={name === 'narrow' ? 'start' : 'middle'} strong live={who === last}>
                  {words.names[who](words.groups[state[who]])}
                </Label>
              ))}
              {PEOPLE.map(
                (who) =>
                  own[who].length === 0 && (
                    <Label key={who} at={places[who].bare} soft>
                      {words.names.bare}
                    </Label>
                  ),
              )}
              <Label at={inPlasma.length ? places.plasma.heading : places.plasma.middle} soft>
                {patientAntibodies.length ? words.names.antibodies[name] : words.names.noAntibodies}
              </Label>
              {places.pours.map(([from, to]) => (
                <Arrowhead key={from.x} at={to} from={from} />
              ))}
              <Label at={places.mixture}>{words.names.mixture}</Label>
              {attacked.length > 0 && places.cells.map((at) => <Cross key={at.x} at={at} />)}
            </>
          )
        }}
      />
    </Figure>
  )
}
