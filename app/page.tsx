import { contentsRows } from '@/content'
import { figures } from '@/content/loaders'
import { figureSlot } from '@/kit/FigureSlot'
import { site } from '@/strings/en'
import { pageMetadata } from './_shell/metadata'

export const metadata = pageMetadata({ path: '/', title: site.subject, tab: site.title, description: site.description })

const Slot = figureSlot(figures)

/** The small drawing in an essay's row, from content/<slug>/still.tsx. A published essay without one fails the build. */
async function Still({ slug }: { slug: string }) {
  const { default: Drawing } = await import(`@/content/${slug}/still`)
  return <Drawing />
}

export default function ContentsPage() {
  return (
    <main className="contents">
      <h1 className="visually-hidden">{site.name}</h1>
      <Slot id="qr-code/0" />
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
                <Still slug={row.slug} />
              </>
            )}
          </li>
        ))}
      </ol>
    </main>
  )
}
