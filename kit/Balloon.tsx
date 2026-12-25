/**
 * The numbered balloon. The same one stands on the drawing, in the key and in a sentence of an essay, where MDX can
 * import it: `the scratch on the corner marker <Balloon n={1} /> is fatal`.
 */
export const Balloon = ({ n }: { n: number }) => <span className={n > 9 ? 'balloon balloon-wide' : 'balloon'}>{n}</span>
