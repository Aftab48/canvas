'use client'

import { useReducer } from 'react'
import { Figure } from '@/kit/Figure'
import { fmt, percent } from '@/kit/format'
import { Handle } from '@/kit/Handle'
import { Mark } from '@/kit/Mark'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'

/**
 * A figure outside an essay: no number, no title line, its own words on Reset, and a wide drawing of 620 units. Its second
 * handle hangs beside the point it marks, and has a key of its own.
 */

const START = { height: 0.5, mark: 0.8 }

export default function ABareFigure() {
  const [{ height: share, mark }, set] = useReducer(
    (old: typeof START, next: Partial<typeof START>) => ({ ...old, ...next }),
    START,
  )
  const isHot = share > mark
  return (
    <Figure
      bare
      number={7}
      id="bare"
      title="A thermometer you can pull up and down"
      caption={isHot ? 'The mercury has passed the mark.' : 'Pull the mercury up to the mark.'}
      description="A thermometer standing at half its height, with a mark beside it at 80 per cent."
      onReset={() => set(START)}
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
          <>
            <Handle
              name="Mercury"
              value={percent(share)}
              at={{ x: width / 2, y: fmt(230 - share * 180) }}
              move={{ kind: 'line', axis: 'y', step: 1.8, from: 230, to: 50 }}
              onMove={({ y }) => set({ height: (230 - y) / 180 })}
            />
            <Handle
              name="Mark"
              value={percent(mark)}
              at={{ x: width / 2 + 14, y: fmt(230 - mark * 180) }}
              move={{ kind: 'line', axis: 'y', step: 1.8, from: 230, to: 50 }}
              look={{ width: 24, height: 24, dx: 36 }}
              touch={{ width: 60, height: 44, dx: 30 }}
              // M brings the mark to the mercury.
              onKey={(event) => (event.key === 'm' ? { x: width / 2 + 14, y: fmt(230 - share * 180) } : undefined)}
              onMove={({ y }) => set({ mark: (230 - y) / 180 })}
            >
              <Mark width={96} height={24}>
                <path className="line-detail" d="M0 0H24" />
                <circle className="live" cx={36} r={11.25} />
              </Mark>
            </Handle>
          </>
        )}
      />
    </Figure>
  )
}
