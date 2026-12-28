import type { MDXContent } from 'mdx/types'
import type { ComponentType, ReactNode } from 'react'
import { preload } from 'react-dom'
import type { BuiltEssay } from '@/content'
import { Balloon } from '@/kit/Balloon'
import { Sources } from '@/kit/Sources'
import { Term } from '@/kit/Term'
import { site } from '@/strings/en'

// Captions are set in the italic, and an essay's first figure stands near the top of its page. Fetched late, the
// italic can turn a caption of three lines into two and change the height of a figure the reader is already looking at.
const captionFont = new URL('../../styles/fonts/literata-400-italic.woff2', import.meta.url)

export function Note({ children }: { children: ReactNode }) {
  return <aside className="note">{children}</aside>
}

/** What an essay's MDX can use without importing it. */
const essayComponents = (slug: string, Figure: ComponentType<{ id: string }>) => ({
  Fig: ({ n }: { n: number }) => <Figure id={`${slug}/${n}`} />,
  Term,
  Note,
  Balloon,
})

interface Props {
  meta: BuiltEssay
  Body: MDXContent
  /** The figure component from the loaders file that knows this essay's figures. */
  Figure: ComponentType<{ id: string }>
  next: BuiltEssay | null
}

export function EssayPage({ meta, Body, Figure, next }: Props) {
  preload(captionFont.pathname, { as: 'font', type: 'font/woff2', crossOrigin: '' })
  return (
    <main className="essay">
      <article>
        <header className="essay-header">
          <h1>{meta.title}</h1>
          <p className="essay-byline">
            {site.updated(meta.updated)}, {site.readingTime(meta.readingMinutes)}
          </p>
          {meta.status === 'unlisted' && <p className="essay-draft">{site.draft}</p>}
          {meta.note && <p className="essay-note">{meta.note}</p>}
        </header>
        <div className="essay-body">
          <Body components={essayComponents(meta.slug, Figure)} />
        </div>
        <Sources sources={meta.sources} checked={meta.factsChecked} note={meta.sourcesNote} />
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
