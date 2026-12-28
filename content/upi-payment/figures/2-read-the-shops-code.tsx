'use client'

import { Fragment, useReducer } from 'react'
import { Callout } from '@/kit/Callout'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { plural, rupees } from '@/kit/format'
import { Label } from '@/kit/Label'
import { darkPath, Sticker } from '@/kit/objects/Sticker'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { TextField } from '@/kit/TextField'
import { encode } from '@/lib/qr'
import {
  CODE_LIMITS,
  codeCaption,
  codeProblems,
  codeWarning,
  cutToFit,
  keepText,
  linkPieces,
  SAMPLE_LINK,
  SHOP_CODE,
  toLink,
  type CodeField,
} from '@/lib/upi'
import { upiPaymentFigure2 as words } from '@/strings/en'

type Fields = Record<CodeField, string>

/** What the three fields print, or what is wrong with them. */
function print(typed: Fields) {
  const result = toLink(typed)
  const code = result.ok ? encode(result.link, SHOP_CODE) : null
  if (!result.ok || !code?.ok) return { sticker: null, problems: codeProblems(result, false) }
  const { link, parts, amountFixed } = result
  const { size, modules } = code
  const amount = parts.find(({ key }) => key === 'am')
  return {
    sticker: {
      shop: typed.pn,
      address: typed.pa,
      link,
      pieces: linkPieces(link),
      amountFixed,
      // The link always has two decimals, so without the point it is whole paise.
      paise: amount ? Number(amount.value.replace('.', '')) : null,
      size,
      squares: plural(size, ...words.squares),
      dark: darkPath(modules, size),
    },
    problems: [],
  }
}

type Printed = NonNullable<ReturnType<typeof print>['sticker']>

interface State {
  typed: Fields
  /** The field typed in last, or null at rest. */
  edited: CodeField | null
  problems: ReturnType<typeof codeProblems>
  /** What the drawing shows: the last that could be printed. */
  sticker: Printed
  /** The piece of its link that was the last to change, or null at rest. */
  fresh: CodeField | null
}

type Action = { type: 'type'; field: CodeField; text: string } | { type: 'reset' }

const SAMPLE = { pa: SAMPLE_LINK.pa, pn: SAMPLE_LINK.pn, am: '' }
const START: State = { typed: SAMPLE, edited: null, problems: [], sticker: print(SAMPLE).sticker!, fresh: null }

function reduce(state: State, action: Action): State {
  if (action.type === 'reset') return START
  const { field, text } = action
  const typed = { ...state.typed, [field]: keepText(field, text) }
  const { sticker, problems } = print(typed)
  const isNew = sticker && sticker.link !== state.sticker.link
  return { typed, edited: field, problems, ...(isNew ? { sticker, fresh: field } : { sticker: state.sticker, fresh: state.fresh }) }
}

/** `most` is the widest a text can be, in digits: a printed name, and a piece of the link at its largest type. */
const PLACES = {
  narrow: {
    plate: { x: 74, y: 8, width: 212, height: 250 },
    name: { x: 180, y: 24 },
    code: { x: 82, y: 36, side: 196 },
    width: 240,
    warning: { x: 180, y: 274 },
    /** The balloons, and the pieces beside them. */
    rows: [302, 328, 354, 380].map((y) => ({ balloon: { x: 25, y }, piece: { x: 25, y } })),
    dx: 19,
    most: { name: 27, piece: 33 },
  },
  wide: {
    plate: { x: 24, y: 12, width: 288, height: 328 },
    name: { x: 168, y: 36 },
    code: { x: 44, y: 56, side: 248 },
    width: 322,
    warning: { x: 168, y: 358 },
    /** The balloons with the names, and the pieces under the names: from the line of the shop's name to that of the width. */
    rows: [36, 119, 203, 286].map((y) => ({ balloon: { x: 369, y }, piece: { x: 369, y: y + 36 } })),
    dx: 15,
    most: { name: 27, piece: 38 },
  },
}

const PIECES = ['start', 'pa', 'pn', 'am'] as const

/** From the top. The amount comes first, because typing one is the quickest way to see the code change. */
const FIELDS = [
  { field: 'am', inputMode: 'decimal', room: words.error.tooManyDecimals },
  { field: 'pn', inputMode: 'text', room: words.error.tooBig },
  { field: 'pa', inputMode: 'email', room: words.error.badAddress },
] as const

export default function ReadTheShopsCode() {
  const [{ typed, edited, problems, sticker, fresh }, dispatch] = useReducer(reduce, START)
  const { shop, address, link, pieces, paise, amountFixed, size, squares, dark } = sticker
  const problem = problems[0]?.problem
  /** What is wrong with the field that is being typed in. The verdict may be about another one. */
  const slip = problems.find(({ field }) => field === edited)?.problem
  const spokenAmount = paise === null ? null : rupees(paise, true)
  const warning = words.warning[codeWarning(address)]
  const caption = words.caption[codeCaption(edited, !problem, amountFixed)]

  return (
    <Figure
      number={2}
      title={words.title}
      caption={typeof caption === 'string' ? caption : caption(rupees(paise ?? 0))}
      captionRoom={[words.caption.start, words.caption.pn]}
      say={slip ? words.error[slip] : problem ? undefined : words.say(squares, spokenAmount)}
      sayCaption
      description={words.description(shop, squares, address, spokenAmount, warning)}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <div className="control-columns">
          {FIELDS.map(({ field, ...settings }) => {
            const wrong = problems.find((one) => one.field === field)
            return (
              <TextField
                key={field}
                label={words.fields[field]}
                value={typed[field]}
                maxLength={CODE_LIMITS[field]}
                hint={words.hint[field]}
                error={wrong && words.error[wrong.problem]}
                onChange={(text) => dispatch({ type: 'type', field, text })}
                {...settings}
              />
            )
          })}
        </div>
      }
      readouts={
        <>
          <Readout value={words.verdict[problem ?? 'good']} tone={problem && 'fault'} room={words.verdict.badAddress} />
          <Readout
            label={words.readouts.link}
            value={link.length}
            unit={words.readouts.characters}
            room={`999\u00a0${words.readouts.characters}`}
          />
          <Readout
            label={words.readouts.payer}
            value={amountFixed ? words.readouts.fixed : words.readouts.open}
            room={words.readouts.open}
          />
        </>
      }
      keyItems={PIECES.map((piece, i) => ({ mark: i + 1, text: words.pieces[piece] }))}
      keyWhen="narrow"
      note={words.note}
    >
      <Stage
        wide={{ height: 376 }}
        narrow={{ height: 400 }}
        print={link}
        art={({ name }) => {
          const { plate, code } = PLACES[name]
          return (
            <Sticker {...code} size={size} plate={plate}>
              <path className="dark" d={dark} />
            </Sticker>
          )
        }}
        marks={({ name }) => {
          const { code, width, rows, dx, most, ...places } = PLACES[name]
          const margin = (4 * code.side) / (size + 8)
          return (
            <>
              <Label at={places.name} className="print" strong>
                {cutToFit(shop, most.name)}
              </Label>
              <Dimension from={{ x: code.x + margin, y: width }} to={{ x: code.x + code.side - margin, y: width }} className="print">
                {squares}
              </Dimension>
              <Label at={places.warning} soft>
                {warning}
              </Label>
              {PIECES.map((piece, i) => {
                const { balloon, piece: at } = rows[i]!
                const text = pieces[piece]
                return (
                  <Fragment key={piece}>
                    <Callout n={i + 1} at={balloon} name={words.pieces[piece]} />
                    <Label at={at} dx={dx} anchor="start" large={text !== null} soft={text === null} live={piece === fresh}>
                      {text === null ? words.noAmount : cutToFit(text, most.piece)}
                    </Label>
                  </Fragment>
                )
              })}
            </>
          )
        }}
      />
    </Figure>
  )
}
