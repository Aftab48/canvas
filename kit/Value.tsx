/** A printed value. A unit that a no-break space joins to its number is set lighter and closer, as in "4 m". */
export const Value = ({ text }: { text: string }) =>
  text
    .split(/(\u00a0[^\d\s]+)/)
    .map((part, i) => (i % 2 ? <span key={i} className="unit">{part}</span> : part))
