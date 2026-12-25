'use client'

import { useReducer } from 'react'
import { Figure } from '@/kit/Figure'
import { fmt, percent } from '@/kit/format'
import { Handle } from '@/kit/Handle'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'

/** A figure outside an essay: no number, no title line, its own words on Reset, and a wide drawing of 620 units. */

const START = 0.5

export default function ABareFigure() {
  const [share, move] = useReducer((_: number, next: number) => next, START)
  return (
    <Figure
      bare
      number={7}
      id="bare"
      title="A thermometer you can pull up and down"
      caption={share > 0.8 ? 'That is too hot for a room.' : 'Pull the mercury up.'}
      description="A thermometer lying at half its height."
      onReset={() => move(START)}
      resetLabel="Let it cool"
      readouts={<Readout label="Height" value={percent(share)} />}
    >
      <Stage
        wide={{ height: 300, width: 620 }}
        narrow={{ height: 300 }}
        art={({ width }) => (
          <>
            <path d={`M${width / 2 - 14} 236V40A14 14 0 0 1 ${width / 2 + 14} 40V236A24 24 0 1 1 ${width / 2 - 14} 236Z`} />
            <circle className="line-detail" cx={width / 2} cy={256} r={14} />
            <path className="line-detail" d={`M${width / 2} 242V${fmt(230 - share * 180)}`} />
          </>
        )}
        marks={({ width }) => (
          <Handle
            name="Mercury"
            value={percent(share)}
            at={{ x: width / 2, y: fmt(230 - share * 180) }}
            move={{ kind: 'line', axis: 'y', step: 1.8, from: 230, to: 50 }}
            onMove={({ y }) => move((230 - y) / 180)}
          />
        )}
      />
    </Figure>
  )
}
