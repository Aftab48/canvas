/**
 * An id for something inside a figure: figureId(3, 'hatch') is "figure-3-hatch". Give the layout as well for anything
 * drawn on the stage, because the server writes both layouts into the page and two things may not share an id.
 *
 * React's useId is no use here. Its values differ between Next's page and a figure that wakes up on its own.
 */
export const figureId = (figure: number, name = '', layout = '') =>
  ['figure', figure, name, layout].filter((part) => part !== '').join('-')

/** "Check bytes" becomes "check-bytes". */
export const slug = (words: string) => words.toLowerCase().replace(/[^a-z0-9]+/g, '-')
