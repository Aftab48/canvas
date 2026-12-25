import type { MDXContent } from 'mdx/types'
import type { ComponentType, ReactNode } from 'react'
import type { BuiltEssay } from '@/content'
import { Term } from '@/kit/Term'
import { site } from '@/strings/en'

function Note({ children }: { children: ReactNode }) {
  return <aside className="note">{children}</aside>
}

/** What an essay's MDX can use without importing it. */
const essayComponents = (slug: string, Figure: ComponentType<{ id: string }>) => ({
  Fig: ({ n }: { n: number }) => <Figure id={`${slug}/${n}`} />,
  Term,
  Note,
})

interface Props {
  meta: BuiltEssay
  Body: MDXContent
  /** The figure component from the loaders file that knows this essay's figures. */
  Figure: ComponentType<{ id: string }>
  next: BuiltEssay | null
}

export function EssayPage({ meta, Body, Figure, next }: Props) {
  return (
    <main className="essay">
      <article>
        <header className="essay-header">
          <h1>{meta.title}</h1>
          <p className="essay-byline">
            {site.updated(meta.updated)}, {site.readingTime(meta.readingMinutes)}
          </p>
          {meta.status === 'unlisted' && <p className="essay-draft">{site.draft}</p>}
        </header>
        <div className="essay-body">
          <Body components={essayComponents(meta.slug, Figure)} />
        </div>
        <section className="sources" aria-labelledby="sources">
          <h2 id="sources">{site.sources}</h2>
          <ol>
            {meta.sources.map((source) => (
              <li key={source.url}>
                <a href={source.url}>{source.title}</a>, {source.publisher}
              </li>
            ))}
          </ol>
        </section>
      </article>
      <nav className="essay-nav" aria-label={site.essayNav}>
        {next && (
          <p className="essay-next">
            {site.next}: <a href={`/${next.slug}`}>{next.title}</a>
          </p>
        )}
        <p>
          <a href="/">{site.backToContents}</a>
        </p>
      </nav>
    </main>
  )
}
