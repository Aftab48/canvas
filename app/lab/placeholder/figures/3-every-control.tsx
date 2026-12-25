'use client'

import { useReducer } from 'react'
import { Choice } from '@/kit/Choice'
import { Figure } from '@/kit/Figure'
import { Slider } from '@/kit/Slider'
import { TextField } from '@/kit/TextField'

const START = { level: 40, colour: 'ink', dashed: false, solid: true, note: 'none', grade: 'HB', steps: 0 }

/**
 * Not in the placeholder essay, only at /lab/figure/placeholder/3. It holds one of every control a reader can use
 * before a figure's code arrives, for the tests that check nothing they did is lost. The kit has no plain checkbox and
 * no select, so those are written out here.
 */
export default function EveryControl() {
  const [state, change] = useReducer((old: typeof START, next: Partial<typeof START>) => ({ ...old, ...next }), START)
  return (
    <Figure
      number={3}
      title="Every control"
      caption="Each control writes its value into the line above."
      description="One of every kind of control, and a line of text with their values."
      onReset={() => change(START)}
      controls={
        <>
          <Slider label="Level" value={state.level} min={0} max={100} onChange={(level) => change({ level })} />
          <Choice
            label="Colour"
            value={state.colour}
            options={['ink', 'chalk', 'pencil'].map((colour) => ({ value: colour, text: colour }))}
            onChange={(colour) => change({ colour })}
          />
          <label>
            <input type="checkbox" checked={state.dashed} onChange={(event) => change({ dashed: event.target.checked })} />
            Dashed
          </label>
          <label>
            <input type="checkbox" checked={state.solid} onChange={(event) => change({ solid: event.target.checked })} />
            Solid
          </label>
          <TextField label="Note" value={state.note} onChange={(note) => change({ note })} />
          <label>
            Grade
            <select value={state.grade} onChange={(event) => change({ grade: event.target.value })}>
              {['H', 'HB', 'B'].map((grade) => (
                <option key={grade}>{grade}</option>
              ))}
            </select>
          </label>
          {/* Counts from what is on screen, not from the latest state, as a careless handler would. */}
          <button type="button" onClick={() => change({ steps: state.steps + 1 })}>
            Step
          </button>
        </>
      }
    >
      <output aria-live="off">{JSON.stringify(state)}</output>
    </Figure>
  )
}
