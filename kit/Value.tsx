/** A printed value. Its unit is set lighter, whether it is given apart or a formatter joined it on, as in "4 m". */
export const Value = ({ text, unit }: { text: string; unit?: string }) => (
  <>
    {text.split(/(\u00a0[^\d\s]+)/).map((part, i) => (i % 2 ? <span key={i} className="unit">{part}</span> : part))}
    {unit && <span className="unit">{`\u00a0${unit}`}</span>}
  </>
)
