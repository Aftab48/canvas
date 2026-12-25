'use client'

import { useReducer } from 'react'
import { Choice } from '@/kit/Choice'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { fmt, thousands } from '@/kit/format'
import { Label } from '@/kit/Label'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { LEVELS, versionInfo } from '@/lib/qr'
import { qrCodeFigure1 as words } from '@/strings/en'
import { codeAt, examine, type Findings } from './address'
import { RepairBoxes, RepairMarks } from './print'
import { Coin, ScratchedSticker } from './scratch'
import { reduce, START, type State } from './scratch-state'

/** `ruler` is the height of the dimension line over the code, `strips` the middle of the first repair strip. */
const PLACES = {
  narrow: { plate: { x: 22, y: 32, side: 315 }, ruler: 18, strips: 370 },
  wide: { plate: { x: 24, y: 36, side: 360 }, ruler: 20, strips: 164 },
}

/** Every square of the largest code, for the room its readout keeps. */
const MOST_SQUARES = thousands(codeAt('H').size ** 2)

function captionOf({ level, last }: State, { verdict, report }: Findings) {
  const { version, size } = codeAt(level)
  const { changed, limit } = report.worst
  if (last === 'level') return words.caption.level(level, size, verdict === 'scans')
  switch (verdict) {
    case 'not-found':
      return words.caption.notFound
    case 'format-unreadable':
      return words.caption.format
    case 'beyond-repair':
      return words.caption.beyond(report.blocks.length, changed.length, limit)
    case 'wrong-message':
      return words.caption.wrong
    case 'scans':
      return changed.length === limit
        ? words.caption.lastRepair
        : words.caption.scans(report.bytesChanged, versionInfo(version, level).totalBytes)
  }
}

export default function ScratchTheCode() {
  const [state, dispatch] = useReducer(reduce, START)
  const { level, hit, before } = state
  const { size } = codeAt(level)
  const findings = examine(codeAt(level), hit)
  const { verdict, report } = findings
  const { blocks, worst } = report

  return (
    <Figure
      number={1}
      title={words.title}
      caption={captionOf(state, findings)}
      captionRoom={[words.caption.notFound, words.caption.format]}
      sayCaption
      description={words.description(size, worst.limit, blocks.map(({ changed }) => changed.length), words.verdict[verdict])}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <Choice
          label={words.levels.label}
          options={LEVELS.map((value) => ({ value, text: words.levels[value] }))}
          value={level}
          onChange={(value) => dispatch({ type: 'level', level: value })}
        />
      }
      readouts={
        <>
          <Readout value={words.verdict[verdict]} tone={verdict === 'scans' ? 'pass' : 'fault'} />
          <Readout
            label={words.readouts.squares}
            value={words.readouts.of(thousands(hit.size), thousands(size ** 2))}
            room={words.readouts.of(MOST_SQUARES, MOST_SQUARES)}
          />
          <Readout
            label={words.readouts.repairs}
            value={words.readouts.of(thousands(worst.changed.length), thousands(worst.limit))}
            room={words.readouts.of('99', '99')}
          />
        </>
      }
      keyItems={[{ mark: blocks.length > 1 ? [1, blocks.length] : 1, text: words.key(blocks.length) }]}
    >
      <Stage
        wide={{ height: 420 }}
        narrow={{ height: 412 }}
        art={(layout) => {
          const { plate, ruler, strips } = PLACES[layout.name]
          const margin = (4 * plate.side) / (size + 8)
          const rise = `V${ruler - 6}`
          return (
            <>
              <path className="line-detail" d={`M${fmt(plate.x + margin)} ${plate.y}${rise}M${fmt(plate.x + plate.side - margin)} ${plate.y}${rise}`} />
              <ScratchedSticker plate={plate} state={state} findings={findings} />
              <RepairBoxes layout={layout} top={strips} blocks={blocks} before={before} />
            </>
          )
        }}
        marks={(layout) => {
          const { plate, ruler, strips } = PLACES[layout.name]
          const margin = (4 * plate.side) / (size + 8)
          return (
            <>
              <Dimension from={{ x: plate.x + margin, y: ruler }} to={{ x: plate.x + plate.side - margin, y: ruler }}>
                {words.width(size)}
              </Dimension>
              {layout.name === 'wide' && (
                // Its left end is the edge of the balloons under it, which keep their 18 px when the drawing shrinks.
                <Label at={{ x: 481, y: 124 }} dx={-9} anchor="start">
                  {words.strips}
                </Label>
              )}
              <RepairMarks layout={layout} top={strips} blocks={blocks} />
              <Coin layout={layout} plate={plate} state={state} dispatch={dispatch} words={words.coin} />
            </>
          )
        }}
      />
    </Figure>
  )
}
