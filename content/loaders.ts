import type { Figures } from '@/kit/FigureSlot'

// The one list of figures. The pages read it to draw each figure into the HTML, and islands/entry.ts reads it to
// fetch the same figure in the browser. One line per figure:
//   '<slug>/<n>': () => import('./<slug>/figures/<n>-<kebab-title>'),
// The path must be written out in full, because the bundlers read it at build time.
export const figures: Figures = {}
