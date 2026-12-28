'use client'

import { useReducer, useState } from 'react'
import { Callout } from '@/kit/Callout'
import { Choice } from '@/kit/Choice'
import { Figure } from '@/kit/Figure'
import { fmt, list } from '@/kit/format'
import type { Layout, Point } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { Readout } from '@/kit/Readout'
import { Over, Stage } from '@/kit/Stage'
import * as blood from '@/lib/blood'
import { bloodDonorFigure2 as words } from '@/strings/en'

const GROUPS = blood.BLOOD_GROUPS
const COMPONENTS = ['red-cells', 'plasma'] as const

/**
 * Patients stand along the top and donors down the side. `edge` is where the names of the donors start. `handle`, `frame`,
 * `patients` and `donors` are heights: of the handle, of the top of the frame, and of the two lines of names over the grid.
 * `balloons` is how far right the balloon of the full rows stands, and how far down that of the full columns.
 */
const PLACES = {
  narrow: { edge: 16, left: 62, top: 82, cell: { x: 33, y: 27 }, handle: 22, frame: 42, patients: 54, donors: 73, balloons: { x: 345, y: 318 } },
  wide: { edge: 0, left: 112, top: 108, cell: { x: 60, y: 36 }, handle: 32, frame: 60, patients: 75, donors: 98, balloons: { x: 650, y: 417 } },
}
type Name = Layout['name']

const right = (name: Name) => PLACES[name].left + PLACES[name].cell.x * GROUPS.length
const foot = (name: Name) => PLACES[name].top + PLACES[name].cell.y * GROUPS.length
/** The middle of a cell. A half stands for the line between two of them. */
const middle = (name: Name, row: number, column: number): Point => {
  const { left, top, cell } = PLACES[name]
  return { x: left + (column + 0.5) * cell.x, y: top + (row + 0.5) * cell.y }
}

/** Never under 9 px on the screen, so it is a little larger on the drawing that shrinks to 620 px. */
const TICK = { narrow: 1, wide: 1.3 }
/** From the edge of a cell to the yellow in it. */
const INSET = { narrow: 4, wide: 6 }
const tick = ({ x, y }: Point, size: number) =>
  `M${fmt(x - 4.5 * size)} ${fmt(y)}l${fmt(3 * size)} ${fmt(3.5 * size)}l${fmt(6 * size)} ${fmt(-7.5 * size)}`

/** What never changes: a line after every second row and column, so that a letter's two signs read as one block. */
const LINES = [0, 2, 4, 6, 8]
const gridOf = (name: Name) => {
  const { left, top, cell } = PLACES[name]
  const lines = [
    ...LINES.map((i) => `M${left + i * cell.x} ${top}V${foot(name)}`),
    ...LINES.map((i) => `M${left} ${top + i * cell.y}H${right(name)}`),
  ]
  return <path className="line-context" d={lines.join('')} />
}
const GRID = { narrow: gridOf('narrow'), wide: gridOf('wide') }

/** Every tick of one grid, and the bracket along its full rows and the one under its full columns. */
function sheetOf(name: Name, component: blood.Component) {
  const { cell, balloons } = PLACES[name]
  const { donors, patients } = blood.suitsAll(component)
  const [row, column] = [donors, patients].map((groups) => GROUPS.indexOf(groups[0]!) + groups.length / 2 - 0.5) as [number, number]
  const [across, down] = [patients.length * cell.x - 4, donors.length * cell.y - 4]
  const rows = { x: right(name) + 8, y: middle(name, row, 0).y }
  const columns = { x: middle(name, 0, column).x, y: foot(name) + 8 }
  const suits = GROUPS.flatMap((donor, i) =>
    GROUPS.flatMap((patient, j) => (blood.compatible(donor, patient, component) ? [tick(middle(name, i, j), TICK[name])] : [])),
  )
  return {
    art: (
      <path
        className="line-detail"
        d={`${suits.join('')}M${rows.x - 4} ${rows.y - down / 2}h4v${down}h-4M${columns.x - across / 2} ${columns.y - 4}v4h${across}v-4`}
      />
    ),
    callouts: [
      { at: { x: balloons.x, y: rows.y }, to: rows },
      { at: { x: name === 'wide' ? balloons.x : columns.x, y: balloons.y }, to: columns },
    ],
  }
}
const sheetsOf = (name: Name) => ({ 'red-cells': sheetOf(name, 'red-cells'), plasma: sheetOf(name, 'plasma') })
const SHEETS = { narrow: sheetsOf('narrow'), wide: sheetsOf('wide') }

const stopsOf = (name: Name) => GROUPS.map((_, i) => ({ x: middle(name, 0, i).x, y: PLACES[name].handle }))
const STOPS = { narrow: stopsOf('narrow'), wide: stopsOf('wide') }

/**
 * In `marks`: the handle of the frame, and the stem between them. The frame steps from column to column while the handle
 * follows the finger, so the stem goes along with the handle. It always comes down on the frame, which is a column wide.
 */
function Grip({ name, patient, onMove }: { name: Name; patient: blood.BloodGroup; onMove: (patient: blood.BloodGroup) => void }) {
  const at = STOPS[name][GROUPS.indexOf(patient)]!
  const [loose, setLoose] = useState<Point | null>(null)
  const { x, y } = useSettled({ ...(loose ?? at) })
  return (
    <>
      <Over>
        <path d={`M${fmt(x)} ${fmt(y)}V${PLACES[name].frame}`} />
      </Over>
      <Handle
        name={words.handle}
        value={words.groups[patient]}
        at={at}
        move={{ kind: 'stops', stops: STOPS[name] }}
        onMove={(_, how) => {
          setLoose(how.phase === 'end' ? null : how.loose)
          onMove(GROUPS[how.stop]!)
        }}
      />
    </>
  )
}

interface State {
  patient: blood.BloodGroup
  component: blood.Component
  /** Whether the reader has changed anything since the start. The ticks in the frame are yellow then. */
  fresh: boolean
}

type Action = { type: 'patient'; patient: blood.BloodGroup } | { type: 'component'; component: blood.Component } | { type: 'reset' }

const START: State = { patient: 'O-', component: 'red-cells', fresh: false }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'patient':
      return action.patient === state.patient ? state : { ...state, patient: action.patient, fresh: true }
    case 'component':
      return { ...state, component: action.component, fresh: true }
    case 'reset':
      return START
  }
}

/** Each name stays on one line, or a line of the caption could end in a lone "A". */
const names = (groups: readonly blood.BloodGroup[]) => list(groups.map((group) => words.groups[group].replace(' ', '\u00a0')))
const letters = (groups: readonly blood.BloodGroup[]) => list([...new Set(groups.map((group) => blood.splitGroup(group)[0]))])

function captionOf({ patient, component }: Pick<State, 'patient' | 'component'>) {
  const donors = blood.donorsFor(patient, component)
  const say = component === 'plasma' ? letters : names
  return words.caption[blood.givingCaption(patient, component)](say([patient]), say(donors))
}

export default function WhoCanGiveToWhom() {
  const [state, dispatch] = useReducer(reduce, START)
  const { patient, component, fresh } = state
  const donors = blood.donorsFor(patient, component)
  const all = blood.suitsAll(component)
  const column = GROUPS.indexOf(patient)

  return (
    <Figure
      number={2}
      title={words.title}
      caption={captionOf(state)}
      captionRoom={[captionOf(START), captionOf({ patient: 'O-', component: 'plasma' })]}
      say={words.say(words.groups[patient], words.given.options[component])}
      description={words.description(component, names(all.donors), names(all.patients), words.groups[patient], names(donors), donors.length)}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <Choice
          label={words.given.label}
          options={COMPONENTS.map((value) => ({ value, text: words.given.options[value] }))}
          value={component}
          onChange={(value) => dispatch({ type: 'component', component: value })}
        />
      }
      readouts={<Readout value={words.verdict(donors.length)} />}
      keyItems={[
        ...words.key[component].map((text, i) => ({
          mark: i + 1,
          text,
          when: 'narrow' as const,
          room: { mark: i + 1, text: words.key.plasma[i] },
        })),
        {
          mark: (
            <Mark width={18} height={10}>
              <path className="line-detail" d={tick({ x: 0, y: 0 }, 1)} />
            </Mark>
          ),
          text: words.key.tick,
        },
      ]}
    >
      <Stage
        wide={{ height: 440 }}
        narrow={{ height: 332 }}
        print={component}
        onTap={({ x, y }, { name }) => {
          const { left, frame, cell } = PLACES[name]
          const group = GROUPS[Math.floor((x - left) / cell.x)]
          if (group && y > frame && y < foot(name)) dispatch({ type: 'patient', patient: group })
        }}
        art={({ name }) => {
          const { cell, frame } = PLACES[name]
          const { x } = middle(name, 0, column)
          const ticked = donors.map((donor) => middle(name, GROUPS.indexOf(donor), column))
          const [width, height] = [cell.x - 2 * INSET[name], cell.y - 2 * INSET[name]]
          return (
            <>
              {GRID[name]}
              {SHEETS[name][component].art}
              {fresh && (
                <>
                  <path
                    className="live"
                    d={ticked.map((at) => `M${at.x - width / 2} ${at.y - height / 2}h${width}v${height}h${-width}z`).join('')}
                  />
                  <path className="on-signal" d={ticked.map((at) => tick(at, TICK[name])).join('')} />
                </>
              )}
              <path d={`M${x - cell.x / 2} ${frame}h${cell.x}V${foot(name)}h${-cell.x}z`} />
            </>
          )
        }}
        marks={({ name }) => {
          const { edge, patients, donors: head } = PLACES[name]
          return (
            <>
              <Label at={{ x: edge, y: patients }} anchor="start" soft>
                {words.axes.patient}
              </Label>
              <Label at={{ x: edge, y: head }} anchor="start" soft>
                {words.axes.donor}
              </Label>
              {GROUPS.map((group, i) => (
                <Label key={group} at={{ x: middle(name, 0, i).x, y: patients }}>
                  {words.short(group)}
                </Label>
              ))}
              {GROUPS.map((group, i) => (
                <Label key={group} at={{ x: edge, y: middle(name, i, 0).y }} anchor="start">
                  {name === 'wide' ? words.groups[group] : words.short(group)}
                </Label>
              ))}
              {SHEETS[name][component].callouts.map(({ at, to }, i) => (
                <Callout key={i} n={i + 1} at={at} to={name === 'wide' ? to : undefined} name={words.names[component][i]} wrap={214} />
              ))}
              <Grip name={name} patient={patient} onMove={(next) => dispatch({ type: 'patient', patient: next })} />
            </>
          )
        }}
      />
    </Figure>
  )
}
