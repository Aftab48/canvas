import type { Source } from '@/content/types'
import { kitPage } from '@/strings/en'

/** The reference list that ends an essay. `checked` is the ISO date on which every source was last read. */
export const Sources = ({ sources, checked, note }: { sources: readonly Source[]; checked: string; note?: string }) => (
  <section className="sources" aria-labelledby="sources">
    <h2 id="sources">{kitPage.sources}</h2>
    <ol>
      {sources.map((source) => (
        <li key={source.url}>
          <a href={source.url}>{source.title}</a>, {source.publisher}, {kitPage.checked(checked)}
        </li>
      ))}
    </ol>
    {note && <p className="figure-note">{note}</p>}
  </section>
)
