'use client'

import { useReducer } from 'react'
import { Choice } from '@/kit/Choice'
import { Figure } from '@/kit/Figure'
import { fmt } from '@/kit/format'
import { dotsPath, type Layout } from '@/kit/geometry'
import { figureId } from '@/kit/ids'
import { Label } from '@/kit/Label'
import { Tick } from '@/kit/Mark'
import { darkPath, Sticker } from '@/kit/objects/Sticker'
import { Readout } from '@/kit/Readout'
import { Spot, Stage } from '@/kit/Stage'
import { vars } from '@/kit/style'
import { applyMask, compareMasks, maskCaption, maskVerdict, penaltyMarks, type MarkedRule, type Mask, type PenaltyMark, type Role } from '@/lib/qr'
import { qrCodeFigure6 as words } from '@/strings/en'
import { ADDRESS, codeAt } from './address'

/** `tiles` has the left edge of each column and the top of each row, `inset` the paper left round a pattern. */
const PLACES = {
  narrow: { plate: { x: 10, y: 49, side: 222 }, heading: 10, tiles: { x: [246, 302], y: [22, 98, 174, 250], side: 48, inset: 3 } },
  wide: { plate: { x: 24, y: 25, side: 370 }, heading: 60, tiles: { x: [448, 554, 660, 766], y: [84, 244], side: 92, inset: 4 } },
}

const CODE = codeAt('M')
const EIGHT = compareMasks(CODE)
const BEST = EIGHT[CODE.mask]!
const RULES = ['none', 'runs', 'patches', 'lookalikes'] as const satisfies readonly MarkedRule[]

/** Squares along one side of a tile. */
const TILE = 12
const PATTERNS = EIGHT.map(({ mask }) => darkPath(applyMask(new Uint8Array(TILE ** 2), mask, Array<Role>(TILE ** 2).fill('message')), TILE))

interface State {
  mask: Mask
  rule: MarkedRule
  last: 'none' | 'mask' | 'rule'
}

type Action = { type: 'mask'; mask: Mask } | { type: 'rule'; rule: MarkedRule } | { type: 'reset' }

const START: State = { mask: CODE.mask, rule: 'none', last: 'none' }

function reduce(state: State, action: Action): State {
  if (action.type === 'reset') return START
  return action.type === 'mask' ? { ...state, mask: action.mask, last: 'mask' } : { ...state, rule: action.rule, last: 'rule' }
}

function captionOf({ mask, rule, last }: State, marks: number) {
  const { penalty } = EIGHT[mask]!
  const key = maskCaption(mask, CODE.mask, rule, marks, last === 'rule')
  switch (key) {
    case 'chosen':
      return words.caption.chosen(mask)
    case 'other':
      return words.caption.other(mask, penalty.total, penalty.total - BEST.penalty.total, BEST.mask)
    case 'noLookalikes':
      return words.caption.noLookalikes
    default:
      return words.caption[key](marks, penalty[key])
  }
}

const tilePlace = ({ name }: Layout, mask: Mask) => {
  const { x, y } = PLACES[name].tiles
  return { x: x[mask % x.length]!, y: y[Math.floor(mask / x.length)]! }
}

/** What marks a thing that a rule objects to, in squares: a bar down the middle of a run, a dot on a patch, a frame round a stripe. */
function markPath({ rule, squares }: PenaltyMark) {
  const [first, second] = squares as [number, number]
  const x = first % CODE.size
  const y = Math.floor(first / CODE.size)
  if (rule === 'patches') return dotsPath([{ x: x + 1, y: y + 1 }])
  const [along, across] = second === first + 1 ? ['h', 'v'] : ['v', 'h']
  const { length } = squares
  return rule === 'runs'
    ? `M${x + 0.5} ${y + 0.5}${along}${length - 1}`
    : `M${x - 0.5} ${y - 0.5}${along}${length + 1}${across}2${along}${-length - 1}z`
}

export default function PickAMask() {
  const [state, dispatch] = useReducer(reduce, START)
  const { mask, rule, last } = state
  const { modules, penalty } = EIGHT[mask]!
  const marks = penaltyMarks(modules).filter((mark) => mark.rule === rule)
  const markLines = marks.map(markPath).join('')
  const dots = rule === 'patches' ? 'dots ' : ''
  const verdict = maskVerdict(modules, ADDRESS)

  return (
    <Figure
      number={6}
      title={words.title}
      caption={captionOf(state, marks.length)}
      captionRoom={[words.caption.lookalikes(5, 200), words.caption.chosen(BEST.mask)]}
      sayCaption
      description={words.description(CODE.size, mask, penalty.total, mask === BEST.mask)}
      note={words.note}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <Choice
          label={words.mark.label}
          options={RULES.map((value) => ({ value, text: words.mark[value] }))}
          value={rule}
          onChange={(value) => dispatch({ type: 'rule', rule: value })}
        />
      }
      readouts={
        <>
          <Readout value={words.verdict[verdict]} tone={verdict === 'same' ? 'pass' : 'fault'} />
          <Readout label={words.readouts.score} value={penalty.total} unit={words.readouts.points} />
          {/* The four parts of the score, two and two. */}
          <div className="control-halves" style={vars({ flexBasis: '100%', rowGap: 'var(--s1)' })}>
            <Readout label={words.readouts.runs} value={penalty.runs} />
            <Readout label={words.readouts.patches} value={penalty.patches} />
            <Readout label={words.readouts.lookalikes} value={penalty.lookalikes} />
            <Readout label={words.readouts.balance} value={penalty.balance} />
          </div>
        </>
      }
    >
      <Stage
        wide={{ height: 420 }}
        narrow={{ height: 320 }}
        print={`${mask} ${rule}`}
        art={(layout) => {
          const { plate, tiles } = PLACES[layout.name]
          const { side, inset } = tiles
          // On a phone a square is 6 px, and the usual 5 px of ink under the yellow would make a light run look dark.
          const edge = rule === 'runs' && layout.name === 'narrow' ? 'calc(var(--line-detail) * 4)' : undefined
          return (
            <>
              <Sticker {...plate} size={CODE.size}>
                <path className="dark" d={darkPath(modules, CODE.size)} />
                <path
                  className={`${dots}line-live-edge`}
                  style={vars({ '--dot': 'calc(var(--dot-2) * 2)', strokeWidth: edge })}
                  d={markLines}
                />
                <path className={`${dots}line-live`} style={vars({ '--dot': 'var(--dot-2)' })} d={markLines} />
              </Sticker>
              <g className="print">
                {EIGHT.map((one) => {
                  const { x, y } = tilePlace(layout, one.mask)
                  const isOn = one.mask === mask
                  return (
                    <g key={one.mask}>
                      <rect className={isOn ? 'solid' : 'solid line-context'} x={x} y={y} width={side} height={side} />
                      {isOn && last === 'mask' && (
                        <>
                          <rect className="live" stroke="none" x={x} y={y} width={side} height={side} />
                          <rect x={x} y={y} width={side} height={side} />
                        </>
                      )}
                      <path
                        className="dark"
                        style={vars({ fill: isOn ? 'var(--ink)' : 'var(--ink-soft)' })}
                        transform={`translate(${x + inset} ${y + inset}) scale(${fmt((side - 2 * inset) / TILE)})`}
                        d={PATTERNS[one.mask]}
                      />
                      {isOn && <path className="dark" d={`M${x} ${y + side}h${side}v-3h${-side}z`} />}
                    </g>
                  )
                })}
              </g>
            </>
          )
        }}
        marks={(layout) => {
          const { heading, tiles } = PLACES[layout.name]
          const isWide = layout.name === 'wide'
          return (
            <>
              <Label at={{ x: tiles.x[0]!, y: heading }} anchor="start">
                {words.heading[layout.name]}
              </Label>
              {EIGHT.map((one) => {
                const { x, y } = tilePlace(layout, one.mask)
                return (
                  <Label
                    key={one.mask}
                    at={{ x, y: y + tiles.side }}
                    dy={isWide ? 22 : 12}
                    anchor="start"
                    wrap={isWide ? tiles.side : undefined}
                    soft={one.mask !== mask}
                  >
                    {words.under[layout.name](one.mask, one.penalty.total)}
                    {one === BEST && <> <Tick /></>}
                  </Label>
                )
              })}
              <div role="radiogroup" aria-label={words.masks}>
                {EIGHT.map((one) => (
                  <Spot key={one.mask} {...tilePlace(layout, one.mask)} width={tiles.side} height={tiles.side}>
                    <input
                      type="radio"
                      name={figureId(6, 'mask', layout.name)}
                      aria-label={words.tile(one.mask, one.penalty.total, one === BEST)}
                      checked={one.mask === mask}
                      onChange={() => dispatch({ type: 'mask', mask: one.mask })}
                    />
                  </Spot>
                ))}
              </div>
            </>
          )
        }}
      />
    </Figure>
  )
}
