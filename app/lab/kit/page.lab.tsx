import type { Metadata } from 'next'
import { Note } from './Note'
import { figureSlot } from '@/kit/FigureSlot'
import { Sources } from '@/kit/Sources'
import { Term } from '@/kit/Term'
import { labFigures } from '../loaders'
import Body from './body.mdx'

export const metadata: Metadata = { title: 'The figure kit', robots: { index: false } }

const Slot = figureSlot(labFigures)
const components = { Term, Note, Fig: ({ n }: { n: number }) => <Slot id={`kit/${n}`} /> }

/** Every part of the kit in every state. The widths of the window show both drawings of each stage. */
export default function KitPage() {
  return (
    <main className="essay">
      <article>
        <header>
          <h1>The figure kit</h1>
        </header>
        <div className="essay-body">
          <Body components={components} />
        </div>
        <Sources
          checked="2026-12-25"
          sources={[
            { title: 'Slider pattern', publisher: 'W3C, ARIA Authoring Practices Guide', url: 'https://www.w3.org/WAI/ARIA/apg/patterns/slider/' },
          ]}
        />
      </article>
    </main>
  )
}
