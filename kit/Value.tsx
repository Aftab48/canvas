import { vars } from './style'

/**
 * A printed value. Its unit is set lighter, whether it is given apart or a formatter joined it on, as in "4 m". With `turns`
 * its figures sit on wheels, like those of a numbering machine, and a figure that changes is turned to.
 */
export const Value = ({ text, unit, turns }: { text: string; unit?: string; turns?: boolean }) => (
  <>
    {text
      .split(/(\u00a0[^\d\s]+)/)
      .map((part, i) => (i % 2 ? <span key={i} className="unit">{part}</span> : turns ? <Wheels key={i} text={part} /> : part))}
    {unit && <span className="unit">{`\u00a0${unit}`}</span>}
  </>
)

/** Counted from the right, so that 99 and 100 have the same wheel for their ones. */
const Wheels = ({ text }: { text: string }) =>
  text.split(/(\d[\d,.]*)/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="wheels">
        {Array.from(part, (figure, at) =>
          figure >= '0' ? (
            <span key={part.length - at} className="wheel" style={vars({ '--figure': figure })}>
              {figure}
            </span>
          ) : (
            figure
          ),
        )}
      </span>
    ) : (
      part
    ),
  )
