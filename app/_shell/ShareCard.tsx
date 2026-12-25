import { FigureContext } from '@/kit/context'
import { Stage, type StageProps } from '@/kit/Stage'
import { vars } from '@/kit/style'

/** Half of the image, which is 1200 by 630. It is taken at two dots to the pixel, so lines and marks keep their size. */
const SIZE = { width: 600, height: 315 }

/** The parts of a drawing look for a figure around them. A card has no title line, controls or caption, so this stands in. */
const FIGURE = { number: 0, root: { current: null }, resets: 0, tell: () => {} }

export interface CardWords {
  title: string
  /** The small line at the bottom left. */
  foot: string
}

export interface ShareCardProps extends CardWords, Pick<StageProps, 'art' | 'marks'> {
  /** Where the title breaks, in pixels. It stands at the top left, over the drawing. */
  titleWidth?: number
}

/**
 * The picture beside a link to a page, for `npm run share` to take. An essay's is content/<slug>/share.tsx: the parts
 * of its signature figure in their default state, drawn on a stage of 600 by 315 units. Nothing here wakes up.
 */
export const ShareCard = ({ title, foot, titleWidth = 256, art, marks }: ShareCardProps) => (
  <main className="share-card">
    <FigureContext value={FIGURE}>
      <Stage wide={SIZE} art={art} marks={marks} />
    </FigureContext>
    <h1 style={vars({ inlineSize: titleWidth })}>{title}</h1>
    <p>{foot}</p>
  </main>
)
