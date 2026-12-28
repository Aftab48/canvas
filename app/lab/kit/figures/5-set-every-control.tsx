'use client'

import { useReducer } from 'react'
import { Balloon } from '@/kit/Balloon'
import { Callout } from '@/kit/Callout'
import { Choice } from '@/kit/Choice'
import { Figure } from '@/kit/Figure'
import { clock, duration, fmt } from '@/kit/format'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import { breakStrokes } from '@/kit/objects/breakStrokes'
import { Readout } from '@/kit/Readout'
import { Slider } from '@/kit/Slider'
import { Stage } from '@/kit/Stage'
import { Switch } from '@/kit/Switch'
import { TextField } from '@/kit/TextField'

/** Every control under the stage, in every state, and every kind of readout. The drawing is a kettle on a ring. */

interface State {
  minutes: number
  start: number
  heat: 'low' | 'medium' | 'high'
  cups: '1' | '2' | '3' | '4' | '5'
  lid: 'on' | 'off' | null
  whistle: boolean
  full: boolean
  label: string
  pressed: number
  /** The whistle is yellow only when the last thing the reader did was put it on. */
  fresh: boolean
}

const START: State = { minutes: 4, start: 540, heat: 'medium', cups: '2', lid: null, whistle: true, full: false, label: 'Tea', pressed: 0, fresh: false }

const NEEDED = { low: 9, medium: 5, high: 3 }

/** The longest line that can stand under the field, so its room is kept. */
const NO_NAME = 'The cup needs a name, or somebody else will pick it up and drink from it'

export default function SetEveryControl() {
  const [state, change] = useReducer(
    (old: State, next: Partial<State> | 'reset') => (next === 'reset' ? START : { ...old, fresh: false, ...next }),
    START,
  )
  const { minutes, start, heat, cups, lid, whistle, full, label, pressed, fresh } = state
  const needed = NEEDED[heat] + (full ? 2 : 0)
  const boils = minutes >= needed
  const level = full ? 60 : 24
  /** The kettle narrows by 16 units from its foot to its lid, 100 above it. */
  const slope = fmt((level * 16) / 100)
  const error = label.trim() === '' ? NO_NAME : undefined

  return (
    <Figure
      number={5}
      title="Set every control"
      caption={boils ? 'The kettle has had long enough on the ring.' : `At this heat the kettle needs ${needed} minutes.`}
      captionRoom={['The kettle has had long enough on the ring.']}
      description="A kettle on a ring. It has stood there for 4 minutes at medium heat and has not boiled yet."
      onReset={() => change('reset')}
      say={error ? 'The cup has no name.' : undefined}
      controls={
        <div className="control-columns">
          <Slider
            label="Time on the ring"
            value={minutes}
            min={0}
            max={12}
            onChange={(value) => change({ minutes: value })}
            format={(value) => duration(value * 60_000)}
            spoken={(value) => duration(value * 60_000, { spoken: true })}
          />
          <Slider
            label="Put on at"
            value={start}
            min={480}
            max={720}
            step={1}
            ticks={4}
            snap={[600]}
            onChange={(value) => change({ start: value })}
            format={clock}
          />
          <div className="control-pair">
            <Choice
              label="Heat"
              spoken="Heat under the kettle"
              value={heat}
              onChange={(value) => change({ heat: value })}
              options={[
                { value: 'low', text: 'Low' },
                { value: 'medium', text: 'Medium' },
                { value: 'high', text: 'High' },
              ]}
            />
            <Choice
              label={lid === null ? 'Lid' : `Lid ${lid}`}
              name="lid"
              value={lid}
              onChange={(value) => change({ lid: value })}
              help={lid === 'off' ? 'Heat goes up with the steam' : ''}
              room="Heat goes up with the steam"
              options={[
                { value: 'on', text: '+', label: 'Lid on' },
                { value: 'off', text: '−', label: 'Lid off' },
              ]}
            />
          </div>
          <Choice
            label="Cups"
            value={cups}
            onChange={(value) => change({ cups: value })}
            options={[
              { value: '1', text: 'One' },
              { value: '2', text: 'Two' },
              { value: '3', text: 'Three', disabled: true },
              { value: '4', text: 'A full pot' },
              { value: '5', text: 'Five' },
            ]}
          />
          <TextField
            label="Name on the cup"
            value={label}
            maxLength={12}
            hint="Up to 12 letters"
            error={error}
            room={NO_NAME}
            onChange={(text) => change({ label: text.replace(/[^a-z ]/gi, '') })}
          />
          <div className="switches">
            <Switch label={<><Balloon n={1} /> Whistle on the spout</>} on={whistle} onChange={(on) => change({ whistle: on, fresh: on })} />
            <Switch label="Filled to the top" on={full} onChange={(on) => change({ full: on })} />
          </div>
          <div className="buttons">
            <button type="button" onClick={() => change({ pressed: pressed + 1 })}>
              Lift the kettle
            </button>
            <button type="button" disabled>
              Pour
            </button>
          </div>
        </div>
      }
      readouts={
        <>
          <Readout value={boils ? 'Boiling' : 'Not boiling yet'} tone={boils ? 'pass' : undefined} />
          <Readout label="Ready at" value={clock(start + needed)} />
          <Readout label="Time needed" value={duration(needed * 60_000)} spoken={duration(needed * 60_000, { spoken: true })} />
          <Readout label="Whistle" value={whistle ? 'yes' : 'no'} tone={whistle ? 'pass' : 'fault'} />
          <Readout label="Lifted" value={pressed} unit="times" />
          <Readout
            label="Cup"
            value={label || 'none'}
            mark={
              <Mark width={12} height={12}>
                <path d={breakStrokes} />
              </Mark>
            }
          />
        </>
      }
      keyItems={[{ mark: 1, text: 'The whistle', gone: !whistle }]}
    >
      <Stage
        wide={{ height: 260 }}
        narrow={{ height: 300 }}
        art={({ width, height }) => (
          <g transform={`translate(${width / 2} ${height / 2 + 20})`}>
            <path className="line-context" d="M-120 72H120" />
            <path className="solid" d="M62 0L104 -28L112 -20L68 40" />
            <path className="solid" d="M-60 -40H60L76 60H-76Z" />
            <path className="line-detail" d={`M${-76 + slope} ${60 - level}H${76 - slope}`} />
            <path d="M-40 -40C-40 -84 40 -84 40 -40" />
            {boils && <path className="line-detail" d="M116 -40Q108 -48 116 -56T116 -72M126 -40Q118 -48 126 -56T126 -72" />}
            {whistle && <path className={fresh ? 'live' : 'solid'} d="M100 -31L108 -37L118 -23L110 -17Z" />}
          </g>
        )}
        marks={({ width, height }) => (
          <>
            <Label at={{ x: width / 2, y: height / 2 + 30 }} bare>
              {label || 'No name'}
            </Label>
            {whistle && <Callout n={1} at={{ x: width / 2 + 149, y: height / 2 + 32 }} to={{ x: width / 2 + 117, y: height / 2 }} />}
          </>
        )}
      />
    </Figure>
  )
}
