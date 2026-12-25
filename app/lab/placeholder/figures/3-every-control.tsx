'use client'

import { useReducer } from 'react'

const START = { level: 40, colour: 'ink', dashed: false, solid: true, note: 'none', grade: 'HB', steps: 0 }

/**
 * Not in the placeholder essay, only at /lab/figure/placeholder/3. It holds one of every control a reader can use
 * before a figure's code arrives, for the tests that check nothing they did is lost.
 */
export default function EveryControl() {
  const [state, change] = useReducer((old: typeof START, next: Partial<typeof START>) => ({ ...old, ...next }), START)
  return (
    <figure className="figure" id="figure-3">
      <div className="figure-controls needs-js">
        <label>
          Level
          <input
            type="range"
            min={0}
            max={100}
            value={state.level}
            onChange={(event) => change({ level: Number(event.target.value) })}
          />
        </label>
        {['ink', 'chalk', 'pencil'].map((colour) => (
          <label key={colour}>
            <input
              type="radio"
              name="colour"
              checked={state.colour === colour}
              onChange={() => change({ colour })}
            />
            {colour}
          </label>
        ))}
        <label>
          <input type="checkbox" checked={state.dashed} onChange={(event) => change({ dashed: event.target.checked })} />
          Dashed
        </label>
        <label>
          <input type="checkbox" checked={state.solid} onChange={(event) => change({ solid: event.target.checked })} />
          Solid
        </label>
        <label>
          Note
          <input type="text" value={state.note} onChange={(event) => change({ note: event.target.value })} />
        </label>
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
        <button type="button" onClick={() => change(START)}>
          Reset
        </button>
      </div>
      <output>{JSON.stringify(state)}</output>
    </figure>
  )
}
