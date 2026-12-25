'use client'

import { useReducer } from 'react'
import { Figure } from '@/kit/Figure'
import { percent } from '@/kit/format'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { qrCodeFigure0 as words } from '@/strings/en'
import { codeAt, examine } from './address'
import { Coin, ScratchedSticker } from './scratch'
import { reduce, START } from './scratch-state'

const PLATES = {
  narrow: { x: 22, y: 16, side: 315 },
  wide: { x: 130, y: 20, side: 360 },
}

/** The opening of the contents page: figure 1 of this essay without its frame, its level and its repair strips. */
export default function Opening() {
  const [state, dispatch] = useReducer(reduce, START)
  const findings = examine(codeAt(state.level), state.hit)
  const scans = findings.verdict === 'scans'
  const answer = scans ? words.readouts.yes : words.readouts.no
  const damage = percent(state.hit.size, codeAt(state.level).size ** 2)
  return (
    <Figure
      bare
      number={0}
      id="opening"
      title={words.name}
      caption={scans ? words.line.scans : words.line.dead}
      say={words.say(answer, damage)}
      sayCaption
      description={words.description(scans)}
      onReset={() => dispatch({ type: 'reset' })}
      resetLabel={words.reset}
      readouts={
        <>
          <Readout label={words.readouts.scans} value={answer} tone={scans ? 'pass' : 'fault'} />
          <Readout label={words.readouts.damage} value={damage} />
        </>
      }
    >
      <Stage
        wide={{ height: 400, width: 620 }}
        narrow={{ height: 347 }}
        art={({ name }) => <ScratchedSticker plate={PLATES[name]} state={state} findings={findings} />}
        marks={(layout) => (
          <Coin layout={layout} plate={PLATES[layout.name]} state={state} dispatch={dispatch} words={words.coin} />
        )}
      />
    </Figure>
  )
}
