import type { Metadata } from 'next'
import { contentsRows } from '@/content'
import { site } from '@/strings/en'

export const metadata: Metadata = { alternates: { canonical: '/' } }

export default function ContentsPage() {
  return (
    <main className="contents">
      <h1 className="visually-hidden">{site.name}</h1>
      <ol className="contents-list">
        {contentsRows().map((row) => (
          <li key={row.slug} className="contents-row">
            {row.coming ? (
              <>
                <h2 className="contents-title">{row.title}</h2>
                <p className="contents-status">{site.coming}</p>
              </>
            ) : (
              <>
                <h2 className="contents-title">
                  <a href={`/${row.slug}`}>{row.title}</a>
                </h2>
                <p className="contents-promise">{row.promise}</p>
                <p className="contents-time">{site.readingTime(row.readingMinutes)}</p>
              </>
            )}
          </li>
        ))}
      </ol>
    </main>
  )
}
